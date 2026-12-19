<?php

namespace App\Services;

use App\Mail\PembayaranLunasEtiketMail;
use App\Mail\ReservasiDibuatMail;
use App\Mail\StatusRefundMail;
use App\Mail\TiketDigunakanMail;
use App\Models\Pemesanan;
use App\Models\Tiket;
use DateTimeInterface;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class EmailNotificationService
{
    public static function maskEmail(string $email): string
    {
        $clean = trim($email);
        if ($clean === '' || ! str_contains($clean, '@')) {
            return '***';
        }

        [$local, $domain] = explode('@', $clean, 2);
        $prefix = mb_substr($local, 0, min(2, mb_strlen($local)));

        return $prefix.'***@'.$domain;
    }

    public function sendReservasiDibuat(Pemesanan $pemesanan): void
    {
        $pemesanan->loadMissing(['pengunjung', 'jadwal.paketWisataWithTrashed']);
        $email = trim($pemesanan->snapshotEmail());
        if ($email === '') {
            return;
        }

        try {
            Mail::to($email)->queue(new ReservasiDibuatMail($pemesanan));
        } catch (Throwable $e) {
            Log::warning('Gagal mengirim email reservasi dibuat.', [
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'email' => self::maskEmail($email),
                'error' => $e->getMessage(),
            ]);
        }
    }

    public function sendPembayaranLunasEtiket(Pemesanan $pemesanan, Tiket $tiket): void
    {
        if ($pemesanan->trashed() || $tiket->trashed()) {
            Log::info('Melewati pengiriman email e-tiket karena pemesanan atau tiket berada di Tempat Sampah.', [
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'id_tiket' => $tiket->id_tiket,
            ]);

            return;
        }

        $pemesanan->loadMissing(['pengunjung', 'jadwal.paketWisataWithTrashed']);
        $email = trim($pemesanan->snapshotEmail());
        if ($email === '') {
            return;
        }

        try {
            Mail::to($email)->queue(new PembayaranLunasEtiketMail($pemesanan, $tiket));
        } catch (Throwable $e) {
            Log::warning('Gagal mengirim email e-tiket pembayaran lunas.', [
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'nomor_tiket' => $tiket->nomor_tiket,
                'email' => self::maskEmail($email),
                'error' => $e->getMessage(),
            ]);
        }
    }

    public function sendStatusRefund(Pemesanan $pemesanan, string $outcome, string $catatan = ''): void
    {
        $pemesanan->loadMissing(['pengunjung', 'jadwal.paketWisataWithTrashed']);
        $email = trim($pemesanan->snapshotEmail());
        if ($email === '') {
            return;
        }

        try {
            Mail::to($email)->queue(new StatusRefundMail($pemesanan, $outcome, $catatan));
        } catch (Throwable $e) {
            Log::warning('Gagal mengirim email status refund.', [
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'outcome' => $outcome,
                'email' => self::maskEmail($email),
                'error' => $e->getMessage(),
            ]);
        }
    }

    public function kirimTiketDigunakan(Tiket $tiket, ?DateTimeInterface $waktuCheckinAt = null): void
    {
        $tiket->loadMissing(['pemesanan.pengunjung', 'pemesanan.jadwal.paketWisataWithTrashed']);
        $pemesanan = $tiket->pemesanan;
        $email = trim($pemesanan ? $pemesanan->snapshotEmail() : '');
        if ($email === '') {
            return;
        }

        try {
            Mail::to($email)->queue(new TiketDigunakanMail($tiket, $waktuCheckinAt));
        } catch (Throwable $e) {
            Log::warning('Gagal mengirim email konfirmasi check-in tiket.', [
                'id_tiket' => $tiket->id_tiket,
                'nomor_tiket' => $tiket->nomor_tiket,
                'email' => self::maskEmail($email),
                'error' => $e->getMessage(),
            ]);
        }
    }
}
