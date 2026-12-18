<?php

namespace App\Services;

use App\Exceptions\MidtransApiException;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Tiket;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

class MidtransService
{
    public function __construct(
        private readonly MidtransClient $client,
        private readonly EmailNotificationService $emailNotifications
    ) {}

    /**
     * Verify Midtrans webhook SHA-512 signature key.
     */
    public function verifySignature(
        string $orderId,
        string $statusCode,
        string $grossAmount,
        string $signatureKey
    ): bool {
        $secret = (string) config('midtrans.signature_secret_key');
        if ($secret === '' || $signatureKey === '') {
            return false;
        }

        $expected = hash('sha512', $orderId.$statusCode.$grossAmount.$secret);

        return hash_equals($expected, $signatureKey);
    }

    /**
     * Map Midtrans transaction_status + fraud_status to local payment status.
     */
    public function mapMidtransStatus(string $transactionStatus, ?string $fraudStatus = null): ?string
    {
        return match (strtolower(trim($transactionStatus))) {
            'settlement' => 'paid',
            'capture' => match (strtolower(trim((string) $fraudStatus))) {
                'accept' => 'paid',
                'deny' => 'cancelled',
                default => 'pending',
            },
            'pending' => 'pending',
            'expire' => 'expired',
            'cancel', 'deny' => 'cancelled',
            'refund' => 'refunded',
            'partial_refund' => 'partially_refunded',
            default => null,
        };
    }

