<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Jadwal;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Tiket;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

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

        $refundProcessing = Pembayaran::query()
            ->where('status', 'refund_processing')
            ->count();

        $anomaliRefundManual = DB::table('log_notifikasi')
            ->where('jenis', 'webhook_anomali_pembayaran')
            ->whereNotNull('id_pemesanan')
            ->distinct()
            ->count('id_pemesanan');

        $tiketSiapCheckin = Tiket::query()
            ->where('status', 'aktif')
            ->whereHas('pemesanan', fn ($q) => $q->where('status', 'lunas'))
            ->count();

        $pendingJobs = Schema::hasTable('jobs') ? (int) DB::table('jobs')->count() : 0;
        $failedJobs = Schema::hasTable('failed_jobs') ? (int) DB::table('failed_jobs')->count() : 0;
        $heartbeatRaw = Cache::get('bmf:scheduler:last_heartbeat');
        $heartbeatAt = is_string($heartbeatRaw) && $heartbeatRaw !== '' ? $heartbeatRaw : null;
        $schedulerHealthy = false;
        if ($heartbeatAt !== null) {
            try {
                $schedulerHealthy = Carbon::parse($heartbeatAt)
                    ->timezone('Asia/Makassar')
                    ->gt(now()->timezone('Asia/Makassar')->subMinutes(3));
            } catch (Throwable) {
                $schedulerHealthy = false;
            }
        }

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
        // Subtract refund_amount for partially_refunded using dialect-safe CASE (SQLite + MySQL).
        $sixMonthsStart = $now->copy()->startOfMonth()->subMonths(5)->startOfDay()->toDateTimeString();
        $netRevExpr = "COALESCE(SUM(CASE WHEN pemesanan.status = 'lunas' AND (pembayaran.status IS NULL OR pembayaran.status NOT IN ('refunded', 'cancelled', 'expired', 'ditolak')) THEN CASE WHEN pembayaran.status = 'partially_refunded' THEN CASE WHEN (pemesanan.total_biaya - COALESCE(pembayaran.refund_amount, 0)) > 0 THEN (pemesanan.total_biaya - COALESCE(pembayaran.refund_amount, 0)) ELSE 0 END ELSE pemesanan.total_biaya END ELSE 0 END), 0)";

        $monthlyRows = DB::table('pemesanan')
            ->leftJoin('pembayaran', function ($join): void {
                $join->on('pembayaran.id_pemesanan', '=', 'pemesanan.id_pemesanan')
                    ->whereNull('pembayaran.deleted_at');
            })
            ->whereNull('pemesanan.deleted_at')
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

        $monthStart = $now->copy()->startOfMonth()->startOfDay()->toDateTimeString();
        $monthEnd = $now->copy()->endOfMonth()->endOfDay()->toDateTimeString();

        $bulanIniDetail = DB::table('pemesanan')
            ->leftJoin('pembayaran', function ($join): void {
                $join->on('pembayaran.id_pemesanan', '=', 'pemesanan.id_pemesanan')
                    ->whereNull('pembayaran.deleted_at');
            })
            ->whereNull('pemesanan.deleted_at')
            ->whereBetween('pemesanan.tanggal_pemesanan', [$monthStart, $monthEnd])
            ->selectRaw("
                COALESCE(SUM(CASE WHEN pemesanan.status = 'lunas' AND (pembayaran.status IS NULL OR pembayaran.status NOT IN ('refunded', 'cancelled', 'expired', 'ditolak')) THEN 1 ELSE 0 END), 0) as transaksi_lunas,
                COALESCE(SUM(CASE WHEN pembayaran.status IN ('refunded', 'partially_refunded') THEN COALESCE(pembayaran.refund_amount, CASE WHEN pembayaran.status = 'refunded' THEN pemesanan.total_biaya ELSE 0 END) ELSE 0 END), 0) as total_refund
            ")
            ->first();

        $transaksiLunasBulanIni = (int) ($bulanIniDetail->transaksi_lunas ?? 0);
        $refundBulanIni = (float) ($bulanIniDetail->total_refund ?? 0);

        // Lightweight 14-day daily net revenue series for hero sparkline (SQLite + MySQL safe).
        $sparkMap = [];
        for ($i = 13; $i >= 0; $i--) {
            $dt = $now->copy()->timezone('Asia/Makassar')->subDays($i);
            $iso = $dt->toDateString();
            $sparkMap[$iso] = [
                'date' => $iso,
                'label' => $dt->format('j').' '.self::BULAN_PENDEK[(int) $dt->format('n') - 1],
                'pendapatan' => 0.0,
                'pemesanan' => 0,
            ];
        }
        $sparkStart = $now->copy()->timezone('Asia/Makassar')->subDays(13)->startOfDay()->toDateTimeString();
        $sparkRows = DB::table('pemesanan')
            ->leftJoin('pembayaran', function ($join): void {
                $join->on('pembayaran.id_pemesanan', '=', 'pemesanan.id_pemesanan')
                    ->whereNull('pembayaran.deleted_at');
            })
            ->whereNull('pemesanan.deleted_at')
            ->where('pemesanan.tanggal_pemesanan', '>=', $sparkStart)
            ->selectRaw("SUBSTR(pemesanan.tanggal_pemesanan, 1, 10) as d, COUNT(*) as pemesanan, {$netRevExpr} as pendapatan")
            ->groupByRaw('SUBSTR(pemesanan.tanggal_pemesanan, 1, 10)')
            ->get();

        foreach ($sparkRows as $row) {
            $d = (string) $row->d;
            if (isset($sparkMap[$d])) {
                $sparkMap[$d]['pemesanan'] = (int) $row->pemesanan;
                $sparkMap[$d]['pendapatan'] = (float) $row->pendapatan;
            }
        }

        // Flat horizontal package distribution for current month (snapshot-safe, soft-delete safe).
        $distribusiPaket = DB::table('pemesanan')
            ->leftJoin('pembayaran', function ($join): void {
                $join->on('pembayaran.id_pemesanan', '=', 'pemesanan.id_pemesanan')
                    ->whereNull('pembayaran.deleted_at');
            })
            ->leftJoin('jadwal', 'jadwal.id_jadwal', '=', 'pemesanan.id_jadwal')
            ->leftJoin('paket_wisata', 'paket_wisata.id_paket', '=', 'jadwal.id_paket')
            ->whereNull('pemesanan.deleted_at')
            ->whereBetween('pemesanan.tanggal_pemesanan', [$monthStart, $monthEnd])
            ->selectRaw("COALESCE(NULLIF(pemesanan.nama_paket_snapshot, ''), paket_wisata.nama_paket, '-') as nama_paket, COUNT(*) as reservasi, COALESCE(SUM(pemesanan.jumlah_pengunjung), 0) as pengunjung, {$netRevExpr} as pendapatan")
            ->groupByRaw("COALESCE(NULLIF(pemesanan.nama_paket_snapshot, ''), paket_wisata.nama_paket, '-')")
            ->orderByDesc('pendapatan')
            ->orderByDesc('reservasi')
            ->limit(5)
            ->get()
            ->map(fn ($row): array => [
                'nama_paket' => (string) $row->nama_paket,
                'reservasi' => (int) $row->reservasi,
                'pengunjung' => (int) $row->pengunjung,
                'pendapatan' => (float) $row->pendapatan,
            ])
            ->values();

        // P2: Aggregate weekly day-of-week activity in SQL (max 7 rows returned).
        $driver = DB::getDriverName();
        $dowExpr = $driver === 'sqlite'
            ? "CAST(strftime('%w', tanggal_pemesanan) AS INTEGER)"
            : '(DAYOFWEEK(tanggal_pemesanan) - 1)';

        $dowRows = DB::table('pemesanan')
            ->whereNull('deleted_at')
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
            ->with('paketWisataWithTrashed:id_paket,nama_paket')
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
                    'paket' => $j->paketWisataWithTrashed?->nama_paket ?? '-',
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
            ->with(['pengunjung', 'jadwal.paketWisataWithTrashed', 'pembayaran'])
            ->orderByDesc('id_pemesanan')
            ->limit(8)
            ->get()
            ->map(function (Pemesanan $row): array {
                $bayar = $row->pembayaran && ! $row->pembayaran->trashed() ? $row->pembayaran : null;

                return [
                    'id_pemesanan' => (int) $row->id_pemesanan,
                    'kode' => $row->kode_booking,
                    'pengunjung' => $row->snapshotNamaPengunjung() ?: '-',
                    'paket' => $row->snapshotNamaPaket() ?: '-',
                    'tanggal_kunjungan' => $row->snapshotTanggalKunjungan(),
                    'jam_mulai' => $row->snapshotJamMulai(),
                    'jam_selesai' => $row->snapshotJamSelesai(),
                    'jumlah_pengunjung' => (int) $row->jumlah_pengunjung,
                    'total_biaya' => (float) $row->total_biaya,
                    'catatan' => $row->catatan,
                    'status' => $row->status,
                    'payment_status' => $bayar?->status,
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
                'refundProcessing' => $refundProcessing,
                'anomaliRefundManual' => $anomaliRefundManual,
                'pendapatanBulanIni' => $pendapatanBulanIni,
                'pendapatanBulanLalu' => $pendapatanBulanLalu,
                'pemesananBulanIni' => $pemesananBulanIni,
                'pemesananBulanLalu' => $pemesananBulanLalu,
                'totalPengunjungBulanIni' => $totalPengunjungBulanIni,
                'tiketSiapCheckin' => $tiketSiapCheckin,
                'transaksiLunasBulanIni' => $transaksiLunasBulanIni,
                'refundBulanIni' => $refundBulanIni,
            ],
            'revenueTrend' => array_values($trendMap),
            'dailyRevenueTrend' => array_values($sparkMap),
            'distribusiPaket' => $distribusiPaket,
            'aktivitasMingguan' => array_values($aktivitasMingguan),
            'jadwalMendatang' => $jadwalMendatang,
            'pemesananTerbaru' => $pemesananTerbaru,
            'systemHealth' => [
                'pending_jobs' => $pendingJobs,
                'failed_jobs' => $failedJobs,
                'scheduler_heartbeat_at' => $heartbeatAt,
                'scheduler_healthy' => $schedulerHealthy,
                'stuck_refund_count' => $refundProcessing,
                'manual_refund_anomaly_count' => $anomaliRefundManual,
            ],
        ]);
    }
}
