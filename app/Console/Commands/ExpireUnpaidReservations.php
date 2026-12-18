<?php

namespace App\Console\Commands;

use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ExpireUnpaidReservations extends Command
{
    /**
     * @var string
     */
    protected $signature = 'reservasi:expire-unpaid
        {--minutes=60 : Batas waktu (menit) untuk pesanan menunggu tanpa pembayaran atau Midtrans/lokasi}
        {--manual-hours=24 : Batas waktu (jam) untuk pesanan dengan pembayaran manual (transfer/QRIS)}';

    /**
     * @var string
     */
    protected $description = 'Batalkan otomatis pemesanan berstatus menunggu yang melewati batas waktu pembayaran dan kembalikan kuota sesi.';

    public function handle(): int
    {
        $minutes = max(1, (int) $this->option('minutes'));
        $manualHours = max(1, (int) $this->option('manual-hours'));

        $now = now();
        $defaultCutoff = $now->copy()->subMinutes($minutes);
        $manualCutoff = $now->copy()->subHours($manualHours);
        $earliestPossibleCutoff = $defaultCutoff->gt($manualCutoff) ? $defaultCutoff : $manualCutoff;

        $expiredCount = 0;

        Pemesanan::query()
            ->where('status', 'menunggu')
            ->where('tanggal_pemesanan', '<=', $earliestPossibleCutoff)
            ->orderBy('id_pemesanan')
            ->chunkById(100, function ($rows) use ($defaultCutoff, $manualCutoff, &$expiredCount): void {
                foreach ($rows as $row) {
                    $didExpire = $this->expireSingle((int) $row->id_pemesanan, $defaultCutoff, $manualCutoff);
                    if ($didExpire) {
                        $expiredCount++;
                    }
                }
            }, 'id_pemesanan');

        $this->info("Selesai: {$expiredCount} pemesanan kedaluwarsa otomatis.");

        return self::SUCCESS;
    }

    private function expireSingle(int $idPemesanan, \DateTimeInterface $defaultCutoff, \DateTimeInterface $manualCutoff): bool
    {
        return (bool) DB::transaction(function () use ($idPemesanan, $defaultCutoff, $manualCutoff): bool {
            $pemesanan = Pemesanan::query()
                ->where('id_pemesanan', $idPemesanan)
                ->lockForUpdate()
                ->first();

            if (! $pemesanan || $pemesanan->status !== 'menunggu' || ! $pemesanan->tanggal_pemesanan) {
                return false;
            }

            $pembayaran = Pembayaran::query()
                ->where('id_pemesanan', $pemesanan->id_pemesanan)
                ->lockForUpdate()
                ->first();

            if (
                $pembayaran
                && in_array($pembayaran->status, ['paid', 'verified', 'refunded', 'refund_requested', 'refund_processing'], true)
            ) {
                return false;
            }

            $isManualTransfer = $pembayaran !== null
                && ! $pembayaran->isMidtrans()
                && in_array($pembayaran->metode, ['transfer', 'qris'], true);

            $cutoff = $isManualTransfer ? $manualCutoff : $defaultCutoff;

            if ($pemesanan->tanggal_pemesanan->gt($cutoff)) {
                return false;
            }

            $pemesanan->update(['status' => 'batal']);

            if ($pembayaran && in_array($pembayaran->status, ['pending', 'menunggu'], true)) {
                $pembayaran->update(['status' => 'expired']);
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
                'waktu_kirim' => now(),
            ]);

            return true;
        });
    }
}
