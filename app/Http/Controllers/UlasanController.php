<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreUlasanRequest;
use App\Models\LogNotifikasi;
use App\Models\Pemesanan;
use App\Models\Tiket;
use App\Services\SeoService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class UlasanController extends Controller
{
    public function create(Request $request): Response
    {
        $sessionLookup = (array) $request->session()->get('ulasan_lookup', []);
        $kodeQuery = strtoupper(trim((string) ($request->query('kode') ?: ($sessionLookup['kode'] ?? ''))));
        $emailQuery = strtolower(trim((string) ($request->query('email') ?: ($sessionLookup['email'] ?? ''))));

        $tiketVerif = null;
        $sudahDiulas = false;
        $lookupError = null;

        if ($kodeQuery !== '' && $emailQuery !== '') {
            $pemesanan = $this->findPemesananByKodeOrTiket($kodeQuery);
            if ($pemesanan && strtolower((string) $pemesanan->pengunjung?->email) === $emailQuery) {
                $tiket = $pemesanan->tiket->first();
                if ($tiket) {
                    $jadwal = $pemesanan->jadwal;
                    $paket = $jadwal?->paketWisata;
                    $sudahDiulas = LogNotifikasi::query()
                        ->where('id_pemesanan', $pemesanan->id_pemesanan)
                        ->where('jenis', 'ulasan_pengunjung')
                        ->exists();

                    $tiketVerif = [
                        'nomor_tiket' => $tiket->nomor_tiket,
                        'kode_booking' => $pemesanan->kode_booking,
                        'pemesan' => $pemesanan->pengunjung?->nama ?? '',
                        'paket' => $paket?->nama_paket ?? '',
                        'tanggal' => $jadwal ? substr((string) $jadwal->tanggal, 0, 10) : '',
                        'status' => $tiket->status,
                    ];
                } else {
                    $lookupError = 'Nomor tiket atau email pemesan tidak ditemukan.';
                }
            } else {
                $lookupError = 'Nomor tiket atau email pemesan tidak ditemukan.';
            }
        }

        return Inertia::render('Ulasan/Create', [
            'isLive' => true,
            'initialKode' => $kodeQuery,
            'initialEmail' => $emailQuery,
            'tiketVerif' => $tiketVerif,
            'sudahDiulas' => $sudahDiulas,
            'lookupError' => $lookupError,
        ]);
    }

    public function verifyLookup(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'kode' => ['required', 'string', 'max:40'],
            'email' => ['required', 'email:rfc', 'max:150'],
        ], [
            'kode.required' => 'Nomor tiket atau kode booking wajib diisi.',
            'email.required' => 'Email pemesan wajib diisi.',
            'email.email' => 'Format email tidak valid.',
        ]);

        $request->session()->put('ulasan_lookup', [
            'kode' => strtoupper(trim($validated['kode'])),
            'email' => strtolower(trim($validated['email'])),
        ]);

        return redirect()->route('ulasan.create');
    }

    public function store(StoreUlasanRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        DB::transaction(function () use ($validated): void {
            $pemesanan = $this->findPemesananByKodeOrTiket($validated['kode'], true);

            if (! $pemesanan || strtolower((string) $pemesanan->pengunjung?->email) !== $validated['email']) {
                throw ValidationException::withMessages([
                    'kode' => 'Nomor tiket atau email pemesan tidak ditemukan.',
                ]);
            }

            $tiket = $pemesanan->tiket->first();
            if ($pemesanan->status !== 'lunas' || ! $tiket || $tiket->status !== 'digunakan') {
                throw ValidationException::withMessages([
                    'kode' => 'Ulasan hanya dapat dikirim setelah kunjungan selesai dan tiket berstatus digunakan.',
                ]);
            }

            $sudahAda = LogNotifikasi::query()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->where('jenis', 'ulasan_pengunjung')
                ->lockForUpdate()
                ->exists();

            if ($sudahAda) {
                throw ValidationException::withMessages([
                    'komentar' => 'Ulasan untuk kunjungan ini sudah pernah dikirim.',
                ]);
            }

            $jadwal = $pemesanan->jadwal;
            $paket = $jadwal?->paketWisata;

            $payload = [
                'nomor_tiket' => $tiket->nomor_tiket,
                'nama' => $pemesanan->pengunjung?->nama ?? 'Pengunjung',
                'paket' => $paket?->nama_paket ?? 'Bali Mesari Farm',
                'rating' => (int) $validated['rating'],
                'komentar' => $validated['komentar'],
            ];

            LogNotifikasi::create([
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'id_admin' => null,
                'jenis' => 'ulasan_pengunjung',
                'isi_pesan' => json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
                'waktu_kirim' => now(),
            ]);
        });

        SeoService::clearReviewStatsCache();

        $request->session()->forget('ulasan_lookup');

        return redirect()
            ->route('ulasan.create')
            ->with('success', 'Terima kasih! Ulasan kunjungan Anda telah tersimpan.');
    }

    private function findPemesananByKodeOrTiket(string $kode, bool $lock = false): ?Pemesanan
    {
        $idPemesanan = Pemesanan::parseKodeBooking($kode);
        if (! $idPemesanan) {
            $tiketRow = Tiket::query()->where('nomor_tiket', $kode)->first();
            $idPemesanan = $tiketRow?->id_pemesanan;
        }

        if (! $idPemesanan) {
            return null;
        }

        $query = Pemesanan::query()
            ->with(['pengunjung', 'jadwal.paketWisata', 'tiket'])
            ->where('id_pemesanan', $idPemesanan);

        if ($lock) {
            $query->lockForUpdate();
        }

        return $query->first();
    }
}
