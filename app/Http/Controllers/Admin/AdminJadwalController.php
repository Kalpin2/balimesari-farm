<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreJadwalRequest;
use App\Http\Requests\Admin\UpdateJadwalRequest;
use App\Models\Jadwal;
use App\Models\PaketWisata;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AdminJadwalController extends Controller
{
    public function index(): Response
    {
        $paketList = PaketWisata::query()
            ->orderBy('id_paket')
            ->get()
            ->map(fn (PaketWisata $paket): array => [
                'id_paket' => (int) $paket->id_paket,
                'nama_paket' => $paket->nama_paket,
                'status_aktif' => (bool) $paket->status_aktif,
            ])
            ->values();

        $paginator = Jadwal::query()
            ->with('paketWisata:id_paket,nama_paket')
            ->orderByDesc('tanggal')
            ->orderBy('jam_mulai')
            ->paginate(60)
            ->withQueryString();

        $jadwalList = $paginator->getCollection()
            ->map(function (Jadwal $jadwal): array {
                $kuota = (int) $jadwal->kuota;
                $sisa = (int) $jadwal->sisa_kuota;

                return [
                    'id_jadwal' => (int) $jadwal->id_jadwal,
                    'id_paket' => (int) $jadwal->id_paket,
                    'nama_paket' => $jadwal->paketWisata?->nama_paket ?? '',
                    'tanggal' => substr((string) $jadwal->tanggal, 0, 10),
                    'jam_mulai' => $jadwal->formattedJamMulai(),
                    'jam_selesai' => $jadwal->formattedJamSelesai(),
                    'kuota' => $kuota,
                    'sisa_kuota' => $sisa,
                    'terisi' => max(0, $kuota - $sisa),
                ];
            })
            ->values();

        return Inertia::render('Admin/Jadwal', [
            'paketList' => $paketList,
            'jadwalList' => $jadwalList,
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'prev_page_url' => $paginator->previousPageUrl(),
                'next_page_url' => $paginator->nextPageUrl(),
            ],
        ]);
    }

    public function store(StoreJadwalRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        DB::transaction(function () use ($validated): void {
            $this->assertNoOverlap(
                (int) $validated['id_paket'],
                $validated['tanggal'],
                $validated['jam_mulai'],
                $validated['jam_selesai']
            );

            Jadwal::create([
                'id_paket' => (int) $validated['id_paket'],
                'tanggal' => $validated['tanggal'],
                'jam_mulai' => $validated['jam_mulai'].':00',
                'jam_selesai' => $validated['jam_selesai'].':00',
                'kuota' => (int) $validated['kuota'],
                'sisa_kuota' => (int) $validated['kuota'],
            ]);
        });

        return redirect()
            ->route('admin.jadwal')
            ->with('success', 'Sesi jadwal kunjungan berhasil ditambahkan.');
    }

    public function update(UpdateJadwalRequest $request, Jadwal $jadwal): RedirectResponse
    {
        $validated = $request->validated();

        DB::transaction(function () use ($validated, $jadwal): void {
            $locked = Jadwal::query()
                ->where('id_jadwal', $jadwal->id_jadwal)
                ->lockForUpdate()
                ->firstOrFail();

            $terpakai = max(0, (int) $locked->kuota - (int) $locked->sisa_kuota);
            $kuotaBaru = (int) $validated['kuota'];

            if ($kuotaBaru < $terpakai) {
                throw ValidationException::withMessages([
                    'kuota' => "Kuota baru ({$kuotaBaru}) tidak boleh lebih kecil dari peserta terdaftar ({$terpakai}).",
                ]);
            }

            if ($terpakai > 0 && ((int) $validated['id_paket'] !== (int) $locked->id_paket || $validated['tanggal'] !== substr((string) $locked->tanggal, 0, 10))) {
                throw ValidationException::withMessages([
                    'tanggal' => 'Jadwal yang sudah memiliki pemesanan tidak boleh dipindah paket atau tanggalnya.',
                ]);
            }

            $this->assertNoOverlap(
                (int) $validated['id_paket'],
                $validated['tanggal'],
                $validated['jam_mulai'],
                $validated['jam_selesai'],
                (int) $locked->id_jadwal
            );

            $locked->update([
                'id_paket' => (int) $validated['id_paket'],
                'tanggal' => $validated['tanggal'],
                'jam_mulai' => $validated['jam_mulai'].':00',
                'jam_selesai' => $validated['jam_selesai'].':00',
                'kuota' => $kuotaBaru,
                'sisa_kuota' => $kuotaBaru - $terpakai,
            ]);
        });

        return redirect()
            ->route('admin.jadwal')
            ->with('success', 'Sesi jadwal kunjungan berhasil diperbarui.');
    }

    public function destroy(Jadwal $jadwal): RedirectResponse
    {
        DB::transaction(function () use ($jadwal): void {
            $locked = Jadwal::query()
                ->where('id_jadwal', $jadwal->id_jadwal)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->pemesanan()->exists()) {
                throw ValidationException::withMessages([
                    'jadwal' => 'Jadwal yang sudah memiliki pemesanan tidak dapat dihapus.',
                ]);
            }

            $locked->delete();
        });

        return redirect()
            ->route('admin.jadwal')
            ->with('success', 'Sesi jadwal berhasil dihapus.');
    }

    public function bulkStore(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'tanggal_mulai' => ['required', 'date'],
            'tanggal_selesai' => ['required', 'date', 'after_or_equal:tanggal_mulai'],
            'paket_ids' => ['required', 'array', 'min:1'],
            'paket_ids.*' => ['integer', 'exists:paket_wisata,id_paket'],
            'sesi' => ['required', 'array', 'min:1'],
            'sesi.*' => ['string', 'in:pagi,siang,sore'],
            'hari' => ['nullable', 'array'],
            'hari.*' => ['integer', 'between:0,6'],
            'kuota' => ['required', 'integer', 'min:1', 'max:500'],
        ], [
            'tanggal_mulai.required' => 'Tanggal mulai wajib diisi.',
            'tanggal_selesai.required' => 'Tanggal selesai wajib diisi.',
            'tanggal_selesai.after_or_equal' => 'Tanggal selesai harus sama atau setelah tanggal mulai.',
            'paket_ids.required' => 'Pilih minimal satu paket wisata.',
            'sesi.required' => 'Pilih minimal satu sesi (Pagi/Siang/Sore).',
            'kuota.required' => 'Kuota per sesi wajib diisi.',
        ]);

        $start = Carbon::parse($validated['tanggal_mulai'])->startOfDay();
        $end = Carbon::parse($validated['tanggal_selesai'])->startOfDay();

        if ($start->diffInDays($end) > 90) {
            throw ValidationException::withMessages([
                'tanggal_selesai' => 'Rentang generate massal maksimal 90 hari sekaligus.',
            ]);
        }

        $presets = [
            'pagi' => ['08:00:00', '10:00:00'],
            'siang' => ['13:00:00', '15:00:00'],
            'sore' => ['16:00:00', '18:00:00'],
        ];

        $allowedDays = array_map('intval', (array) ($validated['hari'] ?? []));
        $paketIds = array_values(array_unique(array_map('intval', $validated['paket_ids'])));
        $sesiKeys = array_values(array_unique($validated['sesi']));
        $kuota = (int) $validated['kuota'];

        $rowsToInsert = [];
        for ($cursor = $start->copy(); $cursor->lte($end); $cursor->addDay()) {
            if ($allowedDays !== [] && ! in_array($cursor->dayOfWeek, $allowedDays, true)) {
                continue;
            }

            $tanggal = $cursor->toDateString();

            foreach ($paketIds as $paketId) {
                foreach ($sesiKeys as $sesiKey) {
                    [$jamMulai, $jamSelesai] = $presets[$sesiKey];
                    $rowsToInsert[] = [
                        'id_paket' => $paketId,
                        'tanggal' => $tanggal,
                        'jam_mulai' => $jamMulai,
                        'jam_selesai' => $jamSelesai,
                        'kuota' => $kuota,
                        'sisa_kuota' => $kuota,
                    ];
                }
            }
        }

        $totalCandidates = count($rowsToInsert);
        $created = 0;

        if ($totalCandidates > 0) {
            // P3: Batch insertOrIgnore (backed by uq_jadwal_paket_tanggal_jam) instead of N*2 firstOrCreate queries.
            DB::transaction(function () use ($rowsToInsert, &$created): void {
                foreach (array_chunk($rowsToInsert, 250) as $chunk) {
                    $created += Jadwal::query()->insertOrIgnore($chunk);
                }
            });
        }

        $skipped = max(0, $totalCandidates - $created);

        return redirect()
            ->route('admin.jadwal')
            ->with('success', "Generate jadwal massal selesai: {$created} sesi baru dibuat, {$skipped} sesi dilewati karena sudah ada.");
    }

    public function closeDate(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'tanggal' => ['required', 'date'],
        ], [
            'tanggal.required' => 'Tanggal yang akan ditutup wajib dipilih.',
        ]);

        $tanggal = Carbon::parse($validated['tanggal'])->toDateString();
        $deleted = 0;
        $protected = 0;

        DB::transaction(function () use ($tanggal, &$deleted, &$protected): void {
            // P5 + P10: Exact date match + withCount to eliminate N+1 exists()/delete() queries.
            $rows = Jadwal::query()
                ->where('tanggal', $tanggal)
                ->withCount('pemesanan')
                ->lockForUpdate()
                ->get();

            $deletableIds = [];
            foreach ($rows as $row) {
                if ((int) $row->pemesanan_count > 0) {
                    $protected++;
                } else {
                    $deletableIds[] = (int) $row->id_jadwal;
                }
            }

            if ($deletableIds !== []) {
                $deleted = Jadwal::query()->whereIn('id_jadwal', $deletableIds)->delete();
            }
        });

        if ($deleted === 0 && $protected === 0) {
            return redirect()
                ->route('admin.jadwal')
                ->with('success', "Tidak ada sesi jadwal pada tanggal {$tanggal}.");
        }

        if ($protected > 0) {
            return redirect()
                ->route('admin.jadwal')
                ->with('success', "Tanggal {$tanggal}: {$deleted} sesi kosong dihapus, {$protected} sesi dipertahankan karena sudah memiliki pemesanan.");
        }

        return redirect()
            ->route('admin.jadwal')
            ->with('success', "Tanggal {$tanggal} berhasil ditutup ({$deleted} sesi dihapus).");
    }

    private function assertNoOverlap(
        int $idPaket,
        string $tanggal,
        string $jamMulai,
        string $jamSelesai,
        ?int $ignoreId = null
    ): void {
        $existing = Jadwal::query()
            ->where('id_paket', $idPaket)
            ->where('tanggal', $tanggal)
            ->when($ignoreId !== null, fn ($q) => $q->where('id_jadwal', '!=', $ignoreId))
            ->lockForUpdate()
            ->get();

        foreach ($existing as $row) {
            $rowMulai = $row->formattedJamMulai();
            $rowSelesai = $row->formattedJamSelesai();

            if ($rowMulai < $jamSelesai && $rowSelesai > $jamMulai) {
                throw ValidationException::withMessages([
                    'jam_mulai' => "Waktu sesi bentrok dengan jadwal lain ({$rowMulai}–{$rowSelesai}).",
                ]);
            }
        }
    }
}
