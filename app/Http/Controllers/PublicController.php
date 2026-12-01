<?php

namespace App\Http\Controllers;

use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\PaketWisata;
use Inertia\Inertia;
use Inertia\Response;

class PublicController extends Controller
{
    public function home(): Response
    {
        $paketList = PaketWisata::aktif()
            ->orderBy('id_paket')
            ->get()
            ->map(function (PaketWisata $paket): array {
                $meta = $paket->publicMeta();

                return [
                    'id_paket' => (int) $paket->id_paket,
                    'slug' => $paket->slug,
                    'nama_paket' => $paket->nama_paket,
                    'deskripsi' => $paket->deskripsi ?? '',
                    'harga' => (float) $paket->harga,
                    'durasi' => $meta['durasi'],
                    'kuota' => $meta['kuota'],
                    'foto' => $meta['foto'],
                    'gambar' => $meta['gambar'],
                    'alt' => $meta['alt'],
                ];
            })
            ->values();

        $jadwalList = Jadwal::mendatang()
            ->whereHas('paketWisata', fn ($query) => $query->where('status_aktif', true))
            ->with(['paketWisata:id_paket,nama_paket'])
            ->orderBy('tanggal')
            ->orderBy('jam_mulai')
            ->limit(12)
            ->get()
            ->map(function (Jadwal $jadwal): array {
                $paket = $jadwal->paketWisata;

                return [
                    'id_jadwal' => (int) $jadwal->id_jadwal,
                    'id_paket' => (int) $jadwal->id_paket,
                    'nama_paket' => $paket ? $paket->nama_paket : '',
                    'paket_slug' => $paket ? $paket->slug : '',
                    'tanggal' => substr((string) $jadwal->tanggal, 0, 10),
                    'jam_mulai' => $jadwal->formattedJamMulai(),
                    'jam_selesai' => $jadwal->formattedJamSelesai(),
                    'kuota' => (int) $jadwal->kuota,
                    'sisa_kuota' => (int) $jadwal->sisa_kuota,
                ];
            })
            ->values();

        $ulasanList = LogNotifikasi::query()
            ->where('jenis', 'ulasan_pengunjung')
            ->orderByDesc('waktu_kirim')
            ->limit(6)
            ->get()
            ->map(function (LogNotifikasi $log): ?array {
                $decoded = json_decode((string) $log->isi_pesan, true);
                if (! is_array($decoded) || empty($decoded['komentar'])) {
                    return null;
                }

                return [
                    'id' => (int) $log->id_log,
                    'nama' => (string) ($decoded['nama'] ?? 'Pengunjung'),
                    'paket' => (string) ($decoded['paket'] ?? 'Bali Mesari Farm'),
                    'rating' => (int) ($decoded['rating'] ?? 5),
                    'komentar' => (string) $decoded['komentar'],
                    'tanggal' => $log->waktu_kirim?->format('d M Y') ?? '',
                ];
            })
            ->filter()
            ->values();

        return Inertia::render('Home', [
            'paketList' => $paketList,
            'jadwalList' => $jadwalList,
            'ulasanList' => $ulasanList,
        ]);
    }

    public function showPaket(string $slug): Response
    {
        $paket = PaketWisata::findActiveBySlug($slug);
        if (! $paket) {
            abort(404);
        }

        $meta = $paket->publicMeta();

        $jadwalList = Jadwal::where('id_paket', $paket->id_paket)
            ->mendatang()
            ->orderBy('tanggal')
            ->orderBy('jam_mulai')
            ->get()
            ->map(function (Jadwal $jadwal): array {
                $sisa = (int) $jadwal->sisa_kuota;

                return [
                    'id_jadwal' => (int) $jadwal->id_jadwal,
                    'tanggal' => substr((string) $jadwal->tanggal, 0, 10),
                    'jam_mulai' => $jadwal->formattedJamMulai(),
                    'jam_selesai' => $jadwal->formattedJamSelesai(),
                    'kuota' => (int) $jadwal->kuota,
                    'sisa_kuota' => $sisa,
                    'penuh' => $sisa <= 0,
                ];
            })
            ->values();

        return Inertia::render('PaketDetail', [
            'slug' => $paket->slug,
            'paket' => [
                'id_paket' => (int) $paket->id_paket,
                'slug' => $paket->slug,
                'breadcrumb' => $meta['breadcrumb'],
                'nama_paket' => $paket->nama_paket,
                'deskripsi' => $paket->deskripsi ?? '',
                'deskripsiDetail' => $paket->deskripsi
                    ? array_values(array_unique([$paket->deskripsi, ...$meta['deskripsiDetail']]))
                    : $meta['deskripsiDetail'],
                'harga' => (float) $paket->harga,
                'meta' => $meta['meta'],
                'gambarCap' => $meta['gambarCap'],
                'aktivitas' => $meta['aktivitas'],
                'aktivitasCatatan' => $meta['aktivitasCatatan'],
                'batasMaks' => $meta['batasMaks'],
                'foto' => $meta['foto'],
                'gambar' => $meta['gambar'],
                'alt' => $meta['alt'],
            ],
            'jadwalList' => $jadwalList,
        ]);
    }

    public function privasi(): Response
    {
        return Inertia::render('Legal/KebijakanPrivasi');
    }

    public function syarat(): Response
    {
        return Inertia::render('Legal/SyaratKetentuan');
    }
}
