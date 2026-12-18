<?php

namespace App\Mail;

use App\Models\Pemesanan;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class StatusRefundMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public string $kodeBooking;

    public string $namaPemesan;

    public string $namaPaket;

    public string $totalTagihan;

    public string $urlCek;

    public bool $disetujui;

    public function __construct(
        public readonly Pemesanan $pemesanan,
        public readonly string $outcome, // 'approved' | 'rejected'
        public readonly string $catatan = ''
    ) {
        $pemesanan->loadMissing(['pengunjung', 'jadwal.paketWisata']);
        $paket = $pemesanan->jadwal?->paketWisata;

        $this->disetujui = $outcome === 'approved';
        $this->kodeBooking = $pemesanan->kode_booking;
        $this->namaPemesan = (string) ($pemesanan->pengunjung?->nama ?? 'Pengunjung');
        $this->namaPaket = (string) ($paket?->nama_paket ?? 'Paket Wisata Bali Mesari Farm');
        $this->totalTagihan = 'Rp '.number_format((float) $pemesanan->total_biaya, 0, ',', '.');
        $this->urlCek = route('cek', ['kode' => $this->kodeBooking]);
    }

    public function envelope(): Envelope
    {
        $statusText = $this->disetujui ? 'Refund Disetujui' : 'Pengajuan Refund Ditolak';

        return new Envelope(
            subject: "{$statusText} ({$this->kodeBooking}) | Bali Mesari Farm",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.status-refund',
        );
    }
}