    /**
     * 1. Generate Midtrans Snap token with server-side gross_amount calculation.
     *
     * @return array<string, mixed>
     */
    public function createSnapToken(Pemesanan $pemesanan, bool $forceNew = false): array
    {
        try {
            return Cache::lock("midtrans:snap:{$pemesanan->id_pemesanan}", 15)->block(10, function () use ($pemesanan, $forceNew): array {
                return $this->createSnapTokenLocked($pemesanan, $forceNew);
            });
        } catch (LockTimeoutException $e) {
            throw new MidtransApiException('Sesi pembayaran sedang diproses. Silakan coba lagi beberapa saat.', 409, $e);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function createSnapTokenLocked(Pemesanan $pemesanan, bool $forceNew = false): array
    {
        $pemesanan->refresh();
        $pemesanan->load(['pengunjung', 'jadwal.paketWisata', 'pembayaran']);

        if (
            $pemesanan->status === 'lunas'
            || $pemesanan->pembayaran?->isPaid()
            || in_array($pemesanan->pembayaran?->status, ['refund_requested', 'refund_processing'], true)
        ) {
            throw new MidtransApiException('Reservasi ini sudah lunas dan tidak memerlukan pembayaran ulang.', 422);
        }

        if ($pemesanan->status === 'batal' || in_array($pemesanan->pembayaran?->status, ['cancelled', 'expired', 'refunded', 'ditolak'], true)) {
            throw new MidtransApiException('Reservasi ini sudah dibatalkan atau kedaluwarsa.', 422);
        }

        $existing = $pemesanan->pembayaran;
        if (
            ! $forceNew
            && $existing
            && $existing->isMidtrans()
            && $existing->status === 'pending'
            && ! empty($existing->snap_token)
            && ! empty($existing->midtrans_order_id)
        ) {
            return $this->snapResponsePayload($existing->snap_token, $existing->midtrans_order_id, (int) round((float) $pemesanan->total_biaya));
        }

        $grossAmount = (int) round((float) $pemesanan->total_biaya);
        if ($grossAmount <= 0) {
            throw new MidtransApiException('Total biaya reservasi tidak valid untuk diproses.', 422);
        }

        $pengunjung = $pemesanan->pengunjung;
        $paket = $pemesanan->jadwal?->paketWisata;
        $orderId = sprintf(
            '%s-%s-%s',
            $pemesanan->kode_booking,
            now()->format('YmdHis'),
            Str::upper(Str::random(4))
        );

        $unitPrice = $paket ? (int) round((float) $paket->harga) : 0;
        $qty = max(1, (int) $pemesanan->jumlah_pengunjung);

        if ($paket && $unitPrice > 0 && ($unitPrice * $qty) === $grossAmount) {
            $itemDetails = [[
                'id' => 'PKT-'.$paket->id_paket,
                'price' => $unitPrice,
                'quantity' => $qty,
                'name' => Str::limit((string) $paket->nama_paket, 50, ''),
            ]];
        } else {
            $itemDetails = [[
                'id' => $pemesanan->kode_booking,
                'price' => $grossAmount,
                'quantity' => 1,
                'name' => Str::limit('Reservasi '.($paket?->nama_paket ?? $pemesanan->kode_booking), 50, ''),
            ]];
        }

        $params = [
            'transaction_details' => [
                'order_id' => $orderId,
                'gross_amount' => $grossAmount,
            ],
            'customer_details' => [
                'first_name' => $pengunjung?->nama ?? 'Pengunjung Bali Mesari Farm',
                'email' => $pengunjung?->email ?? '',
                'phone' => $pengunjung?->no_hp ?? '',
            ],
            'item_details' => $itemDetails,
        ];

        try {
            $snapToken = $this->client->getSnapToken($params);
        } catch (Throwable $e) {
            throw new MidtransApiException(
                'Gagal membuat sesi pembayaran Midtrans: '.$this->extractErrorMessage($e),
                502,
                $e
            );
        }

        DB::transaction(function () use ($pemesanan, $snapToken, $orderId): void {
            $lockedPemesanan = Pemesanan::query()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedPembayaran = Pembayaran::query()
                ->where('id_pemesanan', $lockedPemesanan->id_pemesanan)
                ->lockForUpdate()
                ->first();

            if (
                $lockedPemesanan->status === 'lunas'
                || $lockedPembayaran?->isPaid()
                || in_array($lockedPembayaran?->status, ['refund_requested', 'refund_processing'], true)
            ) {
                throw new MidtransApiException('Reservasi ini sudah lunas dan tidak memerlukan pembayaran ulang.', 422);
            }

            if (
                $lockedPemesanan->status === 'batal'
                || in_array($lockedPembayaran?->status, ['cancelled', 'expired', 'refunded', 'ditolak'], true)
            ) {
                throw new MidtransApiException('Reservasi ini sudah dibatalkan atau kedaluwarsa.', 422);
            }

            Pembayaran::updateOrCreate(
                ['id_pemesanan' => $lockedPemesanan->id_pemesanan],
                [
                    'metode' => Pembayaran::METODE_MIDTRANS,
                    'jumlah_bayar' => (float) $lockedPemesanan->total_biaya,
                    'waktu_bayar' => null,
                    'bukti_bayar' => null,
                    'snap_token' => $snapToken,
                    'midtrans_order_id' => $orderId,
                    'status' => 'pending',
                ]
            );
        });

        return $this->snapResponsePayload($snapToken, $orderId, $grossAmount);
    }

    /**
     * 2. Handle Midtrans webhook notification (signature verified + idempotent).
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function handleWebhook(array $payload): array
    {
        $orderId = (string) ($payload['order_id'] ?? '');
        $statusCode = (string) ($payload['status_code'] ?? '');
        $grossAmount = (string) ($payload['gross_amount'] ?? '');
        $signatureKey = (string) ($payload['signature_key'] ?? '');

        if (! $this->verifySignature($orderId, $statusCode, $grossAmount, $signatureKey)) {
            throw new MidtransApiException('Invalid Midtrans signature key.', 403);
        }

        $pembayaran = Pembayaran::query()
            ->where('midtrans_order_id', $orderId)
            ->first();

        if (! $pembayaran) {
            throw new MidtransApiException('Transaksi Midtrans tidak ditemukan.', 404);
        }

        // S13: Defense-in-depth — verify gross_amount matches expected payment amount.
        $expectedAmount = round((float) $pembayaran->jumlah_bayar, 2);
        $receivedAmount = round((float) $grossAmount, 2);
        if ($grossAmount !== '' && abs($expectedAmount - $receivedAmount) > 0.01) {
            throw new MidtransApiException('Nominal pembayaran Midtrans tidak sesuai dengan tagihan.', 422);
        }

        $updated = $this->applyTransactionStatus($pembayaran, $payload);
        $pemesanan = $updated->pemesanan()->first();

        return $this->formatPaymentState($pemesanan, $updated, true);
    }

    /**
     * 3. Active status sync directly from Midtrans Transaction::status API.
     *
     * @return array<string, mixed>
     */
    public function syncPaymentStatus(Pemesanan $pemesanan): array
    {
        $pemesanan->loadMissing(['pembayaran']);
        $pembayaran = $pemesanan->pembayaran;

        if (! $pembayaran || ! $pembayaran->midtrans_order_id) {
            return $this->formatPaymentState($pemesanan, $pembayaran, false);
        }

        try {
            $statusResponse = $this->client->getStatus($pembayaran->midtrans_order_id);
        } catch (Throwable $e) {
            if ($this->isNotFoundException($e)) {
                return [
                    ...$this->formatPaymentState($pemesanan, $pembayaran, false),
                    'message' => 'Transaksi belum dipilih metodenya di Midtrans.',
                ];
            }

            throw new MidtransApiException(
                'Gagal menyinkronkan status pembayaran dari Midtrans: '.$this->extractErrorMessage($e),
                502,
                $e
            );
        }

        $updated = $this->applyTransactionStatus($pembayaran, $statusResponse);
        $pemesanan->refresh();

        return $this->formatPaymentState($pemesanan, $updated, true);
    }

    /**
     * 4. Cancel a pending/unpaid reservation (handles 404 from Midtrans gracefully).
     *
     * @return array<string, mixed>
     */
    public function cancelReservation(Pemesanan $pemesanan, ?int $adminId = null): array
    {
        $pemesanan->loadMissing(['pembayaran']);
        $pembayaran = $pemesanan->pembayaran;

        if ($pemesanan->status === 'lunas' || $pembayaran?->isPaid()) {
            throw new MidtransApiException('Pesanan yang sudah lunas tidak dapat dibatalkan. Gunakan fitur refund dari dashboard admin.', 422);
        }

        if ($pemesanan->status === 'batal' || in_array($pembayaran?->status, ['cancelled', 'expired', 'refunded'], true)) {
            return [
                ...$this->formatPaymentState($pemesanan, $pembayaran, false),
                'message' => 'Pesanan sudah berstatus dibatalkan.',
            ];
        }

        if ($pembayaran && $pembayaran->midtrans_order_id) {
            try {
                $this->client->cancelTransaction($pembayaran->midtrans_order_id);
            } catch (Throwable $e) {
                if (! $this->isNotFoundException($e)) {
                    throw new MidtransApiException(
                        'Gagal membatalkan transaksi di Midtrans: '.$this->extractErrorMessage($e),
                        502,
                        $e
                    );
                }
            }
        }

        $result = DB::transaction(function () use ($pemesanan, $adminId): array {
            $lockedPemesanan = Pemesanan::query()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedPembayaran = Pembayaran::query()
                ->where('id_pemesanan', $lockedPemesanan->id_pemesanan)
                ->lockForUpdate()
                ->first();

            if ($lockedPemesanan->status === 'lunas' || $lockedPembayaran?->isPaid()) {
                throw new MidtransApiException('Pesanan sudah lunas dan tidak dapat dibatalkan.', 422);
            }

            if ($lockedPemesanan->status !== 'batal') {
                $this->restoreQuota($lockedPemesanan);
                $lockedPemesanan->update(['status' => 'batal']);
            }

            if ($lockedPembayaran) {
                $lockedPembayaran->update(['status' => 'cancelled']);
            }

            LogNotifikasi::create([
                'id_pemesanan' => $lockedPemesanan->id_pemesanan,
                'id_admin' => $adminId,
                'jenis' => 'pembatalan_pembayaran',
                'isi_pesan' => "Pemesanan {$lockedPemesanan->kode_booking} dibatalkan dan kuota sesi dikembalikan.",
                'waktu_kirim' => now(),
            ]);

            return [$lockedPemesanan, $lockedPembayaran];
        });

        return [
            ...$this->formatPaymentState($result[0], $result[1], true),
            'message' => 'Pesanan berhasil dibatalkan dan kuota sesi telah dikembalikan.',
        ];
    }

    /**
     * 5a. User-initiated digital refund request (does NOT call Midtrans or cancel ticket/quota).
     *
     * @return array<string, mixed>
     */
    public function requestRefund(Pemesanan $pemesanan, string $reason): array
    {
        $cleanReason = trim($reason);
        if (mb_strlen($cleanReason) < 5) {
            throw new MidtransApiException('Alasan pengajuan refund minimal 5 karakter.', 422);
        }

        $result = DB::transaction(function () use ($pemesanan, $cleanReason): array {
            $lockedPemesanan = Pemesanan::query()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedPembayaran = Pembayaran::query()
                ->where('id_pemesanan', $lockedPemesanan->id_pemesanan)
                ->lockForUpdate()
                ->first();

            if (! $lockedPembayaran || $lockedPembayaran->status !== 'paid') {
                throw new MidtransApiException(
                    'Pengajuan refund hanya dapat dilakukan untuk pembayaran Midtrans berstatus paid (lunas).',
                    422
                );
            }

            $tiketDigunakan = Tiket::query()
                ->where('id_pemesanan', $lockedPemesanan->id_pemesanan)
                ->where('status', 'digunakan')
                ->lockForUpdate()
                ->exists();

            if ($tiketDigunakan) {
                throw new MidtransApiException(
                    'E-tiket sudah digunakan (check-in) sehingga tidak dapat mengajukan refund.',
                    422
                );
            }

            $lockedPembayaran->update([
                'status' => 'refund_requested',
                'refund_reason' => $cleanReason,
                'refund_requested_at' => now(),
                'refund_rejected_reason' => null,
            ]);

            LogNotifikasi::create([
                'id_pemesanan' => $lockedPemesanan->id_pemesanan,
                'id_admin' => null,
                'jenis' => 'pengajuan_refund',
                'isi_pesan' => "Pengunjung mengajukan refund untuk {$lockedPemesanan->kode_booking}. Alasan: {$cleanReason}",
                'waktu_kirim' => now(),
            ]);

            return [$lockedPemesanan, $lockedPembayaran];
        });

        return [
            ...$this->formatPaymentState($result[0], $result[1], true),
            'message' => 'Pengajuan refund berhasil dikirim dan sedang ditinjau oleh admin.',
        ];
    }

    /**
     * 5b. Admin-only rejection of a pending user refund request (restores status to paid).
     *
     * @return array<string, mixed>
     */
    public function rejectRefundRequest(
        Pemesanan $pemesanan,
        string $rejectionReason,
        ?int $adminId = null
    ): array {
        $cleanReason = trim($rejectionReason);
        if ($cleanReason === '') {
            throw new MidtransApiException('Alasan penolakan refund wajib diisi.', 422);
        }

        $result = DB::transaction(function () use ($pemesanan, $cleanReason, $adminId): array {
            $lockedPemesanan = Pemesanan::query()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedPembayaran = Pembayaran::query()
                ->where('id_pemesanan', $lockedPemesanan->id_pemesanan)
                ->lockForUpdate()
                ->first();

            if (! $lockedPembayaran || $lockedPembayaran->status !== 'refund_requested') {
                throw new MidtransApiException(
                    'Hanya transaksi berstatus pengajuan refund (refund_requested) yang dapat ditolak.',
                    422
                );
            }

            $lockedPembayaran->update([
                'status' => 'paid',
                'refund_rejected_reason' => $cleanReason,
            ]);

            LogNotifikasi::create([
                'id_pemesanan' => $lockedPemesanan->id_pemesanan,
                'id_admin' => $adminId,
                'jenis' => 'penolakan_refund',
                'isi_pesan' => "Pengajuan refund {$lockedPemesanan->kode_booking} ditolak admin. Alasan: {$cleanReason}",
                'waktu_kirim' => now(),
            ]);

            return [$lockedPemesanan, $lockedPembayaran];
        });

        $this->emailNotifications->sendStatusRefund($result[0], 'rejected', $cleanReason);

        return [
            ...$this->formatPaymentState($result[0], $result[1], true),
            'message' => 'Pengajuan refund ditolak. Status pembayaran kembali ke lunas dan e-tiket tetap aktif.',
        ];
    }

    /**
     * 5c. Admin-only refund for paid or refund_requested Midtrans transactions.
     *
     * @return array<string, mixed>
     */
    public function refundReservation(
        Pemesanan $pemesanan,
        ?string $reason = null,
        ?float $amount = null,
        ?int $adminId = null
    ): array {
        // Phase 1 (S3): Lock, validate, and claim refund_processing BEFORE calling external Midtrans API.
        $prepared = DB::transaction(function () use ($pemesanan, $reason, $amount): array {
            $lockedPemesanan = Pemesanan::query()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedPembayaran = Pembayaran::query()
                ->where('id_pemesanan', $lockedPemesanan->id_pemesanan)
                ->lockForUpdate()
                ->first();

            if (! $lockedPembayaran || ! $lockedPembayaran->isMidtrans() || empty($lockedPembayaran->midtrans_order_id)) {
                throw new MidtransApiException('Transaksi ini bukan transaksi Midtrans dan tidak dapat di-refund melalui API Midtrans.', 422);
            }

            if ($lockedPembayaran->status === 'refunded') {
                throw new MidtransApiException('Transaksi ini sudah di-refund sebelumnya.', 422);
            }

            if ($lockedPembayaran->status === 'refund_processing') {
                throw new MidtransApiException('Refund untuk transaksi ini sedang diproses.', 409);
            }

            if (! in_array($lockedPembayaran->status, ['paid', 'refund_requested'], true)) {
                throw new MidtransApiException('Hanya transaksi Midtrans berstatus paid atau refund_requested yang dapat di-refund.', 422);
            }

            $tiketDigunakan = Tiket::query()
                ->where('id_pemesanan', $lockedPemesanan->id_pemesanan)
                ->where('status', 'digunakan')
                ->lockForUpdate()
                ->exists();

            if ($tiketDigunakan) {
                throw new MidtransApiException('E-tiket sudah digunakan (check-in) sehingga tidak dapat di-refund.', 422);
            }

            $effectiveReason = trim((string) ($reason ?? ''));
            if ($effectiveReason === '') {
                $effectiveReason = trim((string) ($lockedPembayaran->refund_reason ?? ''));
            }
            if ($effectiveReason === '') {
                throw new MidtransApiException('Alasan refund wajib diisi.', 422);
            }

            $maxAmount = (int) round((float) $lockedPembayaran->jumlah_bayar);
            $refundAmount = $amount !== null ? (int) round($amount) : $maxAmount;

            if ($refundAmount <= 0 || $refundAmount > $maxAmount) {
                throw new MidtransApiException('Nominal refund harus lebih dari 0 dan tidak melebihi total pembayaran.', 422);
            }

            $previousStatus = $lockedPembayaran->status;
            $lockedPembayaran->update(['status' => 'refund_processing']);

            $refundKey = sprintf(
                'RF-%d-%s',
                (int) $lockedPembayaran->id_pembayaran,
                strtoupper(substr(hash('sha256', $lockedPembayaran->midtrans_order_id.'|'.$refundAmount), 0, 16))
            );

            return [
                'pembayaran_id' => (int) $lockedPembayaran->id_pembayaran,
                'pemesanan_id' => (int) $lockedPemesanan->id_pemesanan,
                'order_id' => (string) $lockedPembayaran->midtrans_order_id,
                'payment_type' => $lockedPembayaran->payment_type,
                'previous_status' => $previousStatus,
                'effective_reason' => $effectiveReason,
                'refund_amount' => $refundAmount,
                'refund_key' => $refundKey,
            ];
        });

        $effectiveReason = $prepared['effective_reason'];
        $refundAmount = $prepared['refund_amount'];

        try {
            $this->client->refundTransaction($prepared['order_id'], [
                'refund_key' => $prepared['refund_key'],
                'amount' => $refundAmount,
                'reason' => $effectiveReason,
            ]);
        } catch (Throwable $e) {
            // Revert refund_processing only if still in processing state (not updated by a racing webhook).
            DB::transaction(function () use ($prepared): void {
                $lockedPembayaran = Pembayaran::query()
                    ->where('id_pembayaran', $prepared['pembayaran_id'])
                    ->lockForUpdate()
                    ->first();

                if ($lockedPembayaran && $lockedPembayaran->status === 'refund_processing') {
                    $lockedPembayaran->update(['status' => $prepared['previous_status']]);
                }
            });

            $rawMessage = $this->extractErrorMessage($e);
            $friendlyMessage = 'Refund via Midtrans API gagal';
            if ($this->isUnsupportedRefundException($rawMessage)) {
                $friendlyMessage = sprintf(
                    'Metode pembayaran %s tidak mendukung direct refund melalui API Midtrans (%s). Silakan proses pengembalian dana secara manual.',
                    $prepared['payment_type'] ?: 'ini',
                    $rawMessage
                );
            } else {
                $friendlyMessage = 'Refund via Midtrans API gagal: '.$rawMessage;
            }

            throw new MidtransApiException($friendlyMessage, 422, $e);
        }

        $didTransitionToRefunded = false;
        $result = DB::transaction(function () use ($prepared, $effectiveReason, $refundAmount, $adminId, &$didTransitionToRefunded): array {
            $lockedPemesanan = Pemesanan::query()
                ->where('id_pemesanan', $prepared['pemesanan_id'])
                ->lockForUpdate()
                ->firstOrFail();

            $lockedPembayaran = Pembayaran::query()
                ->where('id_pembayaran', $prepared['pembayaran_id'])
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedPembayaran->status === 'refunded') {
                return [$lockedPemesanan, $lockedPembayaran];
            }

            $didTransitionToRefunded = true;

            $lockedPembayaran->update([
                'status' => 'refunded',
                'refunded_at' => now(),
                'refund_reason' => $effectiveReason,
                'refund_rejected_reason' => null,
            ]);

            Tiket::query()
                ->where('id_pemesanan', $lockedPemesanan->id_pemesanan)
                ->where('status', 'aktif')
                ->update(['status' => 'batal']);

            if ($lockedPemesanan->status !== 'batal') {
                $this->restoreQuota($lockedPemesanan);
                $lockedPemesanan->update(['status' => 'batal']);
            }

            LogNotifikasi::create([
                'id_pemesanan' => $lockedPemesanan->id_pemesanan,
                'id_admin' => $adminId,
                'jenis' => 'refund_pembayaran',
                'isi_pesan' => "Refund sebesar Rp ".number_format($refundAmount, 0, ',', '.')." untuk {$lockedPemesanan->kode_booking} berhasil diproses. Alasan: {$effectiveReason}",
                'waktu_kirim' => now(),
            ]);

            return [$lockedPemesanan, $lockedPembayaran];
        });

        if ($didTransitionToRefunded) {
            $this->emailNotifications->sendStatusRefund($result[0], 'approved', $effectiveReason);
        }

        return [
            ...$this->formatPaymentState($result[0], $result[1], true),
            'message' => 'Refund transaksi berhasil diproses.',
        ];
    }

    /**
     * Shared idempotent status transition used by both webhook and active status sync.
     *
     * @param  array<string, mixed>  $payload
     */
    public function applyTransactionStatus(Pembayaran $pembayaran, array $payload): Pembayaran
    {
        $transactionStatus = (string) ($payload['transaction_status'] ?? '');
        $fraudStatus = isset($payload['fraud_status']) ? (string) $payload['fraud_status'] : null;
        $mappedStatus = $this->mapMidtransStatus($transactionStatus, $fraudStatus);

        if ($mappedStatus === null) {
            return $pembayaran;
        }

        $paymentType = isset($payload['payment_type']) && $payload['payment_type'] !== ''
            ? (string) $payload['payment_type']
            : null;
        $transactionId = isset($payload['transaction_id']) && $payload['transaction_id'] !== ''
            ? (string) $payload['transaction_id']
            : null;

        $paidEvent = null;
        $refundEvent = null;

        $updated = DB::transaction(function () use ($pembayaran, $mappedStatus, $transactionStatus, $paymentType, $transactionId, &$paidEvent, &$refundEvent): Pembayaran {
            // Standard lock order (S8): Pemesanan -> Pembayaran -> Tiket -> Jadwal
            $pemesanan = Pemesanan::query()
                ->where('id_pemesanan', $pembayaran->id_pemesanan)
                ->lockForUpdate()
                ->firstOrFail();

            $locked = Pembayaran::query()
                ->where('id_pembayaran', $pembayaran->id_pembayaran)
                ->lockForUpdate()
                ->firstOrFail();

            // Idempotency guard: once refunded, ignore all notifications.
            if ($locked->status === 'refunded') {
                return $locked;
            }

            // Idempotency guard: once paid, partially_refunded, refund_requested, or refund_processing, ignore non-refund notifications.
            if (
                in_array($locked->status, ['paid', 'partially_refunded', 'refund_requested', 'refund_processing'], true)
                && ! in_array($mappedStatus, ['refunded', 'partially_refunded'], true)
            ) {
                return $locked;
            }

            // Terminal state guard (S1): never resurrect cancelled/expired/rejected/batal bookings.
            if (
                $mappedStatus !== 'refunded'
                && ($pemesanan->status === 'batal' || in_array($locked->status, ['cancelled', 'expired', 'ditolak'], true))
            ) {
                if ($mappedStatus === 'paid') {
                    LogNotifikasi::create([
                        'id_pemesanan' => $pemesanan->id_pemesanan,
                        'id_admin' => null,
                        'jenis' => 'webhook_anomali_pembayaran',
                        'isi_pesan' => "Peringatan: notifikasi pembayaran lunas (Midtrans {$transactionStatus}) diterima untuk {$pemesanan->kode_booking} yang sudah berstatus {$pemesanan->status}/{$locked->status}. Status dan kuota tidak diubah; tinjau untuk refund manual.",
                        'waktu_kirim' => now(),
                    ]);
                }

                return $locked;
            }

            // If status didn't change, only enrich metadata if missing and skip side effects.
            if ($locked->status === $mappedStatus) {
                $metaUpdates = [];
                if ($paymentType && $locked->payment_type !== $paymentType) {
                    $metaUpdates['payment_type'] = $paymentType;
                }
                if ($transactionId && $locked->midtrans_transaction_id !== $transactionId) {
                    $metaUpdates['midtrans_transaction_id'] = $transactionId;
                }
                if ($metaUpdates !== []) {
                    $locked->update($metaUpdates);
                }

                return $locked;
            }

            $updates = [
                'status' => $mappedStatus,
                'payment_type' => $paymentType ?? $locked->payment_type,
                'midtrans_transaction_id' => $transactionId ?? $locked->midtrans_transaction_id,
            ];

            if ($mappedStatus === 'paid') {
                $now = now();
                $updates['paid_at'] = $locked->paid_at ?? $now;
                $updates['waktu_bayar'] = $locked->waktu_bayar ?? $now;

                $locked->update($updates);
                $pemesanan->update(['status' => 'lunas']);

                $nomorTiket = sprintf('TKT-%04d', (int) $pemesanan->id_pemesanan);
                $tiket = Tiket::firstOrCreate(
                    ['id_pemesanan' => $pemesanan->id_pemesanan],
                    [
                        'nomor_tiket' => $nomorTiket,
                        'kode_qr' => hash('sha256', $nomorTiket.'|'.$pemesanan->kode_booking.'|'.Str::uuid()),
                        'status' => 'aktif',
                    ]
                );

                LogNotifikasi::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'id_admin' => null,
                    'jenis' => 'verifikasi_pembayaran',
                    'isi_pesan' => "Pembayaran Midtrans {$pemesanan->kode_booking} terverifikasi otomatis dan e-tiket {$nomorTiket} diterbitkan.",
                    'waktu_kirim' => $now,
                ]);

                $paidEvent = ['pemesanan' => $pemesanan, 'tiket' => $tiket];

                return $locked;
            }

            if ($mappedStatus === 'pending') {
                $locked->update($updates);

                return $locked;
            }

            if (in_array($mappedStatus, ['expired', 'cancelled'], true)) {
                $locked->update($updates);

                if ($pemesanan->status !== 'batal') {
                    $this->restoreQuota($pemesanan);
                    $pemesanan->update(['status' => 'batal']);
                }

                LogNotifikasi::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'id_admin' => null,
                    'jenis' => $mappedStatus === 'expired' ? 'pembayaran_kedaluwarsa' : 'pembatalan_pembayaran',
                    'isi_pesan' => $mappedStatus === 'expired'
                        ? "Pembayaran Midtrans {$pemesanan->kode_booking} kedaluwarsa dan kuota sesi dikembalikan."
                        : "Pembayaran Midtrans {$pemesanan->kode_booking} dibatalkan/ditolak dan kuota sesi dikembalikan.",
                    'waktu_kirim' => now(),
                ]);

                return $locked;
            }

