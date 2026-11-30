<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StorePaketRequest;
use App\Http\Requests\Admin\UpdatePaketRequest;
use App\Models\PaketWisata;
use Illuminate\Http\RedirectResponse;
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

        return redirect()
            ->route('admin.paket')
            ->with('success', "Paket {$paket->nama_paket} berhasil ditambahkan.");
    }

    public function update(UpdatePaketRequest $request, PaketWisata $paket): RedirectResponse
    {
        $paket->update($request->validated());

        return redirect()
            ->route('admin.paket')
            ->with('success', "Paket {$paket->nama_paket} berhasil diperbarui.");
    }

    public function destroy(PaketWisata $paket): RedirectResponse
    {
        if ($paket->jadwal()->exists()) {
            throw ValidationException::withMessages([
                'paket' => 'Paket yang sudah memiliki jadwal sesi tidak dapat dihapus. Nonaktifkan statusnya saja.',
            ]);
        }

        $nama = $paket->nama_paket;
        $paket->delete();

        return redirect()
            ->route('admin.paket')
            ->with('success', "Paket {$nama} berhasil dihapus.");
    }
}
