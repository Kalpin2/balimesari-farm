<?php

namespace App\Http\Controllers;

use App\Models\Pemesanan;
use App\Models\Tiket;
use App\Services\BookingStateMachine;
use App\Services\SeoService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CekTiketController extends Controller
{
    public function __construct(private readonly SeoService $seo) {}

    public function cekIndex(Request $request): Response
    {
        return Inertia::render('Cek', [
            'isLive' => true,
            'initialKode' => strtoupper(trim((string) $request->query('kode', ''))),
            'hasil' => null,
            'seo' => $this->seo->forCek($request),
        ]);
    }

    public function cekLookup(Request $request): Response
    {
        $validated = $request->validate([
            'kode' => ['required', 'string', 'max:30'],
            'email' => ['required', 'email:rfc', 'max:150'],
        ], [
            'kode.required' => 'Kode booking belum diisi.',
            'email.required' => 'Email pemesan belum diisi.',
            'email.email' => 'Format email belum benar.',
        ]);

        $kodeInput = Pemesanan::normalizeKodeInput($validated['kode']);
        $emailInput = strtolower(trim($validated['email']));
        $pemesanan = Pemesanan::findByAnyCode(
            $kodeInput,
            false,
            ['pengunjung', 'jadwal.paketWisataWithTrashed', 'pembayaran', 'tiket']
        );

        if (! $pemesanan || ! hash_equals(strtolower($pemesanan->snapshotEmail()), $emailInput)) {
            return Inertia::render('Cek', [
                'isLive' => true,
                'initialKode' => $kodeInput,
                'hasil' => [
                    'ok' => false,
                    'tidakCocok' => true,
                    'pesan' => 'Kode booking atau email tidak ditemukan. Periksa kembali keduanya.',
                ],
                'seo' => $this->seo->forCek($request),
            ]);
        }

        $kodeResmi = $pemesanan->kode_booking;
        $verified = (array) $request->session()->get('verified_bookings', []);
        if (! in_array($kodeResmi, $verified, true)) {
            $verified[] = $kodeResmi;
            $request->session()->put('verified_bookings', $verified);
        }

        $pembayaran = $pemesanan->pembayaran && ! $pemesanan->pembayaran->trashed()
            ? $pemesanan->pembayaran
            : null;
        $tiket = $pemesanan->tiket->first(fn ($t) => ! $t->trashed());
        $effectiveExpiredAt = $pembayaran?->expired_at
            ? $pembayaran->expired_at->copy()->timezone('Asia/Makassar')
            : ($pemesanan->status === 'menunggu' && $pemesanan->tanggal_pemesanan
                ? $pemesanan->tanggal_pemesanan->copy()->timezone('Asia/Makassar')->addMinutes(60)
                : null);

        // SEC-01: Never return cross-booking history linked only by an unverified email address.
        $riwayat = [];

        $paketNama = $pemesanan->snapshotNamaPaket();
        $tanggalKunjungan = $pemesanan->snapshotTanggalKunjungan();
        $jamMulai = $pemesanan->snapshotJamMulai();
        $jamSelesai = $pemesanan->snapshotJamSelesai();

        return Inertia::render('Cek', [
            'isLive' => true,
            'initialKode' => $kodeResmi,
            'hasil' => [
                'ok' => true,
                'pemesanan' => [
                    'id_pemesanan' => (int) $pemesanan->id_pemesanan,
                    'kode' => $kodeResmi,
                    'jumlah_pengunjung' => (int) $pemesanan->jumlah_pengunjung,
                    'total_biaya' => (float) $pemesanan->total_biaya,
                    'status' => $pemesanan->status,
                    'expired_at' => $effectiveExpiredAt?->toIso8601String(),
                    'expired_at_label' => $effectiveExpiredAt?->locale('id')->translatedFormat('d M Y, H.i'),
                ],
                'pengunjung' => [
                    'nama' => $pemesanan->snapshotNamaPengunjung() ?: '-',
                ],
                'paket' => $paketNama !== '' ? ['nama_paket' => $paketNama] : null,
                'jadwal' => $tanggalKunjungan !== '' ? [
                    'tanggal' => $tanggalKunjungan,
                    'jam_mulai' => $jamMulai,
                    'jam_selesai' => $jamSelesai,
                ] : null,
                'pembayaran' => $pembayaran ? [
                    'metode' => $pembayaran->metode,
                    'is_midtrans' => $pembayaran->isMidtrans(),
                    'midtrans_order_id' => $pembayaran->midtrans_order_id,
                    'payment_type' => $pembayaran->payment_type,
                    'midtrans_transaction_id' => $pembayaran->midtrans_transaction_id,
                    'waktu_bayar' => ($pembayaran->paid_at ?? $pembayaran->waktu_bayar)?->toIso8601String(),
                    'expired_at' => $effectiveExpiredAt?->toIso8601String(),
                    'expired_at_label' => $effectiveExpiredAt?->locale('id')->translatedFormat('d M Y, H.i'),
                    'paid_at' => $pembayaran->paid_at?->toIso8601String(),
                    'refunded_at' => $pembayaran->refunded_at?->toIso8601String(),
                    'refund_amount' => $pembayaran->refund_amount !== null ? (float) $pembayaran->refund_amount : null,
                    'refund_reason' => $pembayaran->refund_reason,
                    'refund_requested_at' => $pembayaran->refund_requested_at?->toIso8601String(),
                    'refund_rejected_reason' => $pembayaran->refund_rejected_reason,
                    'status' => $pembayaran->status,
                ] : null,
                'tiket' => $tiket ? [
                    'id_tiket' => (int) $tiket->id_tiket,
                    'nomor_tiket' => $tiket->nomor_tiket,
                    // S15 + P1-06: Unified QR visibility rule across /cek and /tiket/{kode}.
                    'kode_qr' => BookingStateMachine::isQrAccessible($pemesanan, $pembayaran, $tiket)
                        ? $tiket->kode_qr
                        : null,
                    'status' => $tiket->status,
                ] : null,
                'riwayat' => $riwayat,
            ],
            'seo' => $this->seo->forCek($request),
        ]);
    }

    public function verifyTiketAccess(Request $request, string $kode): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email:rfc', 'max:150'],
        ], [
            'email.required' => 'Email pemesan wajib diisi.',
            'email.email' => 'Format email tidak valid.',
        ]);

        $trimmed = Pemesanan::normalizeKodeInput($kode);
        $pemesanan = Pemesanan::findByAnyCode($trimmed, false, ['pengunjung']);

        $emailInput = strtolower(trim($validated['email']));
        if (! $pemesanan || ! hash_equals(strtolower($pemesanan->snapshotEmail()), $emailInput)) {
            throw ValidationException::withMessages([
                'email' => 'Kode booking atau email tidak cocok dengan data pemesanan ini.',
            ]);
        }

        $kodeResmi = $pemesanan->kode_booking;
        $verified = (array) $request->session()->get('verified_bookings', []);
        if (! in_array($kodeResmi, $verified, true)) {
            $verified[] = $kodeResmi;
            $request->session()->put('verified_bookings', $verified);
        }

        return redirect()->route('tiket.show', ['kode' => $kodeResmi]);
    }

    public function showTiket(Request $request, ?string $kode = null): Response
    {
        if ($kode === null || trim($kode) === '') {
            return Inertia::render('Tiket/Show', [
                'isLive' => true,
                'kode' => '',
                'needsVerification' => true,
                'verificationFailed' => false,
                'dataTiket' => null,
            ]);
        }

        $trimmed = Pemesanan::normalizeKodeInput($kode);
        $pemesanan = Pemesanan::findByAnyCode(
            $trimmed,
            false,
            ['pengunjung', 'jadwal.paketWisataWithTrashed', 'pembayaran', 'tiket']
        );

        $isAdmin = $request->user('admin') !== null;

        if (! $pemesanan) {
            if ($isAdmin) {
                abort(404);
            }

            // S9: Uniform verification screen to prevent booking existence oracle.
            return Inertia::render('Tiket/Show', [
                'isLive' => true,
                'kode' => $trimmed,
                'needsVerification' => true,
                'verificationFailed' => false,
                'dataTiket' => null,
            ]);
        }

        $kodeResmi = $pemesanan->kode_booking;
        $verified = (array) $request->session()->get('verified_bookings', []);
        $authorized = $isAdmin || in_array($kodeResmi, $verified, true);
        if (! $authorized) {
            return Inertia::render('Tiket/Show', [
                'isLive' => true,
                'kode' => $trimmed,
                'needsVerification' => true,
                'verificationFailed' => false,
                'dataTiket' => null,
            ]);
        }

        $pembayaran = $pemesanan->pembayaran && ! $pemesanan->pembayaran->trashed()
            ? $pemesanan->pembayaran
            : null;
        $tiket = $pemesanan->tiket->first(fn ($t) => ! $t->trashed());
        if ($pemesanan->status !== BookingStateMachine::PEMESANAN_LUNAS || ! $tiket) {
            return Inertia::render('Tiket/Show', [
                'isLive' => true,
                'kode' => $kodeResmi,
                'needsVerification' => false,
                'belumLunas' => true,
                'dataTiket' => null,
            ]);
        }

        $qrAccessible = BookingStateMachine::isQrAccessible($pemesanan, $pembayaran, $tiket);
        $qrHiddenReason = null;
        if (! $qrAccessible) {
            $qrHiddenReason = match (true) {
                $tiket->status === BookingStateMachine::TIKET_BATAL => 'E-tiket ini sudah dibatalkan sehingga kode QR tidak dapat digunakan.',
                $pembayaran?->status === BookingStateMachine::PAY_REFUND_REQUESTED => 'Kode QR disembunyikan sementara karena pesanan sedang dalam proses pengajuan refund.',
                $pembayaran?->status === BookingStateMachine::PAY_REFUND_PROCESSING => 'Kode QR disembunyikan sementara karena refund sedang diproses ke Midtrans.',
                $pembayaran?->status === BookingStateMachine::PAY_REFUNDED => 'Pesanan ini telah di-refund sehingga kode QR sudah tidak berlaku.',
                default => 'Kode QR tidak tersedia karena status pembayaran belum lunas atau tidak valid.',
            };
        }

        return Inertia::render('Tiket/Show', [
            'isLive' => true,
            'kode' => $kodeResmi,
            'needsVerification' => false,
            'belumLunas' => false,
            'dataTiket' => [
                'tiket' => [
                    'id_tiket' => (int) $tiket->id_tiket,
                    'nomor_tiket' => $tiket->nomor_tiket,
                    'kode_qr' => $qrAccessible ? $tiket->kode_qr : null,
                    'status' => $tiket->status,
                ],
                'payment_status' => $pembayaran?->status,
                'qr_hidden_reason' => $qrHiddenReason,
                'kode' => $kodeResmi,
                'pemesan' => $pemesanan->snapshotNamaPengunjung() ?: '-',
                'jumlah' => (int) $pemesanan->jumlah_pengunjung,
                'total_biaya' => (float) $pemesanan->total_biaya,
                'paket' => $pemesanan->snapshotNamaPaket() ?: '-',
                'tanggal' => $pemesanan->snapshotTanggalKunjungan(),
                'jam_mulai' => $pemesanan->snapshotJamMulai(),
                'jam_selesai' => $pemesanan->snapshotJamSelesai(),
            ],
        ]);
    }
}
