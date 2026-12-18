<?php

namespace App\Mail;

use App\Models\Pemesanan;
use App\Models\Tiket;
use App\Services\QrCodePngGenerator;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PembayaranLunasEtiketMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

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
        $pemesanan->loadMissing(['pengunjung', 'jadwal.paketWisata']);
        $jadwal = $pemesanan->jadwal;
        $paket = $jadwal?->paketWisata;

        $this->kodeBooking = $pemesanan->kode_booking;
        $this->nomorTiket = (string) $tiket->nomor_tiket;
        $this->namaPemesan = (string) ($pemesanan->pengunjung?->nama ?? 'Pengunjung');
        $this->namaPaket = (string) ($paket?->nama_paket ?? 'Paket Wisata Bali Mesari Farm');
        $this->tanggalKunjungan = $jadwal ? substr((string) $jadwal->tanggal, 0, 10) : '-';
        $this->sesiJam = $jadwal
            ? $jadwal->formattedJamMulai().'–'.$jadwal->formattedJamSelesai()
            : '-';
        $this->jumlahPengunjung = (int) $pemesanan->jumlah_pengunjung;
        $this->totalTagihan = 'Rp '.number_format((float) $pemesanan->total_biaya, 0, ',', '.');
        $this->urlTiket = route('tiket.show', ['kode' => $this->kodeBooking]);
        $this->kodeQr = (string) $tiket->kode_qr;
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "E-Tiket {$this->nomorTiket} ({$this->kodeBooking}) — Pembayaran Lunas | Bali Mesari Farm",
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
}
