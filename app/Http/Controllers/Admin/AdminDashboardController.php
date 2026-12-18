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
    private const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    private const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

    public function index(): Response
    {
        $now = now();
        $today = $now->toDateString();
        $bulanIni = $now->format('Y-m');
        $bulanLalu = $now->copy()->subMonthNoOverflow()->format('Y-m');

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

        // Build 6-month revenue & booking trend buckets
        $trendMap = [];
        for ($i = 5; $i >= 0; $i--) {
            $dt = $now->copy()->startOfMonth()->subMonths($i);
            $ym = $dt->format('Y-m');
            $mIdx = (int) $dt->format('n') - 1;
            $trendMap[$ym] = [
                'ym' => $ym,
                'label' => self::BULAN_PENDEK[$mIdx],
                'fullLabel' => self::BULAN_PANJANG[$mIdx].' '.$dt->format('Y'),
                'pendapatan' => 0.0,
                'pemesanan' => 0,
                'pengunjung' => 0,
            ];
        }

        // Weekly day-of-week activity (Sen..Min)
        $hariLabels = [1 => 'Sen', 2 => 'Sel', 3 => 'Rab', 4 => 'Kam', 5 => 'Jum', 6 => 'Sab', 0 => 'Min'];
        $aktivitasMingguan = [];
        foreach ([1, 2, 3, 4, 5, 6, 0] as $dow) {
            $aktivitasMingguan[$dow] = ['label' => $hariLabels[$dow], 'n' => 0];
        }

        $allPemesanan = Pemesanan::query()
            ->with('pembayaran:id_pembayaran,id_pemesanan,status')
            ->get();

        $pendapatanBulanIni = 0.0;
        $pendapatanBulanLalu = 0.0;
        $pemesananBulanIni = 0;
        $pemesananBulanLalu = 0;
        $totalPengunjungBulanIni = 0;

        foreach ($allPemesanan as $row) {
            $ym = substr((string) $row->tanggal_pemesanan, 0, 7);
            $isExcluded = in_array($row->pembayaran?->status, ['refunded', 'cancelled', 'expired', 'ditolak'], true);
            $netRev = ($row->status === 'lunas' && ! $isExcluded) ? (float) $row->total_biaya : 0.0;
            $qty = (int) $row->jumlah_pengunjung;

            if ($ym === $bulanIni) {
                $pemesananBulanIni++;
                $totalPengunjungBulanIni += $qty;
                $pendapatanBulanIni += $netRev;
            } elseif ($ym === $bulanLalu) {
                $pemesananBulanLalu++;
                $pendapatanBulanLalu += $netRev;
            }

            if (isset($trendMap[$ym])) {
                $trendMap[$ym]['pemesanan'] += 1;
                $trendMap[$ym]['pengunjung'] += $qty;
                $trendMap[$ym]['pendapatan'] += $netRev;
            }

            if ($row->tanggal_pemesanan) {
                $dow = (int) $row->tanggal_pemesanan->dayOfWeek;
                if (isset($aktivitasMingguan[$dow])) {
                    $aktivitasMingguan[$dow]['n'] += 1;
                }
            }
        }

        // Upcoming sessions sorted by lowest remaining quota first (Low Quota Alerts)
        $jadwalMendatang = Jadwal::mendatang()
            ->with('paketWisata:id_paket,nama_paket')
            ->orderBy('sisa_kuota')
            ->orderBy('tanggal')
            ->orderBy('jam_mulai')
            ->limit(5)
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
            ->limit(8)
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
                'pemesananBulanIni' => $pemesananBulanIni,
                'pemesananBulanLalu' => $pemesananBulanLalu,
                'totalPengunjungBulanIni' => $totalPengunjungBulanIni,
            ],
            'revenueTrend' => array_values($trendMap),
            'aktivitasMingguan' => array_values($aktivitasMingguan),
            'jadwalMendatang' => $jadwalMendatang,
            'pemesananTerbaru' => $pemesananTerbaru,
        ]);
    }
}
