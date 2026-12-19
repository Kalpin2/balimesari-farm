<?php

namespace App\Console\Commands;

use App\Models\LogNotifikasi;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Services\BookingStateMachine;
use App\Services\MidtransService;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Throwable;

class ReconcileMidtransPayments extends Command
{
    /**
     * @var string
     */
    protected $signature = 'midtrans:reconcile
        {--stuck-minutes=10 : Ambang usia (menit) transaksi refund_processing yang dianggap macet}
        {--pending-minutes=15 : Ambang usia (menit) transaksi pending Midtrans yang dicek ulang}
        {--dry-run : Simulasikan pemeriksaan tanpa memanggil API Midtrans atau mengubah database}';

    /**
     * @var string
     */
    protected $description = 'Rekonsiliasi transaksi Midtrans refund_processing yang macet dan pending lama secara aman di luar transaksi DB.';

    public function handle(MidtransService $midtrans): int
    {
        $stuckMinutes = max(0, (int) $this->option('stuck-minutes'));
        $pendingMinutes = max(0, (int) $this->option('pending-minutes'));
        $dryRun = (bool) $this->option('dry-run');

        $now = now()->timezone('Asia/Makassar');
        $stuckCutoff = $now->copy()->subMinutes($stuckMinutes);
        $pendingCutoff = $now->copy()->subMinutes($pendingMinutes);

        $refundCandidates = Pembayaran::query()
            ->with(['pemesanan'])
            ->where('status', BookingStateMachine::PAY_REFUND_PROCESSING)
            ->whereNotNull('midtrans_order_id')
            ->where('midtrans_order_id', '!=', '')
            ->orderBy('id_pembayaran')
            ->get()
            ->filter(function (Pembayaran $pembayaran) use ($stuckCutoff, $stuckMinutes): bool {
                if ($stuckMinutes === 0) {
                    return true;
                }

                $timeoutLog = LogNotifikasi::query()
                    ->where('id_pemesanan', $pembayaran->id_pemesanan)
                    ->where('jenis', 'refund_anomali_timeout')
                    ->orderByDesc('waktu_kirim')
                    ->first();

                $referenceTime = $timeoutLog?->waktu_kirim
                    ?? $pembayaran->refund_requested_at
                    ?? $pembayaran->paid_at
                    ?? $pembayaran->waktu_bayar;

                if (! $referenceTime) {
                    return true;
                }

                return Carbon::parse($referenceTime)->timezone('Asia/Makassar')->lte($stuckCutoff);
            })
            ->values();

        $pendingCandidates = Pembayaran::query()
            ->with(['pemesanan'])
            ->where('status', BookingStateMachine::PAY_PENDING)
            ->whereNotNull('midtrans_order_id')
            ->where('midtrans_order_id', '!=', '')
            ->whereHas('pemesanan', function ($query) use ($pendingCutoff): void {
                $query->whereNull('deleted_at')
                    ->where('status', BookingStateMachine::PEMESANAN_MENUNGGU)
                    ->where('tanggal_pemesanan', '<=', $pendingCutoff);
            })
            ->orderBy('id_pembayaran')
            ->get();

        if ($dryRun) {
            foreach ($refundCandidates as $row) {
                $kode = $row->pemesanan?->kode_booking ?? '#'.$row->id_pemesanan;
                $this->line("[dry-run] Kandidat refund_processing: {$kode} ({$row->midtrans_order_id})");
            }
            foreach ($pendingCandidates as $row) {
                $kode = $row->pemesanan?->kode_booking ?? '#'.$row->id_pemesanan;
                $this->line("[dry-run] Kandidat pending: {$kode} ({$row->midtrans_order_id})");
            }
            $this->info("Mode dry-run: {$refundCandidates->count()} refund_processing, {$pendingCandidates->count()} pending memenuhi syarat rekonsiliasi.");

            return self::SUCCESS;
        }

        $refundResolved = 0;
        $refundStillStuck = 0;
        $refundErrors = 0;

        foreach ($refundCandidates as $pembayaran) {
            try {
                $res = $midtrans->reconcileRefundProcessing($pembayaran);
                $outcome = (string) ($res['reconcile_outcome'] ?? '');
                if (($res['status'] ?? null) === BookingStateMachine::PAY_REFUNDED || $outcome === 'partially_refunded') {
                    $refundResolved++;
                } else {
                    $refundStillStuck++;
                }
            } catch (Throwable $e) {
                $refundErrors++;
                Log::warning('Gagal merekonsiliasi refund_processing via midtrans:reconcile.', [
                    'id_pembayaran' => $pembayaran->id_pembayaran,
                    'id_pemesanan' => $pembayaran->id_pemesanan,
                    'midtrans_order_id' => $pembayaran->midtrans_order_id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        $pendingSynced = 0;
        $pendingErrors = 0;

        foreach ($pendingCandidates as $pembayaran) {
            $pemesanan = $pembayaran->pemesanan;
            if (! $pemesanan instanceof Pemesanan || $pemesanan->trashed()) {
                continue;
            }

            try {
                $midtrans->syncPaymentStatus($pemesanan);
                $pendingSynced++;
            } catch (Throwable $e) {
                $pendingErrors++;
                Log::warning('Gagal menyinkronkan transaksi pending via midtrans:reconcile.', [
                    'id_pembayaran' => $pembayaran->id_pembayaran,
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'kode_booking' => $pemesanan->kode_booking,
                    'midtrans_order_id' => $pembayaran->midtrans_order_id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        Log::info('Rekonsiliasi Midtrans selesai.', [
            'refund_candidates' => $refundCandidates->count(),
            'refund_resolved' => $refundResolved,
            'refund_still_stuck' => $refundStillStuck,
            'refund_errors' => $refundErrors,
            'pending_candidates' => $pendingCandidates->count(),
            'pending_synced' => $pendingSynced,
            'pending_errors' => $pendingErrors,
        ]);

        $this->info(
            "Rekonsiliasi selesai: refund_processing ({$refundResolved} terselesaikan, {$refundStillStuck} masih tertahan, {$refundErrors} error), "
            ."pending ({$pendingSynced} disinkronkan, {$pendingErrors} error)."
        );

        return self::SUCCESS;
    }
}
