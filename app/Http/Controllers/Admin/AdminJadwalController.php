<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreJadwalRequest;
use App\Http\Requests\Admin\UpdateJadwalRequest;
use App\Models\Jadwal;
use App\Models\PaketWisata;
use Illuminate\Http\RedirectResponse;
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

        $jadwalList = Jadwal::query()
            ->with('paketWisata:id_paket,nama_paket')
            ->orderByDesc('tanggal')
            ->orderBy('jam_mulai')
            ->get()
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
                'jam_mulai' => $validated['jam_mulai'] . ':00',
                'jam_selesai' => $validated['jam_selesai'] . ':00',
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
                'jam_mulai' => $validated['jam_mulai'] . ':00',
                'jam_selesai' => $validated['jam_selesai'] . ':00',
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

    private function assertNoOverlap(
        int $idPaket,
        string $tanggal,
        string $jamMulai,
        string $jamSelesai,
        ?int $ignoreId = null
    ): void {
        $existing = Jadwal::query()
            ->where('id_paket', $idPaket)
            ->whereDate('tanggal', $tanggal)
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
