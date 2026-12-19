<?php

namespace App\Console\Commands;

use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\PaymentAttempt;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Services\BookingStateMachine;
use App\Services\MidtransService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ExpireUnpaidReservations extends Command
{
    /**
     * @var string
     */
    protected $signature = 'reservasi:expire-unpaid
        {--minutes=60 : Batas waktu (menit) untuk pesanan menunggu tanpa pembayaran atau Midtrans/lokasi}
        {--manual-hours=24 : Batas waktu (jam) untuk pesanan dengan pembayaran manual (transfer/QRIS)}
        {--dry-run : Simulasikan pemeriksaan tanpa memanggil pembatalan Midtrans atau mengubah database}';

    /**
     * @var string
     */
    protected $description = 'Batalkan otomatis pemesanan berstatus menunggu yang melewati batas waktu pembayaran dan kembalikan kuota sesi.';

    public function handle(MidtransService $midtrans): int
    {
        $minutes = max(1, (int) $this->option('minutes'));
        $manualHours = max(1, (int) $this->option('manual-hours'));
        $dryRun = (bool) $this->option('dry-run');

        $now = now()->timezone('Asia/Makassar');
        $defaultCutoff = $now->copy()->subMinutes($minutes);
        $manualCutoff = $now->copy()->subHours($manualHours);
        $earliestPossibleCutoff = $defaultCutoff->gt($manualCutoff) ? $defaultCutoff : $manualCutoff;

        $expiredCount = 0;

        Pemesanan::query()
            ->where('status', BookingStateMachine::PEMESANAN_MENUNGGU)
            ->where(function ($query) use ($earliestPossibleCutoff, $now): void {
                $query->where('tanggal_pemesanan', '<=', $earliestPossibleCutoff)
                    ->orWhereHas('pembayaran', function ($pq) use ($now): void {
                        $pq->whereNull('deleted_at')
                            ->whereNotNull('expired_at')
                            ->where('expired_at', '<=', $now);
                    });
            })
            ->orderBy('id_pemesanan')
            ->chunkById(100, function ($rows) use ($midtrans, $defaultCutoff, $manualCutoff, $now, $dryRun, &$expiredCount): void {
                foreach ($rows as $row) {
                    $didExpire = $this->processCandidate((int) $row->id_pemesanan, $midtrans, $defaultCutoff, $manualCutoff, $now, $dryRun);
                    if ($didExpire) {
                        $expiredCount++;
                    }
                }
            }, 'id_pemesanan');

        if ($dryRun) {
            $this->info("Mode dry-run: {$expiredCount} pemesanan memenuhi syarat kedaluwarsa (tidak ada perubahan database).");
        } else {
            $this->info("Selesai: {$expiredCount} pemesanan kedaluwarsa otomatis.");
        }

        return self::SUCCESS;
    }

    private function processCandidate(
        int $idPemesanan,
        MidtransService $midtrans,
        \DateTimeInterface $defaultCutoff,
        \DateTimeInterface $manualCutoff,
        \DateTimeInterface $now,
        bool $dryRun = false
    ): bool {
        $snapshot = Pemesanan::query()->with('pembayaran')->find($idPemesanan);
        if (! $snapshot || $snapshot->status !== BookingStateMachine::PEMESANAN_MENUNGGU || ! $snapshot->tanggal_pemesanan) {
            return false;
        }

        $pembayaranSnap = $snapshot->pembayaran && ! $snapshot->pembayaran->trashed()
            ? $snapshot->pembayaran
            : null;

        if ($pembayaranSnap && BookingStateMachine::isPaidOrRefunding($pembayaranSnap->status)) {
            return false;
        }

        $isManualTransfer = $pembayaranSnap !== null
            && ! $pembayaranSnap->isMidtrans()
            && in_array($pembayaranSnap->metode, ['transfer', 'qris'], true);

        $cutoff = $isManualTransfer ? $manualCutoff : $defaultCutoff;

        $passedExpiry = $pembayaranSnap?->expired_at
            ? $pembayaranSnap->expired_at->lte($now)
            : $snapshot->tanggal_pemesanan->lte($cutoff);

        if (! $passedExpiry) {
            return false;
        }

        if ($dryRun) {
            $this->line("[dry-run] Kandidat kedaluwarsa: {$snapshot->kode_booking} (id={$snapshot->id_pemesanan})");

            return true;
        }

        // Check live Midtrans status OUTSIDE DB transaction before expiring & releasing quota (P1-10 / A5-08).
        if (
            $pembayaranSnap
            && $pembayaranSnap->isMidtrans()
            && $pembayaranSnap->status === BookingStateMachine::PAY_PENDING
            && ! empty($pembayaranSnap->midtrans_order_id)
        ) {
            $check = $midtrans->checkAndSyncBeforeExpire($snapshot);
            if ($check !== 'proceed_expire') {
                if ($check === 'skip_error') {
                    Log::warning('Melewati expire-unpaid karena status live Midtrans belum dapat diverifikasi.', [
                        'id_pemesanan' => $snapshot->id_pemesanan,
                        'kode_booking' => $snapshot->kode_booking,
                        'midtrans_order_id' => $pembayaranSnap->midtrans_order_id,
                    ]);
                }

                return false;
            }
        }

        return $this->expireSingle($idPemesanan, $defaultCutoff, $manualCutoff, $now);
    }

    private function expireSingle(
        int $idPemesanan,
        \DateTimeInterface $defaultCutoff,
        \DateTimeInterface $manualCutoff,
        \DateTimeInterface $now
    ): bool {
        return (bool) DB::transaction(function () use ($idPemesanan, $defaultCutoff, $manualCutoff, $now): bool {
            $pemesanan = Pemesanan::query()
                ->where('id_pemesanan', $idPemesanan)
                ->lockForUpdate()
                ->first();

            if (! $pemesanan || $pemesanan->status !== BookingStateMachine::PEMESANAN_MENUNGGU || ! $pemesanan->tanggal_pemesanan) {
                return false;
            }

            $pembayaran = Pembayaran::query()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->lockForUpdate()
                ->first();

            if ($pembayaran && BookingStateMachine::isPaidOrRefunding($pembayaran->status)) {
                return false;
            }

            $isManualTransfer = $pembayaran !== null
                && ! $pembayaran->isMidtrans()
                && in_array($pembayaran->metode, ['transfer', 'qris'], true);

            $cutoff = $isManualTransfer ? $manualCutoff : $defaultCutoff;

            $passedExpiry = $pembayaran?->expired_at
                ? $pembayaran->expired_at->lte($now)
                : $pemesanan->tanggal_pemesanan->lte($cutoff);

            if (! $passedExpiry) {
                return false;
            }

            BookingStateMachine::assertPemesananTransition($pemesanan->status, BookingStateMachine::PEMESANAN_BATAL);
            $pemesanan->update(['status' => BookingStateMachine::PEMESANAN_BATAL]);

            if ($pembayaran && in_array($pembayaran->status, [BookingStateMachine::PAY_PENDING, BookingStateMachine::PAY_MENUNGGU], true)) {
                BookingStateMachine::assertPembayaranTransition($pembayaran->status, BookingStateMachine::PAY_EXPIRED);
                $pembayaran->update(['status' => BookingStateMachine::PAY_EXPIRED]);
                PaymentAttempt::query()
                    ->where('id_pembayaran', $pembayaran->id_pembayaran)
                    ->whereIn('status', [BookingStateMachine::PAY_PENDING, BookingStateMachine::PAY_MENUNGGU])
                    ->update(['status' => BookingStateMachine::PAY_EXPIRED]);
            }

            $jadwal = Jadwal::query()
                ->where('id_jadwal', $pemesanan->id_jadwal)
                ->lockForUpdate()
                ->first();

            if ($jadwal) {
                $restored = min(
                    (int) $jadwal->kuota,
                    (int) $jadwal->sisa_kuota + (int) $pemesanan->jumlah_pengunjung
                );
                $jadwal->update(['sisa_kuota' => $restored]);
            }

            LogNotifikasi::create([
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'id_admin' => null,
                'jenis' => 'pembatalan_otomatis',
                'isi_pesan' => "Pemesanan {$pemesanan->kode_booking} kedaluwarsa otomatis karena melewati batas waktu pembayaran. Kuota sesi telah dikembalikan.",
                'waktu_kirim' => now()->timezone('Asia/Makassar'),
            ]);

            return true;
        });
    }
}
