<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Pemesanan;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminLaporanController extends Controller
{
    private const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    public static function sanitizeCsvCell(mixed $value): string
    {
        $str = (string) ($value ?? '');
        if ($str === '') {
            return '';
        }

        if (preg_match('/^[\s\x00-\x1F]*[=+\-@|]|^[\t\r\n]/u', $str) === 1) {
            return "'".$str;
        }

        return $str;
    }

    public function index(Request $request): Response
    {
        $daftarPeriode = DB::table('pemesanan')
            ->whereNull('deleted_at')
            ->whereNotNull('tanggal_pemesanan')
            ->selectRaw('DISTINCT SUBSTR(tanggal_pemesanan, 1, 7) as ym')
            ->orderByDesc('ym')
            ->pluck('ym')
            ->filter(fn ($ym): bool => is_string($ym) && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $ym) === 1)
            ->values()
            ->all();

        $currentMonth = now()->format('Y-m');
        if ($daftarPeriode === []) {
            $daftarPeriode = [$currentMonth];
        }

        $daftarTahun = DB::table('pemesanan')
            ->whereNull('deleted_at')
            ->whereNotNull('tanggal_pemesanan')
            ->selectRaw('DISTINCT SUBSTR(tanggal_pemesanan, 1, 4) as yr')
            ->orderByDesc('yr')
            ->pluck('yr')
            ->filter(fn ($y): bool => is_string($y) && preg_match('/^\d{4}$/', $y) === 1)
            ->values()
            ->all();

        $currentYear = now()->format('Y');
        if ($daftarTahun === []) {
            $daftarTahun = [$currentYear];
        }

        $modeInput = strtolower(trim((string) $request->query('mode', 'mingguan')));
        $mode = in_array($modeInput, ['mingguan', 'bulanan', 'tahunan'], true) ? $modeInput : 'mingguan';

        $requestedPeriode = trim((string) $request->query('periode', ''));
        $periodeAktif = in_array($requestedPeriode, $daftarPeriode, true)
            ? $requestedPeriode
            : $daftarPeriode[0];

        $requestedTahun = trim((string) $request->query('tahun', ''));
        $tahunAktif = in_array($requestedTahun, $daftarTahun, true)
            ? $requestedTahun
            : $daftarTahun[0];

        // P2: Scope filtering & aggregation directly in SQL.
        $baseQuery = DB::table('pemesanan')
            ->leftJoin('pembayaran', function ($join): void {
                $join->on('pembayaran.id_pemesanan', '=', 'pemesanan.id_pemesanan')
                    ->whereNull('pembayaran.deleted_at');
            })
            ->whereNull('pemesanan.deleted_at');

        if ($mode === 'bulanan') {
            $start = Carbon::createFromFormat('Y-m-d', "{$tahunAktif}-01-01")->startOfDay()->toDateTimeString();
            $end = Carbon::createFromFormat('Y-m-d', "{$tahunAktif}-12-31")->endOfDay()->toDateTimeString();
            $baseQuery->whereBetween('pemesanan.tanggal_pemesanan', [$start, $end]);
        } elseif ($mode !== 'tahunan') {
            $startDt = Carbon::createFromFormat('Y-m-d', "{$periodeAktif}-01")->startOfDay();
            $endDt = $startDt->copy()->endOfMonth()->endOfDay();
            $baseQuery->whereBetween('pemesanan.tanggal_pemesanan', [$startDt->toDateTimeString(), $endDt->toDateTimeString()]);
        }

        // Initialize chart buckets per mode
        if ($mode === 'bulanan') {
            $seriesMap = [];
            foreach (self::BULAN_PENDEK as $idx => $label) {
                $key = sprintf('%02d', $idx + 1);
                $seriesMap[$key] = ['label' => $label, 'n' => 0, 'pengunjung' => 0, 'pendapatan' => 0.0];
            }
            $bucketExpr = 'SUBSTR(pemesanan.tanggal_pemesanan, 6, 2)';
        } elseif ($mode === 'tahunan') {
            $yearsAsc = array_reverse($daftarTahun);
            $seriesMap = [];
            foreach ($yearsAsc as $yr) {
                $seriesMap[$yr] = ['label' => $yr, 'n' => 0, 'pengunjung' => 0, 'pendapatan' => 0.0];
            }
            $bucketExpr = 'SUBSTR(pemesanan.tanggal_pemesanan, 1, 4)';
        } else {
            $seriesMap = [
                'w1' => ['label' => 'Minggu 1', 'n' => 0, 'pengunjung' => 0, 'pendapatan' => 0.0],
                'w2' => ['label' => 'Minggu 2', 'n' => 0, 'pengunjung' => 0, 'pendapatan' => 0.0],
                'w3' => ['label' => 'Minggu 3', 'n' => 0, 'pengunjung' => 0, 'pendapatan' => 0.0],
                'w4' => ['label' => 'Minggu 4', 'n' => 0, 'pengunjung' => 0, 'pendapatan' => 0.0],
            ];
            $bucketExpr = "CASE WHEN SUBSTR(pemesanan.tanggal_pemesanan, 9, 2) <= '07' THEN 'w1' WHEN SUBSTR(pemesanan.tanggal_pemesanan, 9, 2) <= '14' THEN 'w2' WHEN SUBSTR(pemesanan.tanggal_pemesanan, 9, 2) <= '21' THEN 'w3' ELSE 'w4' END";
        }

        $netRevExpr = "COALESCE(SUM(CASE WHEN pemesanan.status = 'lunas' AND (pembayaran.status IS NULL OR pembayaran.status NOT IN ('refunded', 'cancelled', 'expired', 'ditolak')) THEN CASE WHEN pembayaran.status = 'partially_refunded' THEN CASE WHEN (pemesanan.total_biaya - COALESCE(pembayaran.refund_amount, 0)) > 0 THEN (pemesanan.total_biaya - COALESCE(pembayaran.refund_amount, 0)) ELSE 0 END ELSE pemesanan.total_biaya END ELSE 0 END), 0)";

        $seriesRows = (clone $baseQuery)
            ->selectRaw("{$bucketExpr} as bucket, COUNT(*) as n, COALESCE(SUM(pemesanan.jumlah_pengunjung), 0) as pengunjung, {$netRevExpr} as pendapatan")
            ->groupByRaw($bucketExpr)
            ->get();

        $totalReservasi = 0;
        $totalPengunjung = 0;
        $totalPendapatan = 0.0;

        foreach ($seriesRows as $row) {
            $key = (string) $row->bucket;
            $n = (int) $row->n;
            $qty = (int) $row->pengunjung;
            $rev = (float) $row->pendapatan;

            $totalReservasi += $n;
            $totalPengunjung += $qty;
            $totalPendapatan += $rev;

            if (isset($seriesMap[$key])) {
                $seriesMap[$key]['n'] = $n;
                $seriesMap[$key]['pengunjung'] = $qty;
                $seriesMap[$key]['pendapatan'] = $rev;
            }
        }

        $rekapPaket = (clone $baseQuery)
            ->leftJoin('jadwal', 'jadwal.id_jadwal', '=', 'pemesanan.id_jadwal')
            ->leftJoin('paket_wisata', 'paket_wisata.id_paket', '=', 'jadwal.id_paket')
            ->selectRaw("COALESCE(paket_wisata.id_paket, 0) as id_paket, COALESCE(NULLIF(pemesanan.nama_paket_snapshot, ''), paket_wisata.nama_paket, '-') as nama_paket, COUNT(*) as reservasi, COALESCE(SUM(pemesanan.jumlah_pengunjung), 0) as pengunjung, {$netRevExpr} as pendapatan")
            ->groupByRaw("COALESCE(paket_wisata.id_paket, 0), COALESCE(NULLIF(pemesanan.nama_paket_snapshot, ''), paket_wisata.nama_paket, '-')")
            ->orderByDesc('reservasi')
            ->orderByDesc('pengunjung')
            ->get()
            ->map(fn ($row): array => [
                'id_paket' => ((int) $row->id_paket) ?: null,
                'nama_paket' => (string) $row->nama_paket,
                'reservasi' => (int) $row->reservasi,
                'pengunjung' => (int) $row->pengunjung,
                'pendapatan' => (float) $row->pendapatan,
            ])
            ->values()
            ->all();

        $chartSeries = array_values($seriesMap);
        $exportParams = match ($mode) {
            'bulanan' => ['tahun' => $tahunAktif],
            'tahunan' => [],
            default => ['periode' => $periodeAktif],
        };

        return Inertia::render('Admin/Laporan', [
            'laporan' => [
                'mode' => $mode,
                'daftarPeriode' => $daftarPeriode,
                'periodeAktif' => $periodeAktif,
                'daftarTahun' => $daftarTahun,
                'tahunAktif' => $tahunAktif,
                'summary' => [
                    'reservasi' => $totalReservasi,
                    'pengunjung' => $totalPengunjung,
                    'pendapatan' => $totalPendapatan,
                ],
                'mingguan' => $chartSeries,
                'chartSeries' => $chartSeries,
                'rekapPaket' => $rekapPaket,
                'exportUrl' => route('admin.laporan.export', $exportParams),
            ],
        ]);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $periode = trim((string) $request->query('periode', ''));
        $validPeriode = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $periode) === 1 ? $periode : null;

        $tahun = trim((string) $request->query('tahun', ''));
        $validTahun = preg_match('/^\d{4}$/', $tahun) === 1 ? $tahun : null;

        $query = Pemesanan::query()
            ->with(['pengunjung', 'jadwal.paketWisataWithTrashed'])
            ->orderByDesc('tanggal_pemesanan');

        if ($validPeriode !== null) {
            $startDt = Carbon::createFromFormat('Y-m-d', "{$validPeriode}-01")->startOfDay();
            $query->whereBetween('tanggal_pemesanan', [$startDt->toDateTimeString(), $startDt->copy()->endOfMonth()->endOfDay()->toDateTimeString()]);
        } elseif ($validTahun !== null) {
            $query->whereBetween('tanggal_pemesanan', ["{$validTahun}-01-01 00:00:00", "{$validTahun}-12-31 23:59:59"]);
        }

        $filename = $validPeriode
            ? "laporan-bmf-{$validPeriode}.csv"
            : ($validTahun ? "laporan-bmf-{$validTahun}.csv" : 'laporan-bmf.csv');

        return response()->streamDownload(function () use ($query): void {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'Kode Booking',
                'Tanggal Pemesanan',
                'Pemesan',
                'Email',
                'Paket',
                'Tanggal Kunjungan',
                'Jumlah Pengunjung',
                'Total Biaya',
                'Status',
            ]);

            // P2: Stream rows in bounded chunks instead of loading the entire table into RAM.
            foreach ($query->lazyByIdDesc(200, 'id_pemesanan') as $row) {
                fputcsv($out, array_map([self::class, 'sanitizeCsvCell'], [
                    $row->kode_booking,
                    (string) $row->tanggal_pemesanan,
                    $row->snapshotNamaPengunjung(),
                    $row->snapshotEmail(),
                    $row->snapshotNamaPaket(),
                    $row->snapshotTanggalKunjungan(),
                    (int) $row->jumlah_pengunjung,
                    (string) $row->total_biaya,
                    $row->status,
                ]));
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
