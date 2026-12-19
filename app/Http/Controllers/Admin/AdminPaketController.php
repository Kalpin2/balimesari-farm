<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StorePaketRequest;
use App\Http\Requests\Admin\UpdatePaketRequest;
use App\Models\PaketWisata;
use App\Support\AdminAuditLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AdminPaketController extends Controller
{
    public function index(): Response
    {
        $paketList = PaketWisata::query()
            ->orderBy('id_paket')
            ->get()
            ->map(fn (PaketWisata $paket): array => [
                'id_paket' => (int) $paket->id_paket,
                'slug' => $paket->slug,
                'nama_paket' => $paket->nama_paket,
                'deskripsi' => $paket->deskripsi ?? '',
                'harga' => (float) $paket->harga,
                'status_aktif' => (bool) $paket->status_aktif,
            ])
            ->values();

        return Inertia::render('Admin/Paket', [
            'paketList' => $paketList,
        ]);
    }

    public function store(StorePaketRequest $request): RedirectResponse
    {
        $paket = PaketWisata::create($request->validated());

        AdminAuditLogger::log($request, 'paket_store', 'paket_wisata', $paket->id_paket, [
            'nama_paket' => $paket->nama_paket,
            'harga' => (float) $paket->harga,
            'status_aktif' => (bool) $paket->status_aktif,
        ]);

        return redirect()
            ->route('admin.paket')
            ->with('success', "Paket {$paket->nama_paket} berhasil ditambahkan.");
    }

    public function update(UpdatePaketRequest $request, PaketWisata $paket): RedirectResponse
    {
        $oldHarga = (float) $paket->harga;
        $oldAktif = (bool) $paket->status_aktif;
        $paket->update($request->validated());

        AdminAuditLogger::log($request, 'paket_update', 'paket_wisata', $paket->id_paket, [
            'nama_paket' => $paket->nama_paket,
            'harga_lama' => $oldHarga,
            'harga_baru' => (float) $paket->harga,
            'status_aktif_lama' => $oldAktif,
            'status_aktif_baru' => (bool) $paket->status_aktif,
        ]);

        return redirect()
            ->route('admin.paket')
            ->with('success', "Paket {$paket->nama_paket} berhasil diperbarui.");
    }

    public function destroy(Request $request, PaketWisata $paket): RedirectResponse
    {
        $nama = '';
        $paketId = (int) $paket->id_paket;

        DB::transaction(function () use ($paketId, &$nama): void {
            $locked = PaketWisata::query()
                ->where('id_paket', $paketId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->jadwal()->exists()) {
                throw ValidationException::withMessages([
                    'paket' => 'Paket yang sudah memiliki jadwal sesi tidak dapat dihapus. Nonaktifkan statusnya saja.',
                ]);
            }

            $nama = $locked->nama_paket;
            $locked->delete();
        });

        AdminAuditLogger::log($request, 'paket_soft_delete', 'paket_wisata', $paketId, [
            'nama_paket' => $nama,
        ]);

        return redirect()
            ->route('admin.paket')
            ->with('success', "Paket {$nama} dipindahkan ke Tempat Sampah.");
    }
}
