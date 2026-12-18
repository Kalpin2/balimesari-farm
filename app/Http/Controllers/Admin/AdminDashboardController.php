<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Jadwal;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use Illuminate\Support\Facades\DB;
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

        $todayStart = $now->copy()->startOfDay()->toDateTimeString();
        $todayEnd = $now->copy()->endOfDay()->toDateTimeString();

        $pemesananHariIni = Pemesanan::query()
            ->whereBetween('tanggal_pemesanan', [$todayStart, $todayEnd])
            ->count();

        $kuotaHariIni = Jadwal::query()
            ->where('tanggal', $today)
            ->selectRaw('COALESCE(SUM(sisa_kuota), 0) as sisa, COALESCE(SUM(kuota), 0) as total')
            ->first();

        $sisaKuotaHariIni = (int) ($kuotaHariIni->sisa ?? 0);
        $totalKuotaHariIni = (int) ($kuotaHariIni->total ?? 0);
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

        // P2: Aggregate 6-month trend & monthly KPIs directly in SQL (max 6 rows returned).
        $sixMonthsStart = $now->copy()->startOfMonth()->subMonths(5)->startOfDay()->toDateTimeString();
        $netRevExpr = "COALESCE(SUM(CASE WHEN pemesanan.status = 'lunas' AND (pembayaran.status IS NULL OR pembayaran.status NOT IN ('refunded', 'cancelled', 'expired', 'ditolak')) THEN pemesanan.total_biaya ELSE 0 END), 0)";

        $monthlyRows = DB::table('pemesanan')
            ->leftJoin('pembayaran', 'pembayaran.id_pemesanan', '=', 'pemesanan.id_pemesanan')
            ->where('pemesanan.tanggal_pemesanan', '>=', $sixMonthsStart)
            ->selectRaw("SUBSTR(pemesanan.tanggal_pemesanan, 1, 7) as ym, COUNT(*) as pemesanan, COALESCE(SUM(pemesanan.jumlah_pengunjung), 0) as pengunjung, {$netRevExpr} as pendapatan")
            ->groupByRaw('SUBSTR(pemesanan.tanggal_pemesanan, 1, 7)')
            ->get();

        $pendapatanBulanIni = 0.0;
        $pendapatanBulanLalu = 0.0;
        $pemesananBulanIni = 0;
        $pemesananBulanLalu = 0;
        $totalPengunjungBulanIni = 0;

        foreach ($monthlyRows as $row) {
            $ym = (string) $row->ym;
            $count = (int) $row->pemesanan;
            $qty = (int) $row->pengunjung;
            $rev = (float) $row->pendapatan;

            if ($ym === $bulanIni) {
                $pemesananBulanIni = $count;
                $totalPengunjungBulanIni = $qty;
                $pendapatanBulanIni = $rev;
            } elseif ($ym === $bulanLalu) {
                $pemesananBulanLalu = $count;
                $pendapatanBulanLalu = $rev;
            }

            if (isset($trendMap[$ym])) {
                $trendMap[$ym]['pemesanan'] = $count;
                $trendMap[$ym]['pengunjung'] = $qty;
                $trendMap[$ym]['pendapatan'] = $rev;
            }
        }

        // P2: Aggregate weekly day-of-week activity in SQL (max 7 rows returned).
        $driver = DB::getDriverName();
        $dowExpr = $driver === 'sqlite'
            ? "CAST(strftime('%w', tanggal_pemesanan) AS INTEGER)"
            : '(DAYOFWEEK(tanggal_pemesanan) - 1)';

        $dowRows = DB::table('pemesanan')
            ->whereNotNull('tanggal_pemesanan')
            ->selectRaw("{$dowExpr} as dow, COUNT(*) as n")
            ->groupByRaw($dowExpr)
            ->get();

        foreach ($dowRows as $row) {
            $dow = (int) $row->dow;
            if (isset($aktivitasMingguan[$dow])) {
                $aktivitasMingguan[$dow]['n'] = (int) $row->n;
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
