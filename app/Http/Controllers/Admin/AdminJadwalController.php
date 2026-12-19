<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreJadwalRequest;
use App\Http\Requests\Admin\UpdateJadwalRequest;
use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Support\AdminAuditLogger;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AdminJadwalController extends Controller
{
    public function index(Request $request): Response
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

        // P1-14 (A7-04) + SEC-13: Load the entire valid requested month (01..12), safe fallback to WITA current month.
        $requestedBulan = trim((string) $request->query('bulan', ''));
        $bulanAktif = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $requestedBulan) === 1
            ? $requestedBulan
            : now()->timezone('Asia/Makassar')->format('Y-m');

        $monthStart = Carbon::createFromFormat('Y-m-d', "{$bulanAktif}-01", 'Asia/Makassar')->startOfMonth()->toDateString();
        $monthEnd = Carbon::createFromFormat('Y-m-d', "{$bulanAktif}-01", 'Asia/Makassar')->endOfMonth()->toDateString();

        $jadwalList = Jadwal::query()
            ->with('paketWisataWithTrashed:id_paket,nama_paket')
            ->whereBetween('tanggal', [$monthStart, $monthEnd])
            ->orderBy('tanggal')
            ->orderBy('jam_mulai')
            ->get()
            ->map(function (Jadwal $jadwal): array {
                $kuota = (int) $jadwal->kuota;
                $sisa = (int) $jadwal->sisa_kuota;

                return [
                    'id_jadwal' => (int) $jadwal->id_jadwal,
                    'id_paket' => (int) $jadwal->id_paket,
                    'nama_paket' => $jadwal->paketWisataWithTrashed?->nama_paket ?? '',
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
            'bulanAktif' => $bulanAktif,
            'pagination' => [
                'current_page' => 1,
                'last_page' => 1,
                'per_page' => max(1, $jadwalList->count()),
                'total' => $jadwalList->count(),
                'prev_page_url' => null,
                'next_page_url' => null,
            ],
        ]);
    }

    public function store(StoreJadwalRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $createdJadwal = null;
        DB::transaction(function () use ($validated, &$createdJadwal): void {
            $this->assertNoOverlap(
                (int) $validated['id_paket'],
                $validated['tanggal'],
                $validated['jam_mulai'],
                $validated['jam_selesai']
            );

            $trashedDuplicate = Jadwal::onlyTrashed()
                ->where('id_paket', (int) $validated['id_paket'])
                ->where('tanggal', $validated['tanggal'])
                ->where('jam_mulai', $validated['jam_mulai'].':00')
                ->first();

            if ($trashedDuplicate) {
                throw ValidationException::withMessages([
                    'jam_mulai' => 'Sesi yang sama masih berada di Tempat Sampah. Pulihkan dari Tempat Sampah terlebih dahulu.',
                ]);
            }

            $createdJadwal = Jadwal::create([
                'id_paket' => (int) $validated['id_paket'],
                'tanggal' => $validated['tanggal'],
                'jam_mulai' => $validated['jam_mulai'].':00',
                'jam_selesai' => $validated['jam_selesai'].':00',
                'kuota' => (int) $validated['kuota'],
                'sisa_kuota' => (int) $validated['kuota'],
            ]);
        });

        AdminAuditLogger::log($request, 'jadwal_store', 'jadwal', $createdJadwal?->id_jadwal, [
            'id_paket' => (int) $validated['id_paket'],
            'tanggal' => $validated['tanggal'],
            'jam_mulai' => $validated['jam_mulai'],
            'kuota' => (int) $validated['kuota'],
        ]);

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

        AdminAuditLogger::log($request, 'jadwal_update', 'jadwal', $jadwal->id_jadwal, [
            'id_paket' => (int) $validated['id_paket'],
            'tanggal' => $validated['tanggal'],
            'jam_mulai' => $validated['jam_mulai'],
            'kuota' => (int) $validated['kuota'],
        ]);

        return redirect()
            ->route('admin.jadwal')
            ->with('success', 'Sesi jadwal kunjungan berhasil diperbarui.');
    }

    public function destroy(Request $request, Jadwal $jadwal): RedirectResponse
    {
        $jadwalInfo = [];
        DB::transaction(function () use ($jadwal, &$jadwalInfo): void {
            $locked = Jadwal::query()
                ->where('id_jadwal', $jadwal->id_jadwal)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->pemesanan()->exists()) {
                throw ValidationException::withMessages([
                    'jadwal' => 'Jadwal yang sudah memiliki pemesanan tidak dapat dihapus.',
                ]);
            }

            $jadwalInfo = [
                'id_paket' => (int) $locked->id_paket,
                'tanggal' => substr((string) $locked->tanggal, 0, 10),
                'jam_mulai' => $locked->formattedJamMulai(),
            ];
            $locked->delete();
        });

        AdminAuditLogger::log($request, 'jadwal_soft_delete', 'jadwal', $jadwal->id_jadwal, $jadwalInfo);

        return redirect()
            ->route('admin.jadwal')
            ->with('success', 'Sesi jadwal dipindahkan ke Tempat Sampah.');
    }

    public function bulkStore(Request $request): RedirectResponse
    {
        $todayWita = now()->timezone('Asia/Makassar')->toDateString();

        $validated = $request->validate([
            'tanggal_mulai' => ['required', 'date', "after_or_equal:{$todayWita}"],
            'tanggal_selesai' => ['required', 'date', 'after_or_equal:tanggal_mulai'],
            'paket_ids' => ['required', 'array', 'min:1'],
            'paket_ids.*' => [
                'integer',
                Rule::exists('paket_wisata', 'id_paket')
                    ->whereNull('deleted_at')
                    ->where('status_aktif', true),
            ],
            'sesi' => ['required', 'array', 'min:1'],
            'sesi.*' => ['string', 'in:pagi,siang,sore'],
            'hari' => ['nullable', 'array'],
            'hari.*' => ['integer', 'between:0,6'],
            'kuota' => ['required', 'integer', 'min:1', 'max:500'],
        ], [
            'tanggal_mulai.required' => 'Tanggal mulai wajib diisi.',
            'tanggal_mulai.after_or_equal' => 'Tanggal mulai tidak boleh di masa lalu (WITA).',
            'tanggal_selesai.required' => 'Tanggal selesai wajib diisi.',
            'tanggal_selesai.after_or_equal' => 'Tanggal selesai harus sama atau setelah tanggal mulai.',
            'paket_ids.required' => 'Pilih minimal satu paket wisata.',
            'paket_ids.*.exists' => 'Paket wisata yang dipilih tidak ditemukan, nonaktif, atau berada di Tempat Sampah.',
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

        $candidates = [];
        for ($cursor = $start->copy(); $cursor->lte($end); $cursor->addDay()) {
            if ($allowedDays !== [] && ! in_array($cursor->dayOfWeek, $allowedDays, true)) {
                continue;
            }

            $tanggal = $cursor->toDateString();

            foreach ($paketIds as $paketId) {
                foreach ($sesiKeys as $sesiKey) {
                    [$jamMulai, $jamSelesai] = $presets[$sesiKey];
                    $candidates[] = [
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

        $totalCandidates = count($candidates);
        $created = 0;
        $skippedActive = 0;
        $skippedOverlap = 0;
        $skippedTrashed = 0;

        if ($totalCandidates > 0) {
            $candidateDates = array_values(array_unique(array_column($candidates, 'tanggal')));

            DB::transaction(function () use (
                $candidates,
                $paketIds,
                $candidateDates,
                &$created,
                &$skippedActive,
                &$skippedOverlap,
                &$skippedTrashed
            ): void {
                $trashedKeys = Jadwal::onlyTrashed()
                    ->whereIn('id_paket', $paketIds)
                    ->whereIn('tanggal', $candidateDates)
                    ->get(['id_paket', 'tanggal', 'jam_mulai'])
                    ->mapWithKeys(fn (Jadwal $j): array => [
                        sprintf('%d|%s|%s', (int) $j->id_paket, substr((string) $j->tanggal, 0, 10), (string) $j->jam_mulai) => true,
                    ]);

                $existingIntervals = [];
                $activeRows = Jadwal::query()
                    ->whereIn('id_paket', $paketIds)
                    ->whereIn('tanggal', $candidateDates)
                    ->lockForUpdate()
                    ->get(['id_paket', 'tanggal', 'jam_mulai', 'jam_selesai']);

                foreach ($activeRows as $row) {
                    $groupKey = sprintf('%d|%s', (int) $row->id_paket, substr((string) $row->tanggal, 0, 10));
                    $existingIntervals[$groupKey][] = [
                        substr((string) $row->jam_mulai, 0, 5),
                        substr((string) $row->jam_selesai, 0, 5),
                    ];
                }

                $rowsToInsert = [];
                foreach ($candidates as $cand) {
                    $exactKey = sprintf('%d|%s|%s', (int) $cand['id_paket'], $cand['tanggal'], $cand['jam_mulai']);
                    $groupKey = sprintf('%d|%s', (int) $cand['id_paket'], $cand['tanggal']);
                    $cMulai = substr($cand['jam_mulai'], 0, 5);
                    $cSelesai = substr($cand['jam_selesai'], 0, 5);

                    if (isset($trashedKeys[$exactKey])) {
                        $skippedTrashed++;

                        continue;
                    }

                    $hitExact = false;
                    $hitOverlap = false;
                    foreach ($existingIntervals[$groupKey] ?? [] as [$eMulai, $eSelesai]) {
                        if ($eMulai === $cMulai) {
                            $hitExact = true;

                            break;
                        }
                        if ($eMulai < $cSelesai && $eSelesai > $cMulai) {
                            $hitOverlap = true;
                        }
                    }

                    if ($hitExact) {
                        $skippedActive++;

                        continue;
                    }

                    if ($hitOverlap) {
                        $skippedOverlap++;

                        continue;
                    }

                    $rowsToInsert[] = $cand;
                    $existingIntervals[$groupKey][] = [$cMulai, $cSelesai];
                }

                foreach (array_chunk($rowsToInsert, 250) as $chunk) {
                    $created += Jadwal::query()->insertOrIgnore($chunk);
                }
            });
        }

        $skipped = max(0, $totalCandidates - $created);
        if ($skippedOverlap === 0 && $skippedTrashed === 0) {
            $message = "Generate jadwal massal selesai: {$created} sesi baru dibuat, {$skipped} sesi dilewati karena sudah ada.";
        } else {
            $parts = ["{$created} sesi baru dibuat"];
            if ($skippedActive > 0) {
                $parts[] = "{$skippedActive} sudah ada aktif";
            }
            if ($skippedOverlap > 0) {
                $parts[] = "{$skippedOverlap} bentrok jam (overlap)";
            }
            if ($skippedTrashed > 0) {
                $parts[] = "{$skippedTrashed} dilewati karena masih berada di Tempat Sampah (pulihkan dari menu Tempat Sampah bila ingin diaktifkan kembali)";
            }
            $message = 'Generate jadwal massal selesai: '.implode(', ', $parts).'.';
        }

        AdminAuditLogger::log($request, 'jadwal_bulk_store', 'jadwal', null, [
            'tanggal_mulai' => $start->toDateString(),
            'tanggal_selesai' => $end->toDateString(),
            'created' => $created,
            'skipped' => $skipped,
            'skipped_overlap' => $skippedOverlap,
            'skipped_trashed' => $skippedTrashed,
        ]);

        return redirect()
            ->route('admin.jadwal')
            ->with('success', $message);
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

        AdminAuditLogger::log($request, 'jadwal_close_date', 'jadwal', $tanggal, [
            'tanggal' => $tanggal,
            'deleted' => $deleted,
            'protected' => $protected,
        ]);

        if ($deleted === 0 && $protected === 0) {
            return redirect()
                ->route('admin.jadwal')
                ->with('success', "Tidak ada sesi jadwal pada tanggal {$tanggal}.");
        }

        if ($protected > 0) {
            return redirect()
                ->route('admin.jadwal')
                ->with('success', "Tanggal {$tanggal}: {$deleted} sesi kosong dipindahkan ke Tempat Sampah, {$protected} sesi dipertahankan karena sudah memiliki pemesanan.");
        }

        return redirect()
            ->route('admin.jadwal')
            ->with('success', "Tanggal {$tanggal} berhasil ditutup ({$deleted} sesi dipindahkan ke Tempat Sampah).");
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
