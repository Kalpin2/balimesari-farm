<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Pengunjung;
use Inertia\Inertia;
use Inertia\Response;

class AdminPengunjungController extends Controller
{
    public function index(): Response
    {
        $pengunjungList = Pengunjung::query()
            ->withCount('pemesanan')
            ->orderByDesc('id_pengunjung')
            ->get()
            ->map(fn (Pengunjung $item): array => [
                'id_pengunjung' => (int) $item->id_pengunjung,
                'nama' => $item->nama,
                'no_hp' => $item->no_hp,
                'email' => $item->email,
                'instansi' => $item->instansi,
                'pemesanan_count' => (int) $item->pemesanan_count,
            ])
            ->values();

        return Inertia::render('Admin/Pengunjung', [
            'pengunjungList' => $pengunjungList,
        ]);
    }
}
