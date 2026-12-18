<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePembayaranRequest;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PembayaranController extends Controller
{
    public function show(Request $request, ?string $kode = null): Response
    {
        if ($kode === null || trim($kode) === '') {
            return Inertia::render('Reservasi/Pembayaran', [
                'kode' => '',
                'pesanan' => null,
                'needsVerification' => false,
                'submissionToken' => (string) Str::uuid(),
            ]);
        }

        $id = Pemesanan::parseKodeBooking($kode);
        $pemesanan = $id
            ? Pemesanan::with(['pengunjung', 'jadwal.paketWisata', 'pembayaran'])->find($id)
            : null;

        $isAdmin = $request->user('admin') !== null;

        if (! $pemesanan) {
            if ($isAdmin) {
                abort(404);
            }

            // S9: Uniform verification screen to prevent booking existence oracle.
            return Inertia::render('Reservasi/Pembayaran', [
                'kode' => strtoupper(trim($kode)),
                'pesanan' => null,
                'needsVerification' => true,
                'verificationFailed' => false,
                'submissionToken' => (string) Str::uuid(),
            ]);
        }

        $kodeResmi = $pemesanan->kode_booking;
        $verifiedList = (array) $request->session()->get('verified_bookings', []);
        $authorized = $isAdmin || in_array($kodeResmi, $verifiedList, true);

        if (! $authorized) {
            return Inertia::render('Reservasi/Pembayaran', [
                'kode' => $kodeResmi,
                'pesanan' => null,
                'needsVerification' => true,
                'verificationFailed' => false,
                'submissionToken' => (string) Str::uuid(),
            ]);
        }

        $jadwal = $pemesanan->jadwal;
        $paket = $jadwal?->paketWisata;
        $pembayaran = $pemesanan->pembayaran;

        return Inertia::render('Reservasi/Pembayaran', [
            'kode' => $kodeResmi,
            'needsVerification' => false,
            'submissionToken' => (string) Str::uuid(),
            'midtrans' => $this->publicMidtransConfig(),
            'pesanan' => [
                'id_pemesanan' => (int) $pemesanan->id_pemesanan,
                'kode' => $kodeResmi,
                'status' => $pemesanan->status,
                'pemesan' => $pemesanan->pengunjung?->nama ?? '',
                'email' => $pemesanan->pengunjung?->email ?? '',
                'jumlah' => (int) $pemesanan->jumlah_pengunjung,
                'total_biaya' => (float) $pemesanan->total_biaya,
                'paket' => $paket?->nama_paket ?? '',
                'tanggal' => $jadwal ? substr((string) $jadwal->tanggal, 0, 10) : '',
                'jam_mulai' => $jadwal ? $jadwal->formattedJamMulai() : '',
                'jam_selesai' => $jadwal ? $jadwal->formattedJamSelesai() : '',
                'pembayaran' => $pembayaran ? [
                    'metode' => $pembayaran->metode,
                    'is_midtrans' => $pembayaran->isMidtrans(),
                    'jumlah_bayar' => (float) $pembayaran->jumlah_bayar,
                    'status' => $pembayaran->status,
                    'waktu_bayar' => $pembayaran->waktu_bayar?->toIso8601String(),
                    'has_bukti' => (bool) $pembayaran->bukti_bayar,
                    'payment_type' => $pembayaran->payment_type,
                    'midtrans_order_id' => $pembayaran->midtrans_order_id,
                    'midtrans_transaction_id' => $pembayaran->midtrans_transaction_id,
                    'paid_at' => $pembayaran->paid_at?->toIso8601String(),
                    'refunded_at' => $pembayaran->refunded_at?->toIso8601String(),
                    'refund_reason' => $pembayaran->refund_reason,
                    'refund_requested_at' => $pembayaran->refund_requested_at?->toIso8601String(),
                    'refund_rejected_reason' => $pembayaran->refund_rejected_reason,
                ] : null,
            ],
        ]);
    }

    public function verifyAccess(Request $request, string $kode): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email:rfc', 'max:150'],
        ], [
            'email.required' => 'Email pemesan wajib diisi.',
            'email.email' => 'Format email tidak valid.',
        ]);

        $id = Pemesanan::parseKodeBooking($kode);
        $pemesanan = $id ? Pemesanan::with('pengunjung')->find($id) : null;
        $emailInput = strtolower(trim($validated['email']));

        if (! $pemesanan || strtolower((string) $pemesanan->pengunjung?->email) !== $emailInput) {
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

        return redirect()->route('pembayaran.kode', ['kode' => $kodeResmi]);
    }

    public function store(StorePembayaranRequest $request, string $kode): RedirectResponse
    {
        $id = Pemesanan::parseKodeBooking($kode);
        if (! $id) {
            abort(404);
        }

        $validated = $request->validated();
        $idemKey = trim((string) ($validated['idempotency_key'] ?? ''));
        $effectiveKey = $idemKey !== ''
            ? "key:{$kode}|{$idemKey}"
            : sprintf('auto:%d|%s|%s|%s', $id, $validated['email'], $validated['metode'], (string) $request->ip());
        $ttl = $idemKey !== '' ? now()->addMinutes(15) : now()->addSeconds(15);

        $hash = hash('sha256', $effectiveKey);
        $cacheKey = "pembayaran:idem:{$hash}";

        if (Cache::get($cacheKey) === true) {
            return redirect()
                ->route('pembayaran.kode', ['kode' => Pemesanan::formatKodeBooking($id)])
                ->with('success', 'Konfirmasi pembayaran sudah tercatat.');
        }

        $kodeResmi = Cache::lock("pembayaran:lock:{$hash}", 10)->block(5, function () use ($cacheKey, $id, $validated, $request, $ttl): string {
            if (Cache::get($cacheKey) === true) {
                return Pemesanan::formatKodeBooking($id);
            }

            $kodeSaved = $this->processPaymentUpload($id, $validated, $request);
            Cache::put($cacheKey, true, $ttl);

            return $kodeSaved;
        });

        return redirect()
            ->route('pembayaran.kode', ['kode' => $kodeResmi])
            ->with('success', 'Bukti pembayaran berhasil diunggah dan menunggu verifikasi admin.');
    }

    private function processPaymentUpload(int $idPemesanan, array $validated, StorePembayaranRequest $request): string
    {
        $file = $request->file('bukti_bayar');

        $kodeResmi = DB::transaction(function () use ($idPemesanan, $validated, $file): string {
            $pemesanan = Pemesanan::query()
                ->with(['pengunjung', 'pembayaran'])
                ->where('id_pemesanan', $idPemesanan)
                ->lockForUpdate()
                ->first();

            if (! $pemesanan) {
                abort(404);
            }

            if (strtolower((string) $pemesanan->pengunjung?->email) !== $validated['email']) {
                throw ValidationException::withMessages([
                    'email' => 'Email tidak cocok dengan data pemesanan ini.',
                ]);
            }

            $existingBayar = $pemesanan->pembayaran;
            if (
                $pemesanan->status === 'lunas'
                || $pemesanan->status === 'batal'
                || $existingBayar?->isPaid()
                || in_array($existingBayar?->status, ['refunded', 'refund_requested', 'refund_processing', 'expired', 'cancelled', 'ditolak'], true)
            ) {
                throw ValidationException::withMessages([
                    'pembayaran' => 'Pemesanan ini sudah lunas, dibatalkan, kedaluwarsa, atau telah diverifikasi.',
                ]);
            }

            // S11: Do not overwrite an active Midtrans payment with manual upload.
            if ($existingBayar && $existingBayar->isMidtrans()) {
                throw ValidationException::withMessages([
                    'pembayaran' => 'Pemesanan ini sudah memiliki sesi pembayaran Midtrans. Selesaikan lewat Midtrans atau batalkan terlebih dahulu.',
                ]);
            }

            $oldPath = $pemesanan->pembayaran?->bukti_bayar;
            $storedPath = $oldPath;

            if ($file !== null) {
                $ext = $file->extension() ?: 'bin';
                $filename = (string) Str::uuid().'.'.$ext;
                $storedPath = $file->storeAs('bukti-bayar', $filename, 'local');

                if ($oldPath && Storage::disk('local')->exists($oldPath)) {
                    Storage::disk('local')->delete($oldPath);
                }
            } elseif ($validated['metode'] === 'lokasi') {
                $storedPath = null;
                if ($oldPath && Storage::disk('local')->exists($oldPath)) {
                    Storage::disk('local')->delete($oldPath);
                }
            }

            Pembayaran::updateOrCreate(
                ['id_pemesanan' => $pemesanan->id_pemesanan],
                [
                    'metode' => $validated['metode'],
                    'jumlah_bayar' => (float) $pemesanan->total_biaya,
                    'waktu_bayar' => now(),
                    'bukti_bayar' => $storedPath,
                    'status' => 'menunggu',
                ]
            );

            return $pemesanan->kode_booking;
        });

        $verified = (array) $request->session()->get('verified_bookings', []);
        if (! in_array($kodeResmi, $verified, true)) {
            $verified[] = $kodeResmi;
            $request->session()->put('verified_bookings', $verified);
        }

        return $kodeResmi;
    }

    /**
     * Public-safe Midtrans config (never exposes server_key or signature_secret_key).
     *
     * @return array{client_key: string, is_production: bool, snap_url: string, enabled: bool}
     */
    private function publicMidtransConfig(): array
    {
        $clientKey = (string) config('midtrans.client_key', '');
        $serverKey = (string) config('midtrans.server_key', '');

        return [
            'client_key' => $clientKey,
            'is_production' => (bool) config('midtrans.is_production', false),
            'snap_url' => (string) config('midtrans.snap_url'),
            'enabled' => $clientKey !== '' && $serverKey !== '',
        ];
    }
}
