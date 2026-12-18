<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreReservasiRequest;
use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Services\EmailNotificationService;
use App\Services\SeoService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ReservasiController extends Controller
{
    public function __construct(
        private readonly SeoService $seo,
        private readonly EmailNotificationService $emailNotifications
    ) {}

    public function create(Request $request): Response
    {
        $paketList = PaketWisata::aktif()
            ->orderBy('id_paket')
            ->get()
            ->map(fn (PaketWisata $paket): array => [
                'id_paket' => (int) $paket->id_paket,
                'slug' => $paket->slug,
                'nama_paket' => $paket->nama_paket,
                'deskripsi' => $paket->deskripsi ?? '',
                'harga' => (float) $paket->harga,
            ])
            ->values();

        // P7: Bound upcoming calendar window to 90 days to prevent unbounded payload growth.
        $maxDate = now()->addDays(90)->toDateString();
        $jadwalList = Jadwal::mendatang()
            ->where('tanggal', '<=', $maxDate)
            ->whereHas('paketWisata', fn ($query) => $query->where('status_aktif', true))
            ->orderBy('tanggal')
            ->orderBy('jam_mulai')
            ->get()
            ->map(fn (Jadwal $jadwal): array => [
                'id_jadwal' => (int) $jadwal->id_jadwal,
                'id_paket' => (int) $jadwal->id_paket,
                'tanggal' => substr((string) $jadwal->tanggal, 0, 10),
                'jam_mulai' => $jadwal->formattedJamMulai(),
                'jam_selesai' => $jadwal->formattedJamSelesai(),
                'kuota' => (int) $jadwal->kuota,
                'sisa_kuota' => (int) $jadwal->sisa_kuota,
            ])
            ->values();

        $paketParam = strtolower(trim((string) $request->query('paket', '')));
        $selectedPaket = null;
        if ($paketParam !== '') {
            $selectedPaket = $paketList->first(
                fn (array $p): bool => $p['slug'] === $paketParam || (string) $p['id_paket'] === $paketParam
            );
        }

        $jadwalParam = (int) $request->query('jadwal', 0);
        $selectedJadwal = null;
        if ($jadwalParam > 0) {
            $selectedJadwal = $jadwalList->first(function (array $j) use ($jadwalParam, $selectedPaket): bool {
                if ($j['id_jadwal'] !== $jadwalParam || $j['sisa_kuota'] <= 0) {
                    return false;
                }

                return $selectedPaket ? $j['id_paket'] === $selectedPaket['id_paket'] : true;
            });

            if ($selectedJadwal && ! $selectedPaket) {
                $selectedPaket = $paketList->firstWhere('id_paket', $selectedJadwal['id_paket']);
            }
        }

        $jumlahParam = (int) $request->query('jumlah', 1);
        $jumlah = max(1, min(50, $jumlahParam));
        if ($selectedJadwal && $jumlah > $selectedJadwal['sisa_kuota']) {
            $jumlah = max(1, $selectedJadwal['sisa_kuota']);
        }

        return Inertia::render('Reservasi', [
            'paketList' => $paketList,
            'jadwalList' => $jadwalList,
            'prefill' => [
                'id_paket' => $selectedPaket['id_paket'] ?? null,
                'id_jadwal' => $selectedJadwal['id_jadwal'] ?? null,
                'jumlah' => $jumlah,
            ],
            'submissionToken' => (string) Str::uuid(),
            'seo' => $this->seo->forReservasi($request),
        ]);
    }

    public function store(StoreReservasiRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $idemKey = trim((string) ($validated['idempotency_key'] ?? ''));
        $effectiveKey = $idemKey !== ''
            ? sprintf('key:%s|%d|%s', $validated['email'], (int) $validated['id_jadwal'], $idemKey)
            : sprintf(
                'auto:%s|%d|%d|%s',
                $validated['email'],
                (int) $validated['id_jadwal'],
                (int) $validated['jumlah_pengunjung'],
                (string) $request->ip()
            );
        $ttl = $idemKey !== '' ? now()->addMinutes(15) : now()->addSeconds(15);

        $hash = hash('sha256', $effectiveKey);
        $idemCacheKey = "reservasi:idem:{$hash}";
        $sessionId = (string) $request->session()->getId();
        $existingEntry = Cache::get($idemCacheKey);

        if (is_array($existingEntry) && is_string($existingEntry['kode'] ?? null) && $existingEntry['kode'] !== '') {
            if (($existingEntry['session'] ?? null) === $sessionId && $sessionId !== '') {
                $this->rememberVerifiedBooking($request, $existingEntry['kode']);
            }

            return redirect()
                ->route('pembayaran.kode', ['kode' => $existingEntry['kode']])
                ->with('success', "Reservasi {$existingEntry['kode']} sudah tercatat.");
        }

        $createdPemesanan = null;
        $ownerSession = $sessionId;
        $kodeBooking = Cache::lock("reservasi:lock:{$hash}", 10)->block(5, function () use ($idemCacheKey, $validated, $ttl, $sessionId, &$createdPemesanan, &$ownerSession): string {
            $cachedEntry = Cache::get($idemCacheKey);
            if (is_array($cachedEntry) && is_string($cachedEntry['kode'] ?? null) && $cachedEntry['kode'] !== '') {
                $ownerSession = (string) ($cachedEntry['session'] ?? '');

                return $cachedEntry['kode'];
            }

            $pemesanan = $this->createReservationTransaction($validated);
            $createdPemesanan = $pemesanan;
            $kode = $pemesanan->kode_booking;
            Cache::put($idemCacheKey, ['kode' => $kode, 'session' => $sessionId], $ttl);

            return $kode;
        });

        if ($createdPemesanan instanceof Pemesanan) {
            $this->emailNotifications->sendReservasiDibuat($createdPemesanan);
        }

        if ($createdPemesanan instanceof Pemesanan || ($ownerSession === $sessionId && $sessionId !== '')) {
            $this->rememberVerifiedBooking($request, $kodeBooking);
        }

        return redirect()
            ->route('pembayaran.kode', ['kode' => $kodeBooking])
            ->with('success', "Reservasi {$kodeBooking} berhasil dibuat. Silakan lanjutkan pembayaran.");
    }

    private function rememberVerifiedBooking(Request $request, string $kodeBooking): void
    {
        $verified = (array) $request->session()->get('verified_bookings', []);
        if (! in_array($kodeBooking, $verified, true)) {
            $verified[] = $kodeBooking;
            $request->session()->put('verified_bookings', $verified);
        }
    }

    private function createReservationTransaction(array $validated): Pemesanan
    {
        $idJadwal = (int) $validated['id_jadwal'];
        $jumlah = (int) $validated['jumlah_pengunjung'];

        return DB::transaction(function () use ($validated, $idJadwal, $jumlah): Pemesanan {
            $jadwal = Jadwal::query()
                ->where('id_jadwal', $idJadwal)
                ->lockForUpdate()
                ->first();

            if (! $jadwal || substr((string) $jadwal->tanggal, 0, 10) < now()->toDateString()) {
                throw ValidationException::withMessages([
                    'id_jadwal' => 'Jadwal kunjungan sudah lewat atau tidak tersedia.',
                ]);
            }

            $paket = $jadwal->paketWisata;
            if (! $paket || ! $paket->status_aktif) {
                throw ValidationException::withMessages([
                    'id_jadwal' => 'Paket wisata untuk jadwal ini sedang tidak aktif.',
                ]);
            }

            if ((int) $jadwal->sisa_kuota < $jumlah) {
                throw ValidationException::withMessages([
                    'jumlah_pengunjung' => "Sisa kuota sesi hanya {$jadwal->sisa_kuota} orang.",
                ]);
            }

            $updated = Jadwal::query()
                ->where('id_jadwal', $jadwal->id_jadwal)
                ->where('sisa_kuota', '>=', $jumlah)
                ->decrement('sisa_kuota', $jumlah);

            if ($updated === 0) {
                throw ValidationException::withMessages([
                    'jumlah_pengunjung' => 'Sisa kuota sesi ini tidak mencukupi.',
                ]);
            }

            // S10: Never overwrite existing visitor profile from an unauthenticated reservation.
            $pengunjung = Pengunjung::firstOrCreate(
                ['email' => $validated['email']],
                [
                    'nama' => $validated['nama'],
                    'no_hp' => $validated['no_hp'],
                    'instansi' => ($validated['instansi'] ?? '') !== '' ? $validated['instansi'] : null,
                ]
            );

            $totalBiaya = round(((float) $paket->harga) * $jumlah, 2);

            return Pemesanan::create([
                'id_pengunjung' => $pengunjung->id_pengunjung,
                'id_jadwal' => $jadwal->id_jadwal,
                'tanggal_pemesanan' => now(),
                'jumlah_pengunjung' => $jumlah,
                'total_biaya' => $totalBiaya,
                'catatan' => ($validated['catatan'] ?? '') !== '' ? $validated['catatan'] : null,
                'status' => 'menunggu',
            ]);
        });
    }
}
