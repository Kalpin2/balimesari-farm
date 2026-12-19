<?php

namespace App\Mail;

use App\Models\LogNotifikasi;
use App\Models\Pemesanan;
use App\Models\Tiket;
use App\Services\QrCodePngGenerator;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class PembayaranLunasEtiketMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [10, 60, 180];

    public int $timeout = 30;

    public bool $deleteWhenMissingModels = true;

    public ?int $idPemesanan = null;

    public string $kodeBooking;

    public string $nomorTiket;

    public string $namaPemesan;

    public string $namaPaket;

    public string $tanggalKunjungan;

    public string $sesiJam;

    public int $jumlahPengunjung;

    public string $totalTagihan;

    public string $urlTiket;

    public string $kodeQr;

    public function __construct(
        public readonly Pemesanan $pemesanan,
        public readonly Tiket $tiket
    ) {
        $pemesanan->loadMissing(['pengunjung', 'jadwal.paketWisataWithTrashed']);

        $this->idPemesanan = (int) $pemesanan->id_pemesanan;
        $this->kodeBooking = $pemesanan->kode_booking;
        $this->nomorTiket = $this->kodeBooking;
        $this->namaPemesan = $pemesanan->snapshotNamaPengunjung() ?: 'Pengunjung';
        $this->namaPaket = $pemesanan->snapshotNamaPaket() ?: 'Paket Wisata Bali Mesari Farm';
        $this->tanggalKunjungan = $pemesanan->snapshotTanggalKunjungan() ?: '-';
        $jamMulai = $pemesanan->snapshotJamMulai();
        $jamSelesai = $pemesanan->snapshotJamSelesai();
        $this->sesiJam = ($jamMulai !== '' && $jamSelesai !== '')
            ? "{$jamMulai}–{$jamSelesai}"
            : '-';
        $this->jumlahPengunjung = (int) $pemesanan->jumlah_pengunjung;
        $this->totalTagihan = 'Rp '.number_format((float) $pemesanan->total_biaya, 0, ',', '.');
        $this->urlTiket = route('tiket.show', ['kode' => $this->kodeBooking]);
        $this->kodeQr = (string) $tiket->kode_qr;
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "E-Tiket {$this->kodeBooking} — Pembayaran Lunas | Bali Mesari Farm",
        );
    }

    public function content(): Content
    {
        // P1: Generate QR PNG at send time instead of serializing binary into the queue payload.
        $qrPngBinary = $this->kodeQr !== ''
            ? app(QrCodePngGenerator::class)->generate($this->kodeQr)
            : '';

        return new Content(
            view: 'emails.pembayaran-lunas-etiket',
            with: [
                'qrPngBinary' => $qrPngBinary,
            ],
        );
    }

    public function failed(Throwable $exception): void
    {
        try {
            Log::error('Gagal permanen mengirim email e-tiket pembayaran lunas.', [
                'mailable' => static::class,
                'id_pemesanan' => $this->idPemesanan,
                'kode_booking' => $this->kodeBooking,
                'error' => $exception->getMessage(),
            ]);

            if ($this->idPemesanan !== null) {
                LogNotifikasi::create([
                    'id_pemesanan' => $this->idPemesanan,
                    'id_admin' => null,
                    'jenis' => 'email_gagal',
                    'isi_pesan' => "Pengiriman email e-tiket ({$this->kodeBooking}) gagal permanen: ".Str::limit($exception->getMessage(), 220),
                    'waktu_kirim' => now()->timezone('Asia/Makassar'),
                ]);
            }
        } catch (Throwable) {
            // Never throw inside failed() hook.
        }
    }
}
