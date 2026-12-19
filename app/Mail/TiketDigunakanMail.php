<?php

namespace App\Mail;

use App\Models\LogNotifikasi;
use App\Models\Tiket;
use Carbon\Carbon;
use DateTimeInterface;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class TiketDigunakanMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [10, 60, 180];

    public int $timeout = 30;

    public bool $deleteWhenMissingModels = true;

    public ?int $idPemesanan = null;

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
        $tiket->loadMissing(['pemesanan.pengunjung', 'pemesanan.jadwal.paketWisataWithTrashed']);
        $pemesanan = $tiket->pemesanan;

        $this->idPemesanan = $pemesanan ? (int) $pemesanan->id_pemesanan : null;
        $this->kodeBooking = $pemesanan ? $pemesanan->kode_booking : (string) $tiket->nomor_tiket;
        $this->nomorTiket = $this->kodeBooking;
        $this->namaPemesan = $pemesanan ? ($pemesanan->snapshotNamaPengunjung() ?: 'Pengunjung') : 'Pengunjung';
        $this->namaPaket = $pemesanan ? ($pemesanan->snapshotNamaPaket() ?: 'Paket Wisata Bali Mesari Farm') : 'Paket Wisata Bali Mesari Farm';
        $this->jumlahPengunjung = (int) ($pemesanan?->jumlah_pengunjung ?? 1);
        $this->tanggalKunjungan = $pemesanan ? ($pemesanan->snapshotTanggalKunjungan() ?: '-') : '-';
        $jamMulai = $pemesanan ? $pemesanan->snapshotJamMulai() : '';
        $jamSelesai = $pemesanan ? $pemesanan->snapshotJamSelesai() : '';
        $this->sesiJam = ($jamMulai !== '' && $jamSelesai !== '')
            ? "{$jamMulai}–{$jamSelesai}"
            : '-';

        $checkinCarbon = $waktuCheckinAt
            ? Carbon::instance($waktuCheckinAt)
            : now();
        $this->waktuCheckin = $checkinCarbon
            ->timezone('Asia/Makassar')
            ->translatedFormat('d M Y, H:i').' WITA';

        $this->urlUlasan = route('ulasan.create', ['kode' => $this->kodeBooking]);
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Check-in Berhasil: {$this->kodeBooking} | Bali Mesari Farm",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.tiket-digunakan',
        );
    }

    public function failed(Throwable $exception): void
    {
        try {
            Log::error('Gagal permanen mengirim email konfirmasi check-in tiket.', [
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
                    'isi_pesan' => "Pengiriman email check-in tiket ({$this->kodeBooking}) gagal permanen: ".Str::limit($exception->getMessage(), 220),
                    'waktu_kirim' => now()->timezone('Asia/Makassar'),
                ]);
            }
        } catch (Throwable) {
            // Never throw inside failed() hook.
        }
    }
}
