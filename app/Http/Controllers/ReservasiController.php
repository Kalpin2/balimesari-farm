<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreReservasiRequest;
use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Services\EmailNotificationService;
use App\Services\SeoService;
use Illuminate\Contracts\Cache\LockTimeoutException;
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

        $nowWita = now()->timezone('Asia/Makassar');

        return Inertia::render('Reservasi', [
            'paketList' => $paketList,
            'jadwalList' => $jadwalList,
            'prefill' => [
                'id_paket' => $selectedPaket['id_paket'] ?? null,
                'id_jadwal' => $selectedJadwal['id_jadwal'] ?? null,
                'jumlah' => $jumlah,
            ],
            'serverTimeWita' => [
                'today' => $nowWita->toDateString(),
                'time' => $nowWita->format('H:i:s'),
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
        $existingEntry = $this->resolveReusableIdempotencyEntry($idemCacheKey);

        if ($existingEntry !== null) {
            if (($existingEntry['session'] ?? null) === $sessionId && $sessionId !== '') {
                $this->rememberVerifiedBooking($request, $existingEntry['kode']);
            }

            return redirect()
                ->route('pembayaran.kode', ['kode' => $existingEntry['kode']])
                ->with('success', "Reservasi {$existingEntry['kode']} sudah tercatat.");
        }

        $createdPemesanan = null;
        $ownerSession = $sessionId;
        try {
            $kodeBooking = Cache::lock("reservasi:lock:{$hash}", 10)->block(5, function () use ($idemCacheKey, $validated, $ttl, $sessionId, &$createdPemesanan, &$ownerSession): string {
                $cachedEntry = $this->resolveReusableIdempotencyEntry($idemCacheKey);
                if ($cachedEntry !== null) {
                    $ownerSession = (string) ($cachedEntry['session'] ?? '');

                    return $cachedEntry['kode'];
                }

                $pemesanan = $this->createReservationTransaction($validated);
                $createdPemesanan = $pemesanan;
                $kode = $pemesanan->kode_booking;
                Cache::put($idemCacheKey, ['kode' => $kode, 'session' => $sessionId], $ttl);

                return $kode;
            });
        } catch (LockTimeoutException) {
            throw ValidationException::withMessages([
                'id_jadwal' => 'Permintaan Anda sedang diproses. Silakan tunggu beberapa detik lalu coba lagi.',
            ]);
        }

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

    /**
     * @return array{kode: string, session: string}|null
     */
    private function resolveReusableIdempotencyEntry(string $idemCacheKey): ?array
    {
        $entry = Cache::get($idemCacheKey);
        if (! is_array($entry) || ! is_string($entry['kode'] ?? null) || $entry['kode'] === '') {
            return null;
        }

        $existing = Pemesanan::withTrashed()
            ->with('pembayaran')
            ->where('kode_booking', $entry['kode'])
            ->first();

        if (
            ! $existing
            || $existing->trashed()
            || $existing->status === 'batal'
            || in_array($existing->pembayaran?->status, ['expired', 'cancelled', 'ditolak'], true)
        ) {
            Cache::forget($idemCacheKey);

            return null;
        }

        return [
            'kode' => $entry['kode'],
            'session' => (string) ($entry['session'] ?? ''),
        ];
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

            if (! $jadwal || $jadwal->isSudahLewat()) {
                throw ValidationException::withMessages([
                    'id_jadwal' => 'Jadwal kunjungan sudah lewat atau tidak tersedia.',
                ]);
            }

            // Exclude soft-deleted packages explicitly and lock package row during price verification.
            $paket = PaketWisata::query()
                ->where('id_paket', $jadwal->id_paket)
                ->lockForUpdate()
                ->first();

            if (! $paket || ! $paket->status_aktif) {
                throw ValidationException::withMessages([
                    'id_jadwal' => 'Paket wisata untuk jadwal ini sedang tidak aktif atau tidak tersedia.',
                ]);
            }

            $totalBiaya = round(((float) $paket->harga) * $jumlah, 2);

            if (array_key_exists('expected_total', $validated) && $validated['expected_total'] !== null) {
                $expectedTotal = round((float) $validated['expected_total'], 2);
                if (abs($expectedTotal - $totalBiaya) > 0.01) {
                    throw ValidationException::withMessages([
                        'harga' => 'Harga paket baru saja diperbarui menjadi Rp '.number_format($totalBiaya, 0, ',', '.').'. Silakan periksa kembali rincian total Anda sebelum melanjutkan.',
                    ]);
                }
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
            $instansi = ($validated['instansi'] ?? '') !== '' ? $validated['instansi'] : null;
            $pengunjung = Pengunjung::firstOrCreate(
                ['email' => $validated['email']],
                [
                    'nama' => $validated['nama'],
                    'no_hp' => $validated['no_hp'],
                    'instansi' => $instansi,
                ]
            );

            return Pemesanan::create([
                'id_pengunjung' => $pengunjung->id_pengunjung,
                'id_jadwal' => $jadwal->id_jadwal,
                'tanggal_pemesanan' => now()->timezone('Asia/Makassar'),
                'jumlah_pengunjung' => $jumlah,
                'total_biaya' => $totalBiaya,
                'nama_paket_snapshot' => (string) $paket->nama_paket,
                'harga_satuan_snapshot' => (float) $paket->harga,
                'tanggal_kunjungan_snapshot' => substr((string) $jadwal->tanggal, 0, 10),
                'jam_mulai_snapshot' => $jadwal->jam_mulai,
                'jam_selesai_snapshot' => $jadwal->jam_selesai,
                'nama_pengunjung_snapshot' => (string) $validated['nama'],
                'email_snapshot' => (string) $validated['email'],
                'no_hp_snapshot' => (string) $validated['no_hp'],
                'instansi_snapshot' => $instansi,
                'catatan' => ($validated['catatan'] ?? '') !== '' ? $validated['catatan'] : null,
                'status' => 'menunggu',
            ]);
        });
    }
}
