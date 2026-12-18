<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Pemesanan;
use Illuminate\Http\Request;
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

        if (preg_match('/^[\s\x00-\x1F]*[=+\-@]|^[\t\r\n]/', $str) === 1) {
            return "'".$str;
        }

        return $str;
    }

    public function index(Request $request): Response
    {
        $all = Pemesanan::query()
            ->with(['jadwal.paketWisata', 'pembayaran'])
            ->orderByDesc('tanggal_pemesanan')
            ->get();

        $daftarPeriode = $all
            ->map(fn (Pemesanan $p): string => substr((string) $p->tanggal_pemesanan, 0, 7))
            ->filter(fn (string $ym): bool => preg_match('/^\d{4}-\d{2}$/', $ym) === 1)
            ->unique()
            ->sortDesc()
            ->values()
            ->all();

        $currentMonth = now()->format('Y-m');
        if ($daftarPeriode === []) {
            $daftarPeriode = [$currentMonth];
        }

        $daftarTahun = $all
            ->map(fn (Pemesanan $p): string => substr((string) $p->tanggal_pemesanan, 0, 4))
            ->filter(fn (string $y): bool => preg_match('/^\d{4}$/', $y) === 1)
            ->unique()
            ->sortDesc()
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

        // Scope filtering by mode
        $filtered = match ($mode) {
            'bulanan' => $all->filter(fn (Pemesanan $p): bool => substr((string) $p->tanggal_pemesanan, 0, 4) === $tahunAktif),
            'tahunan' => $all,
            default => $all->filter(fn (Pemesanan $p): bool => substr((string) $p->tanggal_pemesanan, 0, 7) === $periodeAktif),
        };

        // Initialize chart buckets per mode
        if ($mode === 'bulanan') {
            $seriesMap = [];
            foreach (self::BULAN_PENDEK as $idx => $label) {
                $key = sprintf('%02d', $idx + 1);
                $seriesMap[$key] = ['label' => $label, 'n' => 0, 'pengunjung' => 0, 'pendapatan' => 0.0];
            }
        } elseif ($mode === 'tahunan') {
            $yearsAsc = array_reverse($daftarTahun);
            $seriesMap = [];
            foreach ($yearsAsc as $yr) {
                $seriesMap[$yr] = ['label' => $yr, 'n' => 0, 'pengunjung' => 0, 'pendapatan' => 0.0];
            }
        } else {
            $seriesMap = [
                'w1' => ['label' => 'Minggu 1', 'n' => 0, 'pengunjung' => 0, 'pendapatan' => 0.0],
                'w2' => ['label' => 'Minggu 2', 'n' => 0, 'pengunjung' => 0, 'pendapatan' => 0.0],
                'w3' => ['label' => 'Minggu 3', 'n' => 0, 'pengunjung' => 0, 'pendapatan' => 0.0],
                'w4' => ['label' => 'Minggu 4', 'n' => 0, 'pengunjung' => 0, 'pendapatan' => 0.0],
            ];
        }

        $rekapMap = [];
        $totalPengunjung = 0;
        $totalPendapatan = 0.0;

        foreach ($filtered as $p) {
            $jumlahOrang = (int) $p->jumlah_pengunjung;
            $totalPengunjung += $jumlahOrang;
            $pendapatanBaris = $this->netRevenue($p);
            $totalPendapatan += $pendapatanBaris;

            // Bucket assignment
            if ($mode === 'bulanan') {
                $bucketKey = substr((string) $p->tanggal_pemesanan, 5, 2);
            } elseif ($mode === 'tahunan') {
                $bucketKey = substr((string) $p->tanggal_pemesanan, 0, 4);
            } else {
                $day = (int) substr((string) $p->tanggal_pemesanan, 8, 2);
                $bucketKey = $day <= 7 ? 'w1' : ($day <= 14 ? 'w2' : ($day <= 21 ? 'w3' : 'w4'));
            }

            if (isset($seriesMap[$bucketKey])) {
                $seriesMap[$bucketKey]['n'] += 1;
                $seriesMap[$bucketKey]['pengunjung'] += $jumlahOrang;
                $seriesMap[$bucketKey]['pendapatan'] += $pendapatanBaris;
            }

            $paket = $p->jadwal?->paketWisata;
            $idPaket = $paket ? (int) $paket->id_paket : 0;
            $namaPaket = $paket?->nama_paket ?? '[ISI]';

            if (! isset($rekapMap[$idPaket])) {
                $rekapMap[$idPaket] = [
                    'id_paket' => $idPaket ?: null,
                    'nama_paket' => $namaPaket,
                    'reservasi' => 0,
                    'pengunjung' => 0,
                    'pendapatan' => 0.0,
                ];
            }
            $rekapMap[$idPaket]['reservasi'] += 1;
            $rekapMap[$idPaket]['pengunjung'] += $jumlahOrang;
            $rekapMap[$idPaket]['pendapatan'] += $pendapatanBaris;
        }

        usort($rekapMap, fn (array $a, array $b): int => $b['reservasi'] <=> $a['reservasi'] ?: $b['pengunjung'] <=> $a['pengunjung']);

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
                    'reservasi' => $filtered->count(),
                    'pengunjung' => $totalPengunjung,
                    'pendapatan' => $totalPendapatan,
                ],
                'mingguan' => $chartSeries,
                'chartSeries' => $chartSeries,
                'rekapPaket' => array_values($rekapMap),
                'exportUrl' => route('admin.laporan.export', $exportParams),
            ],
        ]);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $periode = trim((string) $request->query('periode', ''));
        $validPeriode = preg_match('/^\d{4}-\d{2}$/', $periode) === 1 ? $periode : null;

        $tahun = trim((string) $request->query('tahun', ''));
        $validTahun = preg_match('/^\d{4}$/', $tahun) === 1 ? $tahun : null;

        $rows = Pemesanan::query()
            ->with(['pengunjung', 'jadwal.paketWisata'])
            ->orderByDesc('tanggal_pemesanan')
            ->get()
            ->filter(function (Pemesanan $p) use ($validPeriode, $validTahun): bool {
                if ($validPeriode !== null) {
                    return substr((string) $p->tanggal_pemesanan, 0, 7) === $validPeriode;
                }
                if ($validTahun !== null) {
                    return substr((string) $p->tanggal_pemesanan, 0, 4) === $validTahun;
                }

                return true;
            });

        $filename = $validPeriode
            ? "laporan-bmf-{$validPeriode}.csv"
            : ($validTahun ? "laporan-bmf-{$validTahun}.csv" : 'laporan-bmf.csv');

        return response()->streamDownload(function () use ($rows): void {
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

            foreach ($rows as $row) {
                $jadwal = $row->jadwal;
                $paket = $jadwal?->paketWisata;

                fputcsv($out, array_map([self::class, 'sanitizeCsvCell'], [
                    $row->kode_booking,
                    (string) $row->tanggal_pemesanan,
                    $row->pengunjung?->nama ?? '',
                    $row->pengunjung?->email ?? '',
                    $paket?->nama_paket ?? '',
                    $jadwal ? substr((string) $jadwal->tanggal, 0, 10) : '',
                    (int) $row->jumlah_pengunjung,
                    (string) $row->total_biaya,
                    $row->status,
                ]));
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    private function netRevenue(Pemesanan $p): float
    {
        $statusBayar = $p->pembayaran?->status;
        if (in_array($statusBayar, ['refunded', 'cancelled', 'expired', 'ditolak'], true)) {
            return 0.0;
        }

        return $p->status === 'lunas' ? (float) $p->total_biaya : 0.0;
    }
}
