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
        $bulanIni = now()->format('Y-m');
        $bulanLalu = now()->subMonthNoOverflow()->format('Y-m');

        $pemesananHariIni = Pemesanan::query()
            ->whereDate('tanggal_pemesanan', $today)
            ->count();

        $jadwalHariIni = Jadwal::query()
            ->whereDate('tanggal', $today)
            ->get();

        $sisaKuotaHariIni = (int) $jadwalHariIni->sum('sisa_kuota');
        $totalKuotaHariIni = (int) $jadwalHariIni->sum('kuota');
        $terisiHariIni = max(0, $totalKuotaHariIni - $sisaKuotaHariIni);
        $okupansiHariIniPct = $totalKuotaHariIni > 0
            ? (int) round(($terisiHariIni / $totalKuotaHariIni) * 100)
            : 0;

        $menungguVerifikasi = Pemesanan::query()
            ->where('status', 'menunggu')
            ->count();

        $pengajuanRefund = Pembayaran::query()
            ->where('status', 'refund_requested')
            ->count();

        $lunasList = Pemesanan::query()
            ->with('pembayaran:id_pembayaran,id_pemesanan,status')
            ->where('status', 'lunas')
            ->get();

        $pendapatanBulanIni = 0.0;
        $pendapatanBulanLalu = 0.0;

        foreach ($lunasList as $row) {
            if (in_array($row->pembayaran?->status, ['refunded', 'cancelled', 'expired', 'ditolak'], true)) {
                continue;
            }
            $ym = substr((string) $row->tanggal_pemesanan, 0, 7);
            if ($ym === $bulanIni) {
                $pendapatanBulanIni += (float) $row->total_biaya;
            } elseif ($ym === $bulanLalu) {
                $pendapatanBulanLalu += (float) $row->total_biaya;
            }
        }

        $jadwalMendatang = Jadwal::mendatang()
            ->with('paketWisata:id_paket,nama_paket')
            ->orderBy('tanggal')
            ->orderBy('jam_mulai')
            ->limit(6)
            ->get()
            ->map(function (Jadwal $j): array {
                $kuota = (int) $j->kuota;
                $sisa = (int) $j->sisa_kuota;

                return [
                    'id_jadwal' => (int) $j->id_jadwal,
                    'paket' => $j->paketWisata?->nama_paket ?? '[ISI]',
                    'tanggal' => substr((string) $j->tanggal, 0, 10),
                    'jam_mulai' => $j->formattedJamMulai(),
                    'jam_selesai' => $j->formattedJamSelesai(),
                    'kuota' => $kuota,
                    'sisa_kuota' => $sisa,
                    'terisi' => max(0, $kuota - $sisa),
                ];
            })
            ->values();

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
                'okupansiHariIniPct' => $okupansiHariIniPct,
                'menungguVerifikasi' => $menungguVerifikasi,
                'pengajuanRefund' => $pengajuanRefund,
                'pendapatanBulanIni' => $pendapatanBulanIni,
                'pendapatanBulanLalu' => $pendapatanBulanLalu,
            ],
            'jadwalMendatang' => $jadwalMendatang,
            'pemesananTerbaru' => $pemesananTerbaru,
        ]);
    }
}
