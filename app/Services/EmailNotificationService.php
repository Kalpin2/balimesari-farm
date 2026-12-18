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
    public function __construct(private readonly QrCodePngGenerator $qrGenerator) {}

    public function sendReservasiDibuat(Pemesanan $pemesanan): void
    {
        $pemesanan->loadMissing(['pengunjung', 'jadwal.paketWisata']);
        $email = trim((string) ($pemesanan->pengunjung?->email ?? ''));
        if ($email === '') {
            return;
        }

        try {
            Mail::to($email)->send(new ReservasiDibuatMail($pemesanan));
        } catch (Throwable $e) {
            Log::warning('Gagal mengirim email reservasi dibuat.', [
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'email' => $email,
                'error' => $e->getMessage(),
            ]);
        }
    }

    public function sendPembayaranLunasEtiket(Pemesanan $pemesanan, Tiket $tiket): void
    {
        $pemesanan->loadMissing(['pengunjung', 'jadwal.paketWisata']);
        $email = trim((string) ($pemesanan->pengunjung?->email ?? ''));
        if ($email === '') {
            return;
        }

        try {
            $qrPngBinary = $this->qrGenerator->generate((string) $tiket->kode_qr);
            Mail::to($email)->send(new PembayaranLunasEtiketMail($pemesanan, $tiket, $qrPngBinary));
        } catch (Throwable $e) {
            Log::warning('Gagal mengirim email e-tiket pembayaran lunas.', [
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'nomor_tiket' => $tiket->nomor_tiket,
                'email' => $email,
                'error' => $e->getMessage(),
            ]);
        }
    }

    public function sendStatusRefund(Pemesanan $pemesanan, string $outcome, string $catatan = ''): void
    {
        $pemesanan->loadMissing(['pengunjung', 'jadwal.paketWisata']);
        $email = trim((string) ($pemesanan->pengunjung?->email ?? ''));
        if ($email === '') {
            return;
        }

        try {
            Mail::to($email)->send(new StatusRefundMail($pemesanan, $outcome, $catatan));
        } catch (Throwable $e) {
            Log::warning('Gagal mengirim email status refund.', [
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'outcome' => $outcome,
                'email' => $email,
                'error' => $e->getMessage(),
            ]);
        }
    }

    public function kirimTiketDigunakan(Tiket $tiket, ?DateTimeInterface $waktuCheckinAt = null): void
    {
        $tiket->loadMissing(['pemesanan.pengunjung', 'pemesanan.jadwal.paketWisata']);
        $pemesanan = $tiket->pemesanan;
        $email = trim((string) ($pemesanan?->pengunjung?->email ?? ''));
        if ($email === '') {
            return;
        }

        try {
            Mail::to($email)->send(new TiketDigunakanMail($tiket, $waktuCheckinAt));
        } catch (Throwable $e) {
            Log::warning('Gagal mengirim email konfirmasi check-in tiket.', [
                'id_tiket' => $tiket->id_tiket,
                'nomor_tiket' => $tiket->nomor_tiket,
                'email' => $email,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
