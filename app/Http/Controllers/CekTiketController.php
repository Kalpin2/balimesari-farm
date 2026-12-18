<?php

namespace App\Http\Controllers;

use App\Models\Pemesanan;
use App\Models\Tiket;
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

        $kodeInput = strtoupper(trim($validated['kode']));
        $emailInput = strtolower(trim($validated['email']));
        $idPemesanan = Pemesanan::parseKodeBooking($kodeInput);

        $pemesanan = $idPemesanan
            ? Pemesanan::with(['pengunjung', 'jadwal.paketWisata', 'pembayaran', 'tiket'])->find($idPemesanan)
            : null;

        if (! $pemesanan || strtolower((string) $pemesanan->pengunjung?->email) !== $emailInput) {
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

        $jadwal = $pemesanan->jadwal;
        $paket = $jadwal?->paketWisata;
        $pembayaran = $pemesanan->pembayaran;
        $tiket = $pemesanan->tiket->first();

        $riwayat = Pemesanan::query()
            ->with(['jadwal.paketWisata'])
            ->where('id_pengunjung', $pemesanan->id_pengunjung)
            ->where('id_pemesanan', '!=', $pemesanan->id_pemesanan)
            ->orderByDesc('tanggal_pemesanan')
            ->limit(10)
            ->get()
            ->map(function (Pemesanan $row): array {
                $rJadwal = $row->jadwal;

                return [
                    'id_pemesanan' => (int) $row->id_pemesanan,
                    'kode' => $row->kode_booking,
                    'tanggal' => $rJadwal ? substr((string) $rJadwal->tanggal, 0, 10) : null,
                    'paket' => $rJadwal?->paketWisata?->nama_paket ?? '[ISI]',
                    'jumlah_pengunjung' => (int) $row->jumlah_pengunjung,
                    'status' => $row->status,
                ];
            })
            ->values();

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
                ],
                'pengunjung' => [
                    'nama' => $pemesanan->pengunjung?->nama ?? '[ISI]',
                ],
                'paket' => $paket ? ['nama_paket' => $paket->nama_paket] : null,
                'jadwal' => $jadwal ? [
                    'tanggal' => substr((string) $jadwal->tanggal, 0, 10),
                    'jam_mulai' => $jadwal->formattedJamMulai(),
                    'jam_selesai' => $jadwal->formattedJamSelesai(),
                ] : null,
                'pembayaran' => $pembayaran ? [
                    'metode' => $pembayaran->metode,
                    'is_midtrans' => $pembayaran->isMidtrans(),
                    'payment_type' => $pembayaran->payment_type,
                    'midtrans_transaction_id' => $pembayaran->midtrans_transaction_id,
                    'waktu_bayar' => ($pembayaran->paid_at ?? $pembayaran->waktu_bayar)?->toIso8601String(),
                    'paid_at' => $pembayaran->paid_at?->toIso8601String(),
                    'refunded_at' => $pembayaran->refunded_at?->toIso8601String(),
                    'refund_reason' => $pembayaran->refund_reason,
                    'refund_requested_at' => $pembayaran->refund_requested_at?->toIso8601String(),
                    'refund_rejected_reason' => $pembayaran->refund_rejected_reason,
                    'status' => $pembayaran->status,
                ] : null,
                'tiket' => $tiket ? [
                    'id_tiket' => (int) $tiket->id_tiket,
                    'nomor_tiket' => $tiket->nomor_tiket,
                    // S15: Never expose QR token for cancelled/unpaid/refunded bookings.
                    'kode_qr' => ($pemesanan->status === 'lunas'
                        && $tiket->status !== 'batal'
                        && (! $pembayaran || $pembayaran->isPaid()))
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

        $trimmed = strtoupper(trim($kode));
        $id = Pemesanan::parseKodeBooking($trimmed);
        $pemesanan = $id ? Pemesanan::with('pengunjung')->find($id) : null;

        if (! $pemesanan) {
            $tiketByNomor = Tiket::query()
                ->with('pemesanan.pengunjung')
                ->where('nomor_tiket', $trimmed)
                ->first();
            $pemesanan = $tiketByNomor?->pemesanan;
        }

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

        $trimmed = strtoupper(trim($kode));
        $id = Pemesanan::parseKodeBooking($trimmed);
        $pemesanan = $id
            ? Pemesanan::with(['pengunjung', 'jadwal.paketWisata', 'tiket'])->find($id)
            : null;

        if (! $pemesanan) {
            $tiketByNomor = Tiket::query()
                ->with(['pemesanan.pengunjung', 'pemesanan.jadwal.paketWisata', 'pemesanan.tiket'])
                ->where('nomor_tiket', $trimmed)
                ->first();
            $pemesanan = $tiketByNomor?->pemesanan;
        }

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
                'kode' => $kodeResmi,
                'needsVerification' => true,
                'verificationFailed' => false,
                'dataTiket' => null,
            ]);
        }

        $tiket = $pemesanan->tiket->first();
        if ($pemesanan->status !== 'lunas' || ! $tiket) {
            return Inertia::render('Tiket/Show', [
                'isLive' => true,
                'kode' => $kodeResmi,
                'needsVerification' => false,
                'belumLunas' => true,
                'dataTiket' => null,
            ]);
        }

        $jadwal = $pemesanan->jadwal;
        $paket = $jadwal?->paketWisata;

        return Inertia::render('Tiket/Show', [
            'isLive' => true,
            'kode' => $kodeResmi,
            'needsVerification' => false,
            'belumLunas' => false,
            'dataTiket' => [
                'tiket' => [
                    'id_tiket' => (int) $tiket->id_tiket,
                    'nomor_tiket' => $tiket->nomor_tiket,
                    'kode_qr' => $tiket->kode_qr,
                    'status' => $tiket->status,
                ],
                'kode' => $kodeResmi,
                'pemesan' => $pemesanan->pengunjung?->nama ?? '[ISI]',
                'jumlah' => (int) $pemesanan->jumlah_pengunjung,
                'total_biaya' => (float) $pemesanan->total_biaya,
                'paket' => $paket?->nama_paket ?? '[ISI]',
                'tanggal' => $jadwal ? substr((string) $jadwal->tanggal, 0, 10) : '',
                'jam_mulai' => $jadwal ? $jadwal->formattedJamMulai() : '',
                'jam_selesai' => $jadwal ? $jadwal->formattedJamSelesai() : '',
            ],
        ]);
    }
}