            if ($mappedStatus === 'partially_refunded') {
                // S12: Partial refund must NOT cancel the entire reservation, tickets, or quota.
                $locked->update($updates);

                LogNotifikasi::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'id_admin' => null,
                    'jenis' => 'refund_parsial_pembayaran',
                    'isi_pesan' => "Pembayaran Midtrans {$pemesanan->kode_booking} mengalami refund parsial. Status pemesanan dan tiket tetap dipertahankan untuk tinjauan admin.",
                    'waktu_kirim' => now(),
                ]);

                return $locked;
            }

            if ($mappedStatus === 'refunded') {
                $updates['refunded_at'] = $locked->refunded_at ?? now();
                $locked->update($updates);

                Tiket::query()
                    ->where('id_pemesanan', $pemesanan->id_pemesanan)
                    ->where('status', 'aktif')
                    ->update(['status' => 'batal']);

                if ($pemesanan->status !== 'batal') {
                    $this->restoreQuota($pemesanan);
                    $pemesanan->update(['status' => 'batal']);
                }

                LogNotifikasi::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'id_admin' => null,
                    'jenis' => 'refund_pembayaran',
                    'isi_pesan' => "Pembayaran Midtrans {$pemesanan->kode_booking} telah di-refund.",
                    'waktu_kirim' => now(),
                ]);

                $refundEvent = ['pemesanan' => $pemesanan, 'reason' => (string) ($locked->refund_reason ?? '')];

                return $locked;
            }

            return $locked;
        });

        if ($paidEvent !== null) {
            $this->emailNotifications->sendPembayaranLunasEtiket($paidEvent['pemesanan'], $paidEvent['tiket']);
        } elseif ($refundEvent !== null) {
            $this->emailNotifications->sendStatusRefund($refundEvent['pemesanan'], 'approved', $refundEvent['reason']);
        }

        return $updated;
    }

    private function restoreQuota(Pemesanan $pemesanan): void
    {
        $jadwal = Jadwal::query()
            ->where('id_jadwal', $pemesanan->id_jadwal)
            ->lockForUpdate()
            ->first();

        if (! $jadwal) {
            return;
        }

        $restored = min(
            (int) $jadwal->kuota,
            (int) $jadwal->sisa_kuota + (int) $pemesanan->jumlah_pengunjung
        );
        $jadwal->update(['sisa_kuota' => $restored]);
    }

    /**
     * @return array<string, mixed>
     */
    private function snapResponsePayload(string $snapToken, string $orderId, int $grossAmount): array
    {
        return [
            'snap_token' => $snapToken,
            'order_id' => $orderId,
            'gross_amount' => $grossAmount,
            'client_key' => (string) config('midtrans.client_key'),
            'is_production' => (bool) config('midtrans.is_production', false),
            'snap_url' => (string) config('midtrans.snap_url'),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function formatPaymentState(?Pemesanan $pemesanan, ?Pembayaran $pembayaran, bool $synced): array
    {
        return [
            'synced' => $synced,
            'reservation_id' => $pemesanan ? (int) $pemesanan->id_pemesanan : null,
            'kode' => $pemesanan?->kode_booking,
            'reservation_status' => $pemesanan?->status,
            'status' => $pembayaran?->status,
            'metode' => $pembayaran?->metode,
            'payment_type' => $pembayaran?->payment_type,
            'midtrans_order_id' => $pembayaran?->midtrans_order_id,
            'midtrans_transaction_id' => $pembayaran?->midtrans_transaction_id,
            'paid_at' => $pembayaran?->paid_at?->toIso8601String(),
            'refunded_at' => $pembayaran?->refunded_at?->toIso8601String(),
            'refund_reason' => $pembayaran?->refund_reason,
            'refund_requested_at' => $pembayaran?->refund_requested_at?->toIso8601String(),
            'refund_rejected_reason' => $pembayaran?->refund_rejected_reason,
        ];
    }

    private function isNotFoundException(Throwable $e): bool
    {
        if ((int) $e->getCode() === 404) {
            return true;
        }

        $msg = strtolower($e->getMessage());

        return str_contains($msg, '404')
            || str_contains($msg, "transaction doesn't exist")
            || str_contains($msg, 'not found');
    }

    private function isUnsupportedRefundException(string $message): bool
    {
        $lower = strtolower($message);

        return str_contains($lower, '412')
            || str_contains($lower, 'not support')
            || str_contains($lower, 'cannot be refunded')
            || str_contains($lower, 'direct refund')
            || str_contains($lower, 'not eligible');
    }

    private function extractErrorMessage(Throwable $e): string
    {
        $msg = trim($e->getMessage());
        if ($msg === '') {
            return 'Terjadi kesalahan pada gateway pembayaran.';
        }

        if (preg_match('/"status_message"\s*:\s*"([^"]+)"/', $msg, $m) === 1) {
            return $m[1];
        }

        return Str::limit($msg, 240);
    }
}
