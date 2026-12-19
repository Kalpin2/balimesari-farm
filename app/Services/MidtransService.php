<?php

namespace App\Services;

use App\Exceptions\MidtransApiException;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\PaymentAttempt;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Tiket;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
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
     * Primary key is MIDTRANS_SIGNATURE_SECRET_KEY (falls back to server_key only when empty).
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
            'settlement' => BookingStateMachine::PAY_PAID,
            'capture' => match (strtolower(trim((string) $fraudStatus))) {
                'accept' => BookingStateMachine::PAY_PAID,
                'deny' => BookingStateMachine::PAY_CANCELLED,
                default => BookingStateMachine::PAY_PENDING,
            },
            'pending' => BookingStateMachine::PAY_PENDING,
            'expire' => BookingStateMachine::PAY_EXPIRED,
            'cancel', 'deny' => BookingStateMachine::PAY_CANCELLED,
            'refund' => BookingStateMachine::PAY_REFUNDED,
            'partial_refund' => BookingStateMachine::PAY_PARTIALLY_REFUNDED,
            default => null,
        };
    }

    /**
     * 1. Generate Midtrans Snap token without holding long locks during external HTTP calls (P1-09).
     *
     * @return array<string, mixed>
     */
    public function createSnapToken(Pemesanan $pemesanan, bool $forceNew = false): array
    {
        // Phase 1: short read & validation (no HTTP inside lock).
        $snapshot = $this->loadSnapSnapshot($pemesanan);
        $grossAmount = $snapshot['gross_amount'];

        // SEC-07: Prevent spamming force_new=true to burn Midtrans API quota or flood payment_attempts.
        if ($forceNew) {
            $attemptCount = PaymentAttempt::query()
                ->where('id_pemesanan', $snapshot['id_pemesanan'])
                ->count();
            if ($attemptCount >= 10) {
                throw new MidtransApiException(
                    'Batas percobaan membuat ulang sesi pembayaran untuk reservasi ini telah tercapai. Silakan hubungi pengelola.',
                    429
                );
            }

            if (! Cache::add("midtrans:force-new:{$snapshot['id_pemesanan']}", 1, 30)) {
                throw new MidtransApiException(
                    'Tunggu 30 detik sebelum membuat ulang sesi pembayaran Midtrans untuk reservasi ini.',
                    429
                );
            }
        }

        // Phase 2: check existing Midtrans order live status OUTSIDE Cache::lock and DB transaction.
        if (
            $snapshot['has_existing_midtrans']
            && $snapshot['existing_status'] === BookingStateMachine::PAY_PENDING
            && $snapshot['existing_order_id'] !== ''
        ) {
            $existingPembayaran = Pembayaran::find($snapshot['existing_pembayaran_id']);
            try {
                $liveStatus = $this->client->getStatus($snapshot['existing_order_id']);
                $mappedLive = $this->mapMidtransStatus(
                    (string) ($liveStatus['transaction_status'] ?? ''),
                    isset($liveStatus['fraud_status']) ? (string) $liveStatus['fraud_status'] : null
                );

                if ($mappedLive === BookingStateMachine::PAY_PAID) {
                    if ($existingPembayaran) {
                        $this->applyTransactionStatus($existingPembayaran, $liveStatus, $snapshot['existing_order_id']);
                    }
                    throw new MidtransApiException(
                        'Pembayaran untuk reservasi ini sudah diterima dan lunas di Midtrans. E-tiket Anda sudah terbit.',
                        409
                    );
                }

                if (in_array($mappedLive, [BookingStateMachine::PAY_EXPIRED, BookingStateMachine::PAY_CANCELLED], true)) {
                    if ($existingPembayaran) {
                        $this->applyTransactionStatus($existingPembayaran, $liveStatus, $snapshot['existing_order_id']);
                    }
                    throw new MidtransApiException('Reservasi ini sudah dibatalkan atau kedaluwarsa di Midtrans.', 422);
                }

                if (in_array($mappedLive, [BookingStateMachine::PAY_REFUNDED, BookingStateMachine::PAY_PARTIALLY_REFUNDED], true)) {
                    if ($existingPembayaran) {
                        $this->applyTransactionStatus($existingPembayaran, $liveStatus, $snapshot['existing_order_id']);
                    }
                    throw new MidtransApiException('Reservasi ini tidak memerlukan pembayaran ulang.', 409);
                }
            } catch (MidtransApiException $e) {
                throw $e;
            } catch (Throwable $e) {
                // Ignore 404 (Snap opened but user hasn't picked a payment method yet).
                // For transient errors (timeout/5xx), NEVER silently return a stale snap_token (A5-06).
                if (! $this->isNotFoundException($e)) {
                    Log::warning('Midtrans createSnapToken gagal memverifikasi status order sebelumnya.', $this->logContext($this->resolveCorrelationId(), [
                        'id_pemesanan' => $snapshot['id_pemesanan'],
                        'kode_booking' => $snapshot['kode_booking'],
                        'midtrans_order_id' => $snapshot['existing_order_id'],
                        'http_status' => 503,
                        'error' => $this->extractErrorMessage($e),
                    ]));

                    throw new MidtransApiException(
                        'Status pembayaran sebelumnya sedang tidak dapat diverifikasi ke Midtrans. Silakan coba lagi beberapa saat.',
                        503,
                        $e
                    );
                }
            }

            if (! $forceNew && $snapshot['existing_snap_token'] !== '') {
                return $this->snapResponsePayload(
                    $snapshot['existing_snap_token'],
                    $snapshot['existing_order_id'],
                    $grossAmount
                );
            }
        }

        // Phase 3: request new Snap token from Midtrans OUTSIDE lock and DB transaction.
        $orderId = sprintf(
            '%s-%s-%s',
            $snapshot['kode_booking'],
            now()->timezone('Asia/Makassar')->format('YmdHis'),
            Str::upper(Str::random(4))
        );

        $params = [
            'transaction_details' => [
                'order_id' => $orderId,
                'gross_amount' => $grossAmount,
            ],
            'customer_details' => $snapshot['customer_details'],
            'item_details' => $snapshot['item_details'],
        ];

        try {
            $snapToken = $this->client->getSnapToken($params);
        } catch (Throwable $e) {
            Log::warning('Midtrans createSnapToken gagal membuat transaksi.', $this->logContext($this->resolveCorrelationId(), [
                'id_pemesanan' => $snapshot['id_pemesanan'],
                'kode_booking' => $snapshot['kode_booking'],
                'http_status' => 502,
                'error' => $this->extractErrorMessage($e),
            ]));

            throw new MidtransApiException(
                'Layanan pembayaran sedang sibuk, silakan coba beberapa saat lagi.',
                502,
                $e
            );
        }

        // Phase 4: short DB write under Cache::lock + row lock, preserving old order IDs in payment_attempts.
        try {
            return Cache::lock("midtrans:snap-write:{$snapshot['id_pemesanan']}", 5)->block(5, function () use ($snapshot, $snapToken, $orderId, $grossAmount, $forceNew): array {
                return DB::transaction(function () use ($snapshot, $snapToken, $orderId, $grossAmount, $forceNew): array {
                    $lockedPemesanan = Pemesanan::query()
                        ->where('id_pemesanan', $snapshot['id_pemesanan'])
                        ->lockForUpdate()
                        ->firstOrFail();

                    $lockedPembayaran = Pembayaran::query()
                        ->where('id_pemesanan', $lockedPemesanan->id_pemesanan)
                        ->lockForUpdate()
                        ->first();

                    if (
                        $lockedPemesanan->status === BookingStateMachine::PEMESANAN_LUNAS
                        || ($lockedPembayaran && BookingStateMachine::isPaidOrRefunding($lockedPembayaran->status))
                    ) {
                        throw new MidtransApiException('Reservasi ini sudah lunas dan tidak memerlukan pembayaran ulang.', 409);
                    }

                    if (
                        $lockedPemesanan->status === BookingStateMachine::PEMESANAN_BATAL
                        || ($lockedPembayaran && BookingStateMachine::isTerminalClosedPayment($lockedPembayaran->status))
                    ) {
                        throw new MidtransApiException('Reservasi ini sudah dibatalkan atau kedaluwarsa.', 422);
                    }

                    // If another concurrent request won the write race and we didn't request force_new, reuse it.
                    if (
                        ! $forceNew
                        && $lockedPembayaran
                        && $lockedPembayaran->isMidtrans()
                        && $lockedPembayaran->status === BookingStateMachine::PAY_PENDING
                        && ! empty($lockedPembayaran->snap_token)
                        && ! empty($lockedPembayaran->midtrans_order_id)
                        && $lockedPembayaran->midtrans_order_id !== $snapshot['existing_order_id']
                    ) {
                        return $this->snapResponsePayload(
                            (string) $lockedPembayaran->snap_token,
                            (string) $lockedPembayaran->midtrans_order_id,
                            $grossAmount
                        );
                    }

                    // Preserve any pre-existing midtrans_order_id in payment_attempts before overwriting.
                    if ($lockedPembayaran && ! empty($lockedPembayaran->midtrans_order_id)) {
                        PaymentAttempt::firstOrCreate(
                            ['midtrans_order_id' => (string) $lockedPembayaran->midtrans_order_id],
                            [
                                'id_pembayaran' => (int) $lockedPembayaran->id_pembayaran,
                                'id_pemesanan' => (int) $lockedPemesanan->id_pemesanan,
                                'snap_token' => $lockedPembayaran->snap_token,
                                'status' => (string) $lockedPembayaran->status,
                            ]
                        );
                    }

                    $baseTime = $lockedPemesanan->tanggal_pemesanan
                        ? $lockedPemesanan->tanggal_pemesanan->copy()->timezone('Asia/Makassar')
                        : now()->timezone('Asia/Makassar');
                    $expiredAt = $lockedPembayaran?->expired_at ?? $baseTime->addMinutes(60);

                    $savedPembayaran = Pembayaran::updateOrCreate(
                        ['id_pemesanan' => $lockedPemesanan->id_pemesanan],
                        [
                            'metode' => Pembayaran::METODE_MIDTRANS,
                            'jumlah_bayar' => (float) $lockedPemesanan->total_biaya,
                            'waktu_bayar' => null,
                            'expired_at' => $expiredAt,
                            'bukti_bayar' => null,
                            'snap_token' => $snapToken,
                            'midtrans_order_id' => $orderId,
                            'status' => BookingStateMachine::PAY_PENDING,
                        ]
                    );

                    PaymentAttempt::firstOrCreate(
                        ['midtrans_order_id' => $orderId],
                        [
                            'id_pembayaran' => (int) $savedPembayaran->id_pembayaran,
                            'id_pemesanan' => (int) $lockedPemesanan->id_pemesanan,
                            'snap_token' => $snapToken,
                            'status' => BookingStateMachine::PAY_PENDING,
                        ]
                    );

                    return $this->snapResponsePayload($snapToken, $orderId, $grossAmount);
                });
            });
        } catch (LockTimeoutException $e) {
            throw new MidtransApiException('Sesi pembayaran sedang diproses. Silakan coba lagi beberapa saat.', 409, $e);
        }
    }

    /**
     * 2. Handle Midtrans webhook notification (signature verified, history-aware, trashed-safe, idempotent).
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function handleWebhook(array $payload): array
    {
        $correlationId = $this->resolveCorrelationId();

        // SEC-05: Strictly reject non-scalar (array/object/bool) webhook fields with HTTP 422 before string casting.
        foreach (['order_id', 'status_code', 'gross_amount', 'signature_key', 'transaction_status', 'fraud_status', 'payment_type', 'transaction_id'] as $field) {
            if (array_key_exists($field, $payload) && $payload[$field] !== null) {
                $val = $payload[$field];
                if (! is_string($val) && ! is_int($val) && ! is_float($val)) {
                    Log::warning('Midtrans webhook ditolak: tipe field payload tidak valid.', $this->logContext($correlationId, [
                        'invalid_field' => $field,
                        'http_status' => 422,
                    ]));

                    throw new MidtransApiException('Payload webhook Midtrans tidak valid.', 422);
                }
            }
        }

        $orderId = (string) ($payload['order_id'] ?? '');
        $statusCode = (string) ($payload['status_code'] ?? '');
        $grossAmount = (string) ($payload['gross_amount'] ?? '');
        $signatureKey = (string) ($payload['signature_key'] ?? '');
        $transactionStatus = (string) ($payload['transaction_status'] ?? '');

        if (! $this->verifySignature($orderId, $statusCode, $grossAmount, $signatureKey)) {
            Log::warning('Midtrans webhook ditolak: signature tidak valid.', $this->logContext($correlationId, [
                'midtrans_order_id' => $orderId,
                'status_code' => $statusCode,
                'transaction_status' => $transactionStatus,
                'http_status' => 403,
            ]));

            throw new MidtransApiException('Invalid Midtrans signature key.', 403);
        }

        // P2-07: Require non-empty numeric gross_amount.
        if (trim($grossAmount) === '' || ! is_numeric($grossAmount)) {
            Log::warning('Midtrans webhook ditolak: gross_amount tidak valid.', $this->logContext($correlationId, [
                'midtrans_order_id' => $orderId,
                'transaction_status' => $transactionStatus,
                'http_status' => 422,
            ]));

            throw new MidtransApiException('Nominal gross_amount Midtrans wajib diisi dan valid.', 422);
        }

        // P0-05: Search payment_attempts history first, then pembayaran withTrashed().
        $attempt = PaymentAttempt::query()
            ->with(['pembayaran' => fn ($q) => $q->withTrashed()])
            ->where('midtrans_order_id', $orderId)
            ->first();

        $pembayaran = $attempt?->pembayaran
            ?? Pembayaran::withTrashed()->where('midtrans_order_id', $orderId)->first();

        if (! $pembayaran) {
            Log::warning('Midtrans webhook ditolak: order_id tidak ditemukan.', $this->logContext($correlationId, [
                'midtrans_order_id' => $orderId,
                'transaction_status' => $transactionStatus,
                'http_status' => 404,
            ]));

            throw new MidtransApiException('Transaksi Midtrans tidak ditemukan.', 404);
        }

        $pemesanan = Pemesanan::withTrashed()->find($pembayaran->id_pemesanan);

        // S13: Verify gross_amount matches expected payment amount.
        $expectedAmount = round((float) $pembayaran->jumlah_bayar, 2);
        $receivedAmount = round((float) $grossAmount, 2);
        if (abs($expectedAmount - $receivedAmount) > 0.01) {
            Log::warning('Midtrans webhook ditolak: nominal gross_amount tidak sesuai.', $this->logContext($correlationId, [
                'id_pemesanan' => $pembayaran->id_pemesanan,
                'kode_booking' => $pemesanan?->kode_booking,
                'midtrans_order_id' => $orderId,
                'transaction_status' => $transactionStatus,
                'expected_amount' => $expectedAmount,
                'received_amount' => $receivedAmount,
                'http_status' => 422,
            ]));

            throw new MidtransApiException('Nominal pembayaran Midtrans tidak sesuai dengan tagihan.', 422);
        }

        $fraudStatus = isset($payload['fraud_status']) ? (string) $payload['fraud_status'] : null;
        $mappedStatus = $this->mapMidtransStatus($transactionStatus, $fraudStatus);

        if ($attempt && $mappedStatus !== null) {
            $attempt->update(['status' => $mappedStatus]);
        }

        // P0-05 (A5-02): Booking/payment sits in Tempat Sampah — NEVER return 404; record manual refund anomaly.
        if ($pembayaran->trashed() || ! $pemesanan || $pemesanan->trashed()) {
            if ($mappedStatus === BookingStateMachine::PAY_PAID && $pemesanan) {
                Log::warning('Midtrans webhook anomali: pembayaran lunas untuk reservasi di Tempat Sampah.', $this->logContext($correlationId, [
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'kode_booking' => $pemesanan->kode_booking,
                    'midtrans_order_id' => $orderId,
                    'transaction_status' => $transactionStatus,
                    'anomaly' => true,
                ]));

                LogNotifikasi::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'id_admin' => null,
                    'jenis' => 'webhook_anomali_pembayaran',
                    'isi_pesan' => "Perlu Refund Manual: pembayaran lunas (Order ID {$orderId}, Midtrans {$transactionStatus}) diterima untuk {$pemesanan->kode_booking} yang berada di Tempat Sampah. Status tidak diubah.",
                    'waktu_kirim' => now()->timezone('Asia/Makassar'),
                ]);
            }

            return [
                ...$this->formatPaymentState($pemesanan, $pembayaran, true),
                'anomaly' => $mappedStatus === BookingStateMachine::PAY_PAID,
            ];
        }

        // P0-05 (A5-01): Old order_id from payment_attempts history.
        $isOldAttempt = ! empty($pembayaran->midtrans_order_id) && $pembayaran->midtrans_order_id !== $orderId;
        if ($isOldAttempt) {
            if ($mappedStatus === BookingStateMachine::PAY_PAID) {
                // If already paid via another order OR cancelled/expired/batal -> log duplicate/late anomaly!
                if (
                    $pemesanan->status === BookingStateMachine::PEMESANAN_LUNAS
                    || $pemesanan->status === BookingStateMachine::PEMESANAN_BATAL
                    || BookingStateMachine::isPaidOrRefunding($pembayaran->status)
                    || BookingStateMachine::isTerminalClosedPayment($pembayaran->status)
                ) {
                    Log::warning('Midtrans webhook anomali: pembayaran lunas ganda/terlambat pada order lama.', $this->logContext($correlationId, [
                        'id_pemesanan' => $pemesanan->id_pemesanan,
                        'kode_booking' => $pemesanan->kode_booking,
                        'midtrans_order_id' => $orderId,
                        'active_order_id' => $pembayaran->midtrans_order_id,
                        'transaction_status' => $transactionStatus,
                        'anomaly' => true,
                    ]));

                    LogNotifikasi::create([
                        'id_pemesanan' => $pemesanan->id_pemesanan,
                        'id_admin' => null,
                        'jenis' => 'webhook_anomali_pembayaran',
                        'isi_pesan' => "Perlu Refund Manual: pembayaran lunas ganda/terlambat diterima pada Order ID lama {$orderId} untuk {$pemesanan->kode_booking} (order aktif: {$pembayaran->midtrans_order_id}, status: {$pemesanan->status}/{$pembayaran->status}).",
                        'waktu_kirim' => now()->timezone('Asia/Makassar'),
                    ]);

                    return [
                        ...$this->formatPaymentState($pemesanan, $pembayaran, true),
                        'anomaly' => true,
                    ];
                }

                // Still pending -> settle using the actually-paid order_id so future refund targets the right order.
                $updated = $this->applyTransactionStatus($pembayaran, $payload, $orderId, true);
                $pemesanan->refresh();

                Log::info('Midtrans webhook diproses (order lama dipromosikan).', $this->logContext($correlationId, [
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'kode_booking' => $pemesanan->kode_booking,
                    'midtrans_order_id' => $orderId,
                    'transaction_status' => $transactionStatus,
                    'resulting_status' => $updated->status,
                ]));

                return $this->formatPaymentState($pemesanan, $updated, true);
            }

            // Non-paid event (e.g. expire/cancel) for an superseded old order must NOT cancel the newer active order.
            if (in_array($mappedStatus, [BookingStateMachine::PAY_PENDING, BookingStateMachine::PAY_EXPIRED, BookingStateMachine::PAY_CANCELLED], true)) {
                Log::info('Midtrans webhook duplikat/order lama diabaikan.', $this->logContext($correlationId, [
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'kode_booking' => $pemesanan->kode_booking,
                    'midtrans_order_id' => $orderId,
                    'active_order_id' => $pembayaran->midtrans_order_id,
                    'transaction_status' => $transactionStatus,
                ]));

                return $this->formatPaymentState($pemesanan, $pembayaran, true);
            }
        }

        $previousPayStatus = $pembayaran->status;
        $updated = $this->applyTransactionStatus($pembayaran, $payload, $orderId);
        $pemesanan = $updated->pemesanan()->first();

        Log::info('Midtrans webhook diproses.', $this->logContext($correlationId, [
            'id_pemesanan' => $pemesanan?->id_pemesanan,
            'kode_booking' => $pemesanan?->kode_booking,
            'midtrans_order_id' => $orderId,
            'transaction_status' => $transactionStatus,
            'previous_status' => $previousPayStatus,
            'resulting_status' => $updated->status,
            'duplicate' => $previousPayStatus === $updated->status,
        ]));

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
        $pembayaran = $pemesanan->pembayaran && ! $pemesanan->pembayaran->trashed()
            ? $pemesanan->pembayaran
            : null;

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

            Log::warning('Midtrans syncPaymentStatus gagal menghubungi gateway.', $this->logContext($this->resolveCorrelationId(), [
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'kode_booking' => $pemesanan->kode_booking,
                'midtrans_order_id' => $pembayaran->midtrans_order_id,
                'http_status' => 502,
                'error' => $this->extractErrorMessage($e),
            ]));

            throw new MidtransApiException(
                'Layanan pembayaran sedang sibuk, silakan coba beberapa saat lagi.',
                502,
                $e
            );
        }

        $updated = $this->applyTransactionStatus($pembayaran, $statusResponse, (string) $pembayaran->midtrans_order_id);
        $pemesanan->refresh();

        return $this->formatPaymentState($pemesanan, $updated, true);
    }

    /**
     * Pre-expiry live check used by ExpireUnpaidReservations outside DB transactions (P1-10).
     *
     * @return 'paid'|'proceed_expire'|'skip_error'
     */
    public function checkAndSyncBeforeExpire(Pemesanan $pemesanan): string
    {
        $pemesanan->loadMissing(['pembayaran']);
        $pembayaran = $pemesanan->pembayaran && ! $pemesanan->pembayaran->trashed()
            ? $pemesanan->pembayaran
            : null;

        if (! $pembayaran || ! $pembayaran->midtrans_order_id) {
            return 'proceed_expire';
        }

        try {
            $liveStatus = $this->client->getStatus((string) $pembayaran->midtrans_order_id);
        } catch (Throwable $e) {
            if ($this->isNotFoundException($e)) {
                return 'proceed_expire';
            }

            return 'skip_error';
        }

        $mapped = $this->mapMidtransStatus(
            (string) ($liveStatus['transaction_status'] ?? ''),
            isset($liveStatus['fraud_status']) ? (string) $liveStatus['fraud_status'] : null
        );

        if ($mapped === BookingStateMachine::PAY_PAID) {
            $this->applyTransactionStatus($pembayaran, $liveStatus, (string) $pembayaran->midtrans_order_id);

            return 'paid';
        }

        if ($mapped === BookingStateMachine::PAY_PENDING) {
            try {
                $this->client->cancelTransaction((string) $pembayaran->midtrans_order_id);
            } catch (Throwable $e) {
                if (! $this->isNotFoundException($e)) {
                    return 'skip_error';
                }
            }
        }

        return 'proceed_expire';
    }

    /**
     * 4. Cancel a pending/unpaid reservation safely (blocks refunding/paid states & checks live status first).
     *
     * @return array<string, mixed>
     */
    public function cancelReservation(Pemesanan $pemesanan, ?int $adminId = null): array
    {
        $pemesanan->loadMissing(['pembayaran']);
        $pembayaran = $pemesanan->pembayaran && ! $pemesanan->pembayaran->trashed()
            ? $pemesanan->pembayaran
            : null;

        if (
            $pemesanan->status === BookingStateMachine::PEMESANAN_LUNAS
            || ($pembayaran && BookingStateMachine::isPaidOrRefunding($pembayaran->status))
        ) {
            throw new MidtransApiException('Pesanan yang sudah lunas atau dalam proses refund tidak dapat dibatalkan. Gunakan fitur refund dari dashboard admin.', 422);
        }

        if (
            $pemesanan->status === BookingStateMachine::PEMESANAN_BATAL
            || ($pembayaran && BookingStateMachine::isTerminalClosedPayment($pembayaran->status))
        ) {
            return [
                ...$this->formatPaymentState($pemesanan, $pembayaran, false),
                'message' => 'Pesanan sudah berstatus dibatalkan.',
            ];
        }

        if ($pembayaran && $pembayaran->midtrans_order_id) {
            // A5-07: Check live status before cancelling to avoid state drift if payment just settled.
            try {
                $liveStatus = $this->client->getStatus((string) $pembayaran->midtrans_order_id);
                $mappedLive = $this->mapMidtransStatus(
                    (string) ($liveStatus['transaction_status'] ?? ''),
                    isset($liveStatus['fraud_status']) ? (string) $liveStatus['fraud_status'] : null
                );

                if (in_array($mappedLive, [
                    BookingStateMachine::PAY_PAID,
                    BookingStateMachine::PAY_PARTIALLY_REFUNDED,
                    BookingStateMachine::PAY_REFUNDED,
                ], true)) {
                    $this->applyTransactionStatus($pembayaran, $liveStatus, (string) $pembayaran->midtrans_order_id);
                    throw new MidtransApiException('Pesanan sudah lunas di Midtrans dan tidak dapat dibatalkan. Gunakan fitur refund dari dashboard admin.', 422);
                }

                if ($mappedLive === BookingStateMachine::PAY_PENDING) {
                    $this->client->cancelTransaction((string) $pembayaran->midtrans_order_id);
                }
            } catch (MidtransApiException $e) {
                throw $e;
            } catch (Throwable $e) {
                if (! $this->isNotFoundException($e)) {
                    Log::warning('Midtrans cancelReservation gagal memverifikasi status transaksi.', $this->logContext($this->resolveCorrelationId(), [
                        'id_pemesanan' => $pemesanan->id_pemesanan,
                        'kode_booking' => $pemesanan->kode_booking,
                        'midtrans_order_id' => $pembayaran->midtrans_order_id,
                        'http_status' => 503,
                        'error' => $this->extractErrorMessage($e),
                    ]));

                    throw new MidtransApiException(
                        'Layanan pembayaran sedang sibuk, silakan coba beberapa saat lagi.',
                        503,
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

            if (
                $lockedPemesanan->status === BookingStateMachine::PEMESANAN_LUNAS
                || ($lockedPembayaran && BookingStateMachine::isPaidOrRefunding($lockedPembayaran->status))
            ) {
                throw new MidtransApiException('Pesanan sudah lunas atau sedang dalam proses refund dan tidak dapat dibatalkan.', 422);
            }

            if ($lockedPemesanan->status !== BookingStateMachine::PEMESANAN_BATAL) {
                BookingStateMachine::assertPemesananTransition($lockedPemesanan->status, BookingStateMachine::PEMESANAN_BATAL);
                $this->restoreQuota($lockedPemesanan);
                $lockedPemesanan->update(['status' => BookingStateMachine::PEMESANAN_BATAL]);
            }

            if ($lockedPembayaran && ! BookingStateMachine::isTerminalClosedPayment($lockedPembayaran->status)) {
                BookingStateMachine::assertPembayaranTransition($lockedPembayaran->status, BookingStateMachine::PAY_CANCELLED);
                $lockedPembayaran->update(['status' => BookingStateMachine::PAY_CANCELLED]);
                PaymentAttempt::query()
                    ->where('id_pembayaran', $lockedPembayaran->id_pembayaran)
                    ->whereIn('status', [BookingStateMachine::PAY_PENDING, BookingStateMachine::PAY_MENUNGGU])
                    ->update(['status' => BookingStateMachine::PAY_CANCELLED]);
            }

            LogNotifikasi::create([
                'id_pemesanan' => $lockedPemesanan->id_pemesanan,
                'id_admin' => $adminId,
                'jenis' => 'pembatalan_pembayaran',
                'isi_pesan' => "Pemesanan {$lockedPemesanan->kode_booking} dibatalkan dan kuota sesi dikembalikan.",
                'waktu_kirim' => now()->timezone('Asia/Makassar'),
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

            if (! $lockedPembayaran || $lockedPembayaran->status !== BookingStateMachine::PAY_PAID) {
                throw new MidtransApiException(
                    'Pengajuan pengembalian dana hanya dapat dilakukan untuk pembayaran yang sudah lunas.',
                    422
                );
            }

            $tiketDigunakan = Tiket::query()
                ->where('id_pemesanan', $lockedPemesanan->id_pemesanan)
                ->where('status', BookingStateMachine::TIKET_DIGUNAKAN)
                ->lockForUpdate()
                ->exists();

            if ($tiketDigunakan) {
                throw new MidtransApiException(
                    'E-tiket sudah digunakan (check-in) sehingga tidak dapat mengajukan refund.',
                    422
                );
            }

            BookingStateMachine::assertPembayaranTransition($lockedPembayaran->status, BookingStateMachine::PAY_REFUND_REQUESTED);

            $lockedPembayaran->update([
                'status' => BookingStateMachine::PAY_REFUND_REQUESTED,
                'refund_reason' => $cleanReason,
                'refund_requested_at' => now()->timezone('Asia/Makassar'),
                'refund_rejected_reason' => null,
            ]);

            LogNotifikasi::create([
                'id_pemesanan' => $lockedPemesanan->id_pemesanan,
                'id_admin' => null,
                'jenis' => 'pengajuan_refund',
                'isi_pesan' => "Pengunjung mengajukan refund untuk {$lockedPemesanan->kode_booking}. Alasan: {$cleanReason}",
                'waktu_kirim' => now()->timezone('Asia/Makassar'),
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

            if (! $lockedPembayaran || $lockedPembayaran->status !== BookingStateMachine::PAY_REFUND_REQUESTED) {
                throw new MidtransApiException(
                    'Hanya transaksi berstatus pengajuan pengembalian dana yang dapat ditolak.',
                    422
                );
            }

            BookingStateMachine::assertPembayaranTransition($lockedPembayaran->status, BookingStateMachine::PAY_PAID);

            $lockedPembayaran->update([
                'status' => BookingStateMachine::PAY_PAID,
                'refund_rejected_reason' => $cleanReason,
            ]);

            LogNotifikasi::create([
                'id_pemesanan' => $lockedPemesanan->id_pemesanan,
                'id_admin' => $adminId,
                'jenis' => 'penolakan_refund',
                'isi_pesan' => "Pengajuan refund {$lockedPemesanan->kode_booking} ditolak admin. Alasan: {$cleanReason}",
                'waktu_kirim' => now()->timezone('Asia/Makassar'),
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
     * 5c. Admin-only Full Refund (MVP policy) for paid or refund_requested Midtrans transactions.
     *
     * @return array<string, mixed>
     */
    public function refundReservation(
        Pemesanan $pemesanan,
        ?string $reason = null,
        ?float $amount = null,
        ?int $adminId = null
    ): array {
        // Phase 1: Lock, validate (full refund only), and claim refund_processing BEFORE external HTTP call.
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

            if ($lockedPembayaran->status === BookingStateMachine::PAY_REFUNDED) {
                throw new MidtransApiException('Transaksi ini sudah di-refund sebelumnya.', 422);
            }

            if ($lockedPembayaran->status === BookingStateMachine::PAY_REFUND_PROCESSING) {
                throw new MidtransApiException('Refund untuk transaksi ini sedang diproses.', 409);
            }

            if (! in_array($lockedPembayaran->status, [BookingStateMachine::PAY_PAID, BookingStateMachine::PAY_REFUND_REQUESTED], true)) {
                throw new MidtransApiException('Hanya transaksi Midtrans berstatus paid atau refund_requested yang dapat di-refund.', 422);
            }

            $tiketDigunakan = Tiket::query()
                ->where('id_pemesanan', $lockedPemesanan->id_pemesanan)
                ->where('status', BookingStateMachine::TIKET_DIGUNAKAN)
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

            // P0-04 / Decision #2: MVP admin refund strictly supports Full Refund only.
            if ($refundAmount <= 0 || $refundAmount !== $maxAmount) {
                throw new MidtransApiException('Untuk saat ini refund melalui panel admin hanya mendukung Full Refund sebesar total pembayaran.', 422);
            }

            BookingStateMachine::assertPembayaranTransition($lockedPembayaran->status, BookingStateMachine::PAY_REFUND_PROCESSING);

            $previousStatus = $lockedPembayaran->status;
            $lockedPembayaran->update(['status' => BookingStateMachine::PAY_REFUND_PROCESSING]);

            $refundKey = sprintf(
                'RF-%d-%s',
                (int) $lockedPembayaran->id_pembayaran,
                strtoupper(substr(hash('sha256', $lockedPembayaran->midtrans_order_id.'|'.$refundAmount), 0, 16))
            );

            return [
                'pembayaran_id' => (int) $lockedPembayaran->id_pembayaran,
                'pemesanan_id' => (int) $lockedPemesanan->id_pemesanan,
                'kode_booking' => (string) $lockedPemesanan->kode_booking,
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
            $rawMessage = $this->extractErrorMessage($e);

            // P0-07: Only revert refund_processing on definite permanent 4xx rejection BEFORE execution.
            if ($this->isDefiniteRefundRejection($e, $rawMessage)) {
                DB::transaction(function () use ($prepared): void {
                    $lockedPembayaran = Pembayaran::query()
                        ->where('id_pembayaran', $prepared['pembayaran_id'])
                        ->lockForUpdate()
                        ->first();

                    if ($lockedPembayaran && $lockedPembayaran->status === BookingStateMachine::PAY_REFUND_PROCESSING) {
                        BookingStateMachine::assertPembayaranTransition($lockedPembayaran->status, $prepared['previous_status']);
                        $lockedPembayaran->update(['status' => $prepared['previous_status']]);
                    }
                });

                Log::warning('Refund Midtrans ditolak permanen; status dikembalikan.', $this->logContext($this->resolveCorrelationId(), [
                    'id_pembayaran' => $prepared['pembayaran_id'],
                    'id_pemesanan' => $prepared['pemesanan_id'],
                    'kode_booking' => $prepared['kode_booking'],
                    'midtrans_order_id' => $prepared['order_id'],
                    'reverted_to' => $prepared['previous_status'],
                    'error' => $rawMessage,
                ]));

                $friendlyMessage = $this->isUnsupportedRefundException($rawMessage)
                    ? sprintf(
                        'Metode pembayaran %s belum mendukung pengembalian dana otomatis. Silakan proses pengembalian dana secara manual.',
                        $prepared['payment_type'] ?: 'ini'
                    )
                    : 'Pengembalian dana belum dapat diproses oleh layanan pembayaran. Silakan periksa kembali atau coba beberapa saat lagi.';

                throw new MidtransApiException($friendlyMessage, 422, $e);
            }

            // Timeout / network / 5xx / unknown outcome: check live status FIRST before deciding!
            $pembayaranModel = Pembayaran::find($prepared['pembayaran_id']);
            if ($pembayaranModel) {
                $reconciled = $this->reconcileRefundProcessing($pembayaranModel, $effectiveReason, $refundAmount, $adminId);
                if (($reconciled['status'] ?? null) === BookingStateMachine::PAY_REFUNDED) {
                    return [
                        ...$reconciled,
                        'message' => 'Pengembalian dana sudah terkonfirmasi selesai setelah pengecekan ulang.',
                    ];
                }
                if (($reconciled['status'] ?? null) === BookingStateMachine::PAY_PARTIALLY_REFUNDED) {
                    throw new MidtransApiException(
                        'Midtrans mencatat refund parsial pada transaksi ini. Status diperbarui menjadi Refund Parsial untuk ditinjau admin.',
                        409,
                        $e
                    );
                }
            }

            Log::error('Refund Midtrans mengalami error tidak pasti; status dipertahankan refund_processing.', $this->logContext($this->resolveCorrelationId(), [
                'id_pembayaran' => $prepared['pembayaran_id'],
                'id_pemesanan' => $prepared['pemesanan_id'],
                'kode_booking' => $prepared['kode_booking'],
                'midtrans_order_id' => $prepared['order_id'],
                'transaction_status' => BookingStateMachine::PAY_REFUND_PROCESSING,
                'error' => $rawMessage,
            ]));

            LogNotifikasi::create([
                'id_pemesanan' => $prepared['pemesanan_id'],
                'id_admin' => $adminId,
                'jenis' => 'refund_anomali_timeout',
                'isi_pesan' => "Status refund Midtrans untuk order {$prepared['order_id']} belum pasti ({$rawMessage}). Status dikunci sebagai refund_processing guna mencegah refund ganda.",
                'waktu_kirim' => now()->timezone('Asia/Makassar'),
            ]);

            throw new MidtransApiException(
                'Status pengembalian dana belum dapat dipastikan karena koneksi ke layanan pembayaran terganggu. Status dikunci sementara untuk mencegah pengembalian dana ganda.',
                502,
                $e
            );
        }

        return $this->finalizeRefundSuccess(
            $prepared['pemesanan_id'],
            $prepared['pembayaran_id'],
            $prepared['order_id'],
            $effectiveReason,
            $refundAmount,
            $adminId
        );
    }

    /**
     * Reconcile a stuck refund_processing payment against live Midtrans status (reusable by 2C CLI).
     *
     * @return array<string, mixed>
     */
    public function reconcileRefundProcessing(
        Pembayaran $pembayaran,
        ?string $reason = null,
        ?int $refundAmount = null,
        ?int $adminId = null
    ): array {
        $pemesanan = Pemesanan::withTrashed()->find($pembayaran->id_pemesanan);
        if (! $pembayaran->midtrans_order_id) {
            return $this->formatPaymentState($pemesanan, $pembayaran, false);
        }

        try {
            $liveStatus = $this->client->getStatus((string) $pembayaran->midtrans_order_id);
        } catch (Throwable $e) {
            Log::warning('Rekonsiliasi refund_processing gagal menghubungi Midtrans.', [
                'id_pembayaran' => $pembayaran->id_pembayaran,
                'order_id' => $pembayaran->midtrans_order_id,
                'error' => $this->extractErrorMessage($e),
            ]);

            return [
                ...$this->formatPaymentState($pemesanan, $pembayaran, false),
                'reconcile_outcome' => 'unknown',
            ];
        }

        $mapped = $this->mapMidtransStatus(
            (string) ($liveStatus['transaction_status'] ?? ''),
            isset($liveStatus['fraud_status']) ? (string) $liveStatus['fraud_status'] : null
        );

        if ($mapped === BookingStateMachine::PAY_REFUNDED) {
            $effectiveReason = $reason ?: (string) ($pembayaran->refund_reason ?? 'Refund terkonfirmasi Midtrans');
            $effectiveAmount = $refundAmount ?? (int) round((float) ($this->extractRefundAmount($liveStatus) ?? $pembayaran->jumlah_bayar));

            Log::info('Rekonsiliasi refund_processing terkonfirmasi refunded.', $this->logContext($this->resolveCorrelationId(), [
                'id_pembayaran' => $pembayaran->id_pembayaran,
                'id_pemesanan' => $pembayaran->id_pemesanan,
                'kode_booking' => $pemesanan?->kode_booking,
                'midtrans_order_id' => $pembayaran->midtrans_order_id,
                'transaction_status' => (string) ($liveStatus['transaction_status'] ?? ''),
            ]));

            return $this->finalizeRefundSuccess(
                (int) $pembayaran->id_pemesanan,
                (int) $pembayaran->id_pembayaran,
                (string) $pembayaran->midtrans_order_id,
                $effectiveReason,
                $effectiveAmount,
                $adminId
            );
        }

        if ($mapped === BookingStateMachine::PAY_PARTIALLY_REFUNDED) {
            $updated = $this->applyTransactionStatus($pembayaran, $liveStatus, (string) $pembayaran->midtrans_order_id);
            $pemesanan?->refresh();

            Log::info('Rekonsiliasi refund_processing menghasilkan partially_refunded.', $this->logContext($this->resolveCorrelationId(), [
                'id_pembayaran' => $pembayaran->id_pembayaran,
                'id_pemesanan' => $pembayaran->id_pemesanan,
                'kode_booking' => $pemesanan?->kode_booking,
                'midtrans_order_id' => $pembayaran->midtrans_order_id,
                'transaction_status' => (string) ($liveStatus['transaction_status'] ?? ''),
            ]));

            return [
                ...$this->formatPaymentState($pemesanan, $updated, true),
                'reconcile_outcome' => 'partially_refunded',
            ];
        }

        Log::info('Rekonsiliasi refund_processing masih tertahan.', $this->logContext($this->resolveCorrelationId(), [
            'id_pembayaran' => $pembayaran->id_pembayaran,
            'id_pemesanan' => $pembayaran->id_pemesanan,
            'kode_booking' => $pemesanan?->kode_booking,
            'midtrans_order_id' => $pembayaran->midtrans_order_id,
            'transaction_status' => (string) ($liveStatus['transaction_status'] ?? ''),
        ]));

        return [
            ...$this->formatPaymentState($pemesanan, $pembayaran->fresh(), true),
            'reconcile_outcome' => 'still_processing',
        ];
    }

    /**
     * Shared idempotent status transition used by webhook, active sync, and pre-expiry check.
     *
     * @param  array<string, mixed>  $payload
     */
    public function applyTransactionStatus(
        Pembayaran $pembayaran,
        array $payload,
        ?string $sourceOrderId = null,
        bool $promoteSourceOrder = false
    ): Pembayaran {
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
        $extractedRefundAmount = $this->extractRefundAmount($payload);

        $paidEvent = null;
        $refundEvent = null;

        $updated = DB::transaction(function () use (
            $pembayaran,
            $mappedStatus,
            $transactionStatus,
            $paymentType,
            $transactionId,
            $sourceOrderId,
            $promoteSourceOrder,
            $extractedRefundAmount,
            &$paidEvent,
            &$refundEvent
        ): Pembayaran {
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
            if ($locked->status === BookingStateMachine::PAY_REFUNDED) {
                return $locked;
            }

            // Once paid, partially_refunded, refund_requested, or refund_processing, ignore non-refund notifications.
            if (
                in_array($locked->status, [
                    BookingStateMachine::PAY_PAID,
                    BookingStateMachine::PAY_PARTIALLY_REFUNDED,
                    BookingStateMachine::PAY_REFUND_REQUESTED,
                    BookingStateMachine::PAY_REFUND_PROCESSING,
                ], true)
                && ! in_array($mappedStatus, [
                    BookingStateMachine::PAY_REFUNDED,
                    BookingStateMachine::PAY_PARTIALLY_REFUNDED,
                ], true)
            ) {
                return $locked;
            }

            // Terminal state guard: never resurrect cancelled/expired/rejected/batal bookings.
            if (
                $mappedStatus !== BookingStateMachine::PAY_REFUNDED
                && ($pemesanan->status === BookingStateMachine::PEMESANAN_BATAL || in_array($locked->status, [
                    BookingStateMachine::PAY_CANCELLED,
                    BookingStateMachine::PAY_EXPIRED,
                    BookingStateMachine::PAY_DITOLAK,
                ], true))
            ) {
                if ($mappedStatus === BookingStateMachine::PAY_PAID) {
                    LogNotifikasi::create([
                        'id_pemesanan' => $pemesanan->id_pemesanan,
                        'id_admin' => null,
                        'jenis' => 'webhook_anomali_pembayaran',
                        'isi_pesan' => "Perlu Refund Manual: notifikasi pembayaran lunas (Midtrans {$transactionStatus}) diterima untuk {$pemesanan->kode_booking} yang sudah berstatus {$pemesanan->status}/{$locked->status}. Status dan kuota tidak diubah.",
                        'waktu_kirim' => now()->timezone('Asia/Makassar'),
                    ]);
                }

                return $locked;
            }

            // A5-11: Ignore refund webhook for an already cancelled/expired booking that never had paid money/anomaly.
            if (
                $mappedStatus === BookingStateMachine::PAY_REFUNDED
                && ($pemesanan->status === BookingStateMachine::PEMESANAN_BATAL || in_array($locked->status, [
                    BookingStateMachine::PAY_CANCELLED,
                    BookingStateMachine::PAY_EXPIRED,
                    BookingStateMachine::PAY_DITOLAK,
                ], true))
            ) {
                $hasPriorPaymentEvidence = $locked->paid_at !== null
                    || LogNotifikasi::query()
                        ->where('id_pemesanan', $pemesanan->id_pemesanan)
                        ->whereIn('jenis', ['verifikasi_pembayaran', 'webhook_anomali_pembayaran'])
                        ->exists();

                if (! $hasPriorPaymentEvidence) {
                    return $locked;
                }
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
                if ($mappedStatus === BookingStateMachine::PAY_PARTIALLY_REFUNDED && $extractedRefundAmount !== null) {
                    $metaUpdates['refund_amount'] = $extractedRefundAmount;
                }
                if ($metaUpdates !== []) {
                    $locked->update($metaUpdates);
                }

                return $locked;
            }

            if (! BookingStateMachine::canTransitionPembayaran($locked->status, $mappedStatus)) {
                return $locked;
            }

            $updates = [
                'status' => $mappedStatus,
                'payment_type' => $paymentType ?? $locked->payment_type,
                'midtrans_transaction_id' => $transactionId ?? $locked->midtrans_transaction_id,
            ];

            if ($promoteSourceOrder && $sourceOrderId) {
                $updates['midtrans_order_id'] = $sourceOrderId;
            }

            if ($mappedStatus === BookingStateMachine::PAY_PAID) {
                $now = now()->timezone('Asia/Makassar');
                $updates['paid_at'] = $locked->paid_at ?? $now;
                $updates['waktu_bayar'] = $locked->waktu_bayar ?? $now;

                BookingStateMachine::assertPemesananTransition($pemesanan->status, BookingStateMachine::PEMESANAN_LUNAS);
                $locked->update($updates);
                $pemesanan->update(['status' => BookingStateMachine::PEMESANAN_LUNAS]);

                if ($sourceOrderId) {
                    PaymentAttempt::query()
                        ->where('midtrans_order_id', $sourceOrderId)
                        ->update(['status' => BookingStateMachine::PAY_PAID]);
                }

                $unifiedCode = $pemesanan->kode_booking;
                $tiket = Tiket::firstOrCreate(
                    ['id_pemesanan' => $pemesanan->id_pemesanan],
                    [
                        'nomor_tiket' => $unifiedCode,
                        'kode_qr' => $unifiedCode,
                        'status' => BookingStateMachine::TIKET_AKTIF,
                    ]
                );

                $alreadyLogged = LogNotifikasi::query()
                    ->where('id_pemesanan', $pemesanan->id_pemesanan)
                    ->where('jenis', 'verifikasi_pembayaran')
                    ->exists();

                if (! $alreadyLogged) {
                    LogNotifikasi::create([
                        'id_pemesanan' => $pemesanan->id_pemesanan,
                        'id_admin' => null,
                        'jenis' => 'verifikasi_pembayaran',
                        'isi_pesan' => "Pembayaran Midtrans {$unifiedCode} terverifikasi otomatis dan e-tiket diterbitkan.",
                        'waktu_kirim' => $now,
                    ]);

                    $paidEvent = ['pemesanan' => $pemesanan, 'tiket' => $tiket];
                }

                return $locked;
            }

            if ($mappedStatus === BookingStateMachine::PAY_PENDING) {
                $locked->update($updates);

                return $locked;
            }

            if (in_array($mappedStatus, [BookingStateMachine::PAY_EXPIRED, BookingStateMachine::PAY_CANCELLED], true)) {
                $locked->update($updates);

                if ($sourceOrderId) {
                    PaymentAttempt::query()
                        ->where('midtrans_order_id', $sourceOrderId)
                        ->update(['status' => $mappedStatus]);
                }

                if ($pemesanan->status !== BookingStateMachine::PEMESANAN_BATAL) {
                    BookingStateMachine::assertPemesananTransition($pemesanan->status, BookingStateMachine::PEMESANAN_BATAL);
                    $this->restoreQuota($pemesanan);
                    $pemesanan->update(['status' => BookingStateMachine::PEMESANAN_BATAL]);
                }

                LogNotifikasi::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'id_admin' => null,
                    'jenis' => $mappedStatus === BookingStateMachine::PAY_EXPIRED ? 'pembayaran_kedaluwarsa' : 'pembatalan_pembayaran',
                    'isi_pesan' => $mappedStatus === BookingStateMachine::PAY_EXPIRED
                        ? "Pembayaran Midtrans {$pemesanan->kode_booking} kedaluwarsa dan kuota sesi dikembalikan."
                        : "Pembayaran Midtrans {$pemesanan->kode_booking} dibatalkan/ditolak dan kuota sesi dikembalikan.",
                    'waktu_kirim' => now()->timezone('Asia/Makassar'),
                ]);

                return $locked;
            }

            if ($mappedStatus === BookingStateMachine::PAY_PARTIALLY_REFUNDED) {
                // Decision #2 / S12: Partial refund records refund_amount and NEVER cancels ticket/booking/quota.
                if ($extractedRefundAmount !== null) {
                    $updates['refund_amount'] = $extractedRefundAmount;
                }
                $locked->update($updates);

                if ($sourceOrderId) {
                    PaymentAttempt::query()
                        ->where('midtrans_order_id', $sourceOrderId)
                        ->update(['status' => BookingStateMachine::PAY_PARTIALLY_REFUNDED]);
                }

                LogNotifikasi::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'id_admin' => null,
                    'jenis' => 'refund_parsial_pembayaran',
                    'isi_pesan' => "Pembayaran Midtrans {$pemesanan->kode_booking} mengalami refund parsial".($extractedRefundAmount !== null ? ' sebesar Rp '.number_format($extractedRefundAmount, 0, ',', '.') : '').'. Status pemesanan dan tiket tetap dipertahankan untuk tinjauan admin.',
                    'waktu_kirim' => now()->timezone('Asia/Makassar'),
                ]);

                return $locked;
            }

            if ($mappedStatus === BookingStateMachine::PAY_REFUNDED) {
                $updates['refunded_at'] = $locked->refunded_at ?? now()->timezone('Asia/Makassar');
                $updates['refund_amount'] = $extractedRefundAmount ?? $locked->refund_amount ?? (float) $locked->jumlah_bayar;
                $locked->update($updates);

                if ($sourceOrderId) {
                    PaymentAttempt::query()
                        ->where('midtrans_order_id', $sourceOrderId)
                        ->update(['status' => BookingStateMachine::PAY_REFUNDED]);
                }

                Tiket::query()
                    ->where('id_pemesanan', $pemesanan->id_pemesanan)
                    ->where('status', BookingStateMachine::TIKET_AKTIF)
                    ->update(['status' => BookingStateMachine::TIKET_BATAL]);

                if ($pemesanan->status !== BookingStateMachine::PEMESANAN_BATAL) {
                    BookingStateMachine::assertPemesananTransition($pemesanan->status, BookingStateMachine::PEMESANAN_BATAL);
                    $this->restoreQuota($pemesanan);
                    $pemesanan->update(['status' => BookingStateMachine::PEMESANAN_BATAL]);
                }

                LogNotifikasi::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'id_admin' => null,
                    'jenis' => 'refund_pembayaran',
                    'isi_pesan' => "Pembayaran Midtrans {$pemesanan->kode_booking} telah di-refund.",
                    'waktu_kirim' => now()->timezone('Asia/Makassar'),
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

    /**
     * @return array<string, mixed>
     */
    private function loadSnapSnapshot(Pemesanan $pemesanan): array
    {
        $pemesanan->refresh();
        $pemesanan->load(['pengunjung', 'jadwal.paketWisataWithTrashed', 'pembayaran']);

        $existing = $pemesanan->pembayaran && ! $pemesanan->pembayaran->trashed()
            ? $pemesanan->pembayaran
            : null;

        if (
            $pemesanan->status === BookingStateMachine::PEMESANAN_LUNAS
            || ($existing && BookingStateMachine::isPaidOrRefunding($existing->status))
        ) {
            throw new MidtransApiException('Reservasi ini sudah lunas dan tidak memerlukan pembayaran ulang.', 409);
        }

        if (
            $pemesanan->status === BookingStateMachine::PEMESANAN_BATAL
            || ($existing && BookingStateMachine::isTerminalClosedPayment($existing->status))
        ) {
            throw new MidtransApiException('Reservasi ini sudah dibatalkan atau kedaluwarsa.', 422);
        }

        $grossAmount = (int) round((float) $pemesanan->total_biaya);
        if ($grossAmount <= 0) {
            throw new MidtransApiException('Total biaya reservasi tidak valid untuk diproses.', 422);
        }

        $paket = $pemesanan->jadwal?->paketWisataWithTrashed;
        $snapshotNamaPaket = $pemesanan->snapshotNamaPaket() ?: $pemesanan->kode_booking;
        $unitPrice = (int) round($pemesanan->snapshotHargaSatuan());
        $qty = max(1, (int) $pemesanan->jumlah_pengunjung);

        if ($unitPrice > 0 && ($unitPrice * $qty) === $grossAmount) {
            $itemDetails = [[
                'id' => $paket ? ('PKT-'.$paket->id_paket) : $pemesanan->kode_booking,
                'price' => $unitPrice,
                'quantity' => $qty,
                'name' => Str::limit($snapshotNamaPaket, 50, ''),
            ]];
        } else {
            $itemDetails = [[
                'id' => $pemesanan->kode_booking,
                'price' => $grossAmount,
                'quantity' => 1,
                'name' => Str::limit('Reservasi '.$snapshotNamaPaket, 50, ''),
            ]];
        }

        return [
            'id_pemesanan' => (int) $pemesanan->id_pemesanan,
            'kode_booking' => $pemesanan->kode_booking,
            'gross_amount' => $grossAmount,
            'has_existing_midtrans' => (bool) ($existing && $existing->isMidtrans()),
            'existing_pembayaran_id' => $existing ? (int) $existing->id_pembayaran : null,
            'existing_status' => (string) ($existing?->status ?? ''),
            'existing_order_id' => (string) ($existing?->midtrans_order_id ?? ''),
            'existing_snap_token' => (string) ($existing?->snap_token ?? ''),
            'customer_details' => [
                'first_name' => $pemesanan->snapshotNamaPengunjung() ?: 'Pengunjung Bali Mesari Farm',
                'email' => $pemesanan->snapshotEmail(),
                'phone' => $pemesanan->snapshotNoHp(),
            ],
            'item_details' => $itemDetails,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function finalizeRefundSuccess(
        int $pemesananId,
        int $pembayaranId,
        string $orderId,
        string $effectiveReason,
        int $refundAmount,
        ?int $adminId
    ): array {
        $didTransitionToRefunded = false;
        $result = DB::transaction(function () use ($pemesananId, $pembayaranId, $orderId, $effectiveReason, $refundAmount, $adminId, &$didTransitionToRefunded): array {
            $lockedPemesanan = Pemesanan::query()
                ->where('id_pemesanan', $pemesananId)
                ->lockForUpdate()
                ->firstOrFail();

            $lockedPembayaran = Pembayaran::query()
                ->where('id_pembayaran', $pembayaranId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedPembayaran->status === BookingStateMachine::PAY_REFUNDED) {
                return [$lockedPemesanan, $lockedPembayaran];
            }

            BookingStateMachine::assertPembayaranTransition($lockedPembayaran->status, BookingStateMachine::PAY_REFUNDED);
            $didTransitionToRefunded = true;

            $lockedPembayaran->update([
                'status' => BookingStateMachine::PAY_REFUNDED,
                'refunded_at' => now()->timezone('Asia/Makassar'),
                'refund_amount' => $refundAmount,
                'refund_reason' => $effectiveReason,
                'refund_rejected_reason' => null,
            ]);

            PaymentAttempt::query()
                ->where('midtrans_order_id', $orderId)
                ->update(['status' => BookingStateMachine::PAY_REFUNDED]);

            Tiket::query()
                ->where('id_pemesanan', $lockedPemesanan->id_pemesanan)
                ->where('status', BookingStateMachine::TIKET_AKTIF)
                ->update(['status' => BookingStateMachine::TIKET_BATAL]);

            if ($lockedPemesanan->status !== BookingStateMachine::PEMESANAN_BATAL) {
                BookingStateMachine::assertPemesananTransition($lockedPemesanan->status, BookingStateMachine::PEMESANAN_BATAL);
                $this->restoreQuota($lockedPemesanan);
                $lockedPemesanan->update(['status' => BookingStateMachine::PEMESANAN_BATAL]);
            }

            LogNotifikasi::create([
                'id_pemesanan' => $lockedPemesanan->id_pemesanan,
                'id_admin' => $adminId,
                'jenis' => 'refund_pembayaran',
                'isi_pesan' => 'Refund sebesar Rp '.number_format($refundAmount, 0, ',', '.')." untuk {$lockedPemesanan->kode_booking} berhasil diproses. Alasan: {$effectiveReason}",
                'waktu_kirim' => now()->timezone('Asia/Makassar'),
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
     * @param  array<string, mixed>  $payload
     */
    private function extractRefundAmount(array $payload): ?float
    {
        if (isset($payload['refund_amount']) && is_numeric($payload['refund_amount'])) {
            return round((float) $payload['refund_amount'], 2);
        }

        if (isset($payload['refunds']) && is_array($payload['refunds'])) {
            $sum = 0.0;
            $found = false;
            foreach ($payload['refunds'] as $refund) {
                if (is_array($refund) && isset($refund['refund_amount']) && is_numeric($refund['refund_amount'])) {
                    $sum += (float) $refund['refund_amount'];
                    $found = true;
                }
            }
            if ($found) {
                return round($sum, 2);
            }
        }

        return null;
    }

    private function isDefiniteRefundRejection(Throwable $e, string $rawMessage): bool
    {
        $code = (int) $e->getCode();
        if (in_array($code, [400, 401, 403, 404, 406, 412, 422], true)) {
            return true;
        }

        if ($this->isUnsupportedRefundException($rawMessage)) {
            return true;
        }

        return preg_match('/HTTP status code:\s*(400|401|403|404|406|412|422)\b/i', $e->getMessage()) === 1;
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
        $tiket = $pemesanan ? $pemesanan->tiket()->whereNull('deleted_at')->first() : null;

        return [
            'synced' => $synced,
            'reservation_id' => $pemesanan ? (int) $pemesanan->id_pemesanan : null,
            'kode' => $pemesanan?->kode_booking,
            'reservation_status' => $pemesanan?->status,
            'is_paid' => $pemesanan?->status === BookingStateMachine::PEMESANAN_LUNAS || (bool) $pembayaran?->isPaid(),
            'has_ticket' => $tiket !== null,
            'tiket_nomor' => $tiket?->nomor_tiket,
            'status' => $pembayaran?->status,
            'metode' => $pembayaran?->metode,
            'payment_type' => $pembayaran?->payment_type,
            'midtrans_order_id' => $pembayaran?->midtrans_order_id,
            'midtrans_transaction_id' => $pembayaran?->midtrans_transaction_id,
            'paid_at' => $pembayaran?->paid_at?->toIso8601String(),
            'expired_at' => $pembayaran?->expired_at?->timezone('Asia/Makassar')->toIso8601String(),
            'refunded_at' => $pembayaran?->refunded_at?->toIso8601String(),
            'refund_amount' => $pembayaran?->refund_amount !== null ? (float) $pembayaran->refund_amount : null,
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

    private function resolveCorrelationId(): string
    {
        try {
            if (app()->bound('request')) {
                $header = (string) request()->header('X-Request-Id', '');
                $clean = preg_replace('/[^A-Za-z0-9\-_]/', '', $header) ?? '';
                if ($clean !== '') {
                    return Str::limit($clean, 64, '');
                }
            }
        } catch (Throwable) {
            // Fall through to UUID.
        }

        return (string) Str::uuid();
    }

    /**
     * Build consistent structured log context without leaking secrets or raw PII.
     *
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    private function logContext(string $correlationId, array $extra = []): array
    {
        return array_merge(['correlation_id' => $correlationId], $extra);
    }
}
