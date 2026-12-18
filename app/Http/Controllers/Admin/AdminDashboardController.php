<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Jadwal;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    public function index(): Response
    {
        $today = now()->toDateString();

        $pemesananHariIni = Pemesanan::query()
            ->whereDate('tanggal_pemesanan', $today)
            ->count();

        $jadwalHariIni = Jadwal::query()
            ->whereDate('tanggal', $today)
            ->get();

        $sisaKuotaHariIni = (int) $jadwalHariIni->sum('sisa_kuota');
        $totalKuotaHariIni = (int) $jadwalHariIni->sum('kuota');

        $menungguVerifikasi = Pemesanan::query()
            ->where('status', 'menunggu')
            ->count();

        $pengajuanRefund = Pembayaran::query()
            ->where('status', 'refund_requested')
            ->count();

        $pemesananTerbaru = Pemesanan::query()
            ->with(['pengunjung', 'jadwal.paketWisata', 'pembayaran'])
            ->orderByDesc('id_pemesanan')
            ->limit(10)
            ->get()
            ->map(function (Pemesanan $row): array {
                $jadwal = $row->jadwal;
                $paket = $jadwal?->paketWisata;

                return [
                    'id_pemesanan' => (int) $row->id_pemesanan,
                    'kode' => $row->kode_booking,
                    'pengunjung' => $row->pengunjung?->nama ?? '[ISI]',
                    'paket' => $paket?->nama_paket ?? '[ISI]',
                    'tanggal_kunjungan' => $jadwal ? substr((string) $jadwal->tanggal, 0, 10) : '',
                    'jam_mulai' => $jadwal ? $jadwal->formattedJamMulai() : '',
                    'jam_selesai' => $jadwal ? $jadwal->formattedJamSelesai() : '',
                    'jumlah_pengunjung' => (int) $row->jumlah_pengunjung,
                    'total_biaya' => (float) $row->total_biaya,
                    'catatan' => $row->catatan,
                    'status' => $row->status,
                    'payment_status' => $row->pembayaran?->status,
                ];
            })
            ->values();

        return Inertia::render('Admin/Dashboard', [
            'stats' => [
                'tanggal' => $today,
                'pemesananHariIni' => $pemesananHariIni,
                'sisaKuotaHariIni' => $sisaKuotaHariIni,
                'totalKuotaHariIni' => $totalKuotaHariIni,
                'menungguVerifikasi' => $menungguVerifikasi,
                'pengajuanRefund' => $pengajuanRefund,
            ],
            'pemesananTerbaru' => $pemesananTerbaru,
        ]);
    }
}
