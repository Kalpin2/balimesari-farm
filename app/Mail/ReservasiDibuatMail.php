<?php

namespace App\Mail;

use App\Models\Pemesanan;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ReservasiDibuatMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public string $kodeBooking;

    public string $namaPemesan;

    public string $namaPaket;

    public string $tanggalKunjungan;

    public string $sesiJam;

    public int $jumlahPengunjung;

    public string $totalTagihan;

    public string $urlPembayaran;

    public function __construct(public readonly Pemesanan $pemesanan)
    {
        $pemesanan->loadMissing(['pengunjung', 'jadwal.paketWisata']);
        $jadwal = $pemesanan->jadwal;
        $paket = $jadwal?->paketWisata;

        $this->kodeBooking = $pemesanan->kode_booking;
        $this->namaPemesan = (string) ($pemesanan->pengunjung?->nama ?? 'Pengunjung');
        $this->namaPaket = (string) ($paket?->nama_paket ?? 'Paket Wisata Bali Mesari Farm');
        $this->tanggalKunjungan = $jadwal ? substr((string) $jadwal->tanggal, 0, 10) : '-';
        $this->sesiJam = $jadwal
            ? $jadwal->formattedJamMulai().'–'.$jadwal->formattedJamSelesai()
            : '-';
        $this->jumlahPengunjung = (int) $pemesanan->jumlah_pengunjung;
        $this->totalTagihan = 'Rp '.number_format((float) $pemesanan->total_biaya, 0, ',', '.');
        $this->urlPembayaran = route('pembayaran.kode', ['kode' => $this->kodeBooking]);
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Reservasi {$this->kodeBooking} Dibuat — Selesaikan Pembayaran | Bali Mesari Farm",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.reservasi-dibuat',
        );
    }
}
