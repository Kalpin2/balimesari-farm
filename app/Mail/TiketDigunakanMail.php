<?php

namespace App\Mail;

use App\Models\Tiket;
use Carbon\Carbon;
use DateTimeInterface;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class TiketDigunakanMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public string $nomorTiket;

    public string $kodeBooking;

    public string $namaPemesan;

    public string $namaPaket;

    public int $jumlahPengunjung;

    public string $tanggalKunjungan;

    public string $sesiJam;

    public string $waktuCheckin;

    public string $urlUlasan;

    public function __construct(
        public readonly Tiket $tiket,
        ?DateTimeInterface $waktuCheckinAt = null
    ) {
        $tiket->loadMissing(['pemesanan.pengunjung', 'pemesanan.jadwal.paketWisata']);
        $pemesanan = $tiket->pemesanan;
        $jadwal = $pemesanan?->jadwal;
        $paket = $jadwal?->paketWisata;

        $this->nomorTiket = (string) $tiket->nomor_tiket;
        $this->kodeBooking = $pemesanan ? $pemesanan->kode_booking : '-';
        $this->namaPemesan = (string) ($pemesanan?->pengunjung?->nama ?? 'Pengunjung');
        $this->namaPaket = (string) ($paket?->nama_paket ?? 'Paket Wisata Bali Mesari Farm');
        $this->jumlahPengunjung = (int) ($pemesanan?->jumlah_pengunjung ?? 1);
        $this->tanggalKunjungan = $jadwal ? substr((string) $jadwal->tanggal, 0, 10) : '-';
        $this->sesiJam = $jadwal
            ? $jadwal->formattedJamMulai().'–'.$jadwal->formattedJamSelesai()
            : '-';

        $checkinCarbon = $waktuCheckinAt
            ? Carbon::instance($waktuCheckinAt)
            : now();
        $this->waktuCheckin = $checkinCarbon
            ->timezone('Asia/Makassar')
            ->translatedFormat('d M Y, H:i').' WITA';

        $this->urlUlasan = route('ulasan.create', ['kode' => $this->nomorTiket]);
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Check-in Berhasil: Tiket {$this->nomorTiket} ({$this->kodeBooking}) | Bali Mesari Farm",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.tiket-digunakan',
        );
    }
}
