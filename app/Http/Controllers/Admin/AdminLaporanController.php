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
        if (empty($daftarPeriode)) {
            $daftarPeriode = [$currentMonth];
        }

        $requestedPeriode = trim((string) $request->query('periode', ''));
        $periodeAktif = in_array($requestedPeriode, $daftarPeriode, true)
            ? $requestedPeriode
            : $daftarPeriode[0];

        $filtered = $all->filter(
            fn (Pemesanan $p): bool => substr((string) $p->tanggal_pemesanan, 0, 7) === $periodeAktif
        );

        $mingguan = [
            ['label' => 'Minggu 1', 'n' => 0],
            ['label' => 'Minggu 2', 'n' => 0],
            ['label' => 'Minggu 3', 'n' => 0],
            ['label' => 'Minggu 4', 'n' => 0],
        ];

        $rekapMap = [];
        $totalPengunjung = 0;
        $totalPendapatan = 0.0;

        foreach ($filtered as $p) {
            $totalPengunjung += (int) $p->jumlah_pengunjung;
            $statusBayar = $p->pembayaran?->status;
            $isRefundedOrCancelled = in_array($statusBayar, ['refunded', 'cancelled', 'expired', 'ditolak'], true);
            $pendapatanBaris = ($p->status === 'lunas' && ! $isRefundedOrCancelled)
                ? (float) $p->total_biaya
                : 0.0;
            $totalPendapatan += $pendapatanBaris;

            $day = (int) substr((string) $p->tanggal_pemesanan, 8, 2);
            if ($day >= 1 && $day <= 7) {
                $mingguan[0]['n'] += 1;
            } elseif ($day <= 14) {
                $mingguan[1]['n'] += 1;
            } elseif ($day <= 21) {
                $mingguan[2]['n'] += 1;
            } else {
                $mingguan[3]['n'] += 1;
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
            $rekapMap[$idPaket]['pengunjung'] += (int) $p->jumlah_pengunjung;
            $rekapMap[$idPaket]['pendapatan'] += $pendapatanBaris;
        }

        usort($rekapMap, fn (array $a, array $b): int => $b['reservasi'] <=> $a['reservasi'] ?: $b['pengunjung'] <=> $a['pengunjung']);

        return Inertia::render('Admin/Laporan', [
            'laporan' => [
                'daftarPeriode' => $daftarPeriode,
                'periodeAktif' => $periodeAktif,
                'summary' => [
                    'reservasi' => $filtered->count(),
                    'pengunjung' => $totalPengunjung,
                    'pendapatan' => $totalPendapatan,
                ],
                'mingguan' => $mingguan,
                'rekapPaket' => array_values($rekapMap),
                'exportUrl' => route('admin.laporan.export', ['periode' => $periodeAktif]),
            ],
        ]);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $periode = trim((string) $request->query('periode', ''));
        $validPeriode = preg_match('/^\d{4}-\d{2}$/', $periode) === 1 ? $periode : null;

        $rows = Pemesanan::query()
            ->with(['pengunjung', 'jadwal.paketWisata'])
            ->orderByDesc('tanggal_pemesanan')
            ->get()
            ->filter(function (Pemesanan $p) use ($validPeriode): bool {
                if ($validPeriode === null) {
                    return true;
                }

                return substr((string) $p->tanggal_pemesanan, 0, 7) === $validPeriode;
            });

        $filename = $validPeriode ? "laporan-bmf-{$validPeriode}.csv" : 'laporan-bmf.csv';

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
}
