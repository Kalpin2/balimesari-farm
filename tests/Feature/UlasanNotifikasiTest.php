<?php

namespace Tests\Feature;

use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\PaketWisata;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class UlasanNotifikasiTest extends TestCase
{
    use RefreshDatabase;

    private function seedBooking(string $pemesananStatus = 'lunas', string $tiketStatus = 'digunakan'): array
    {
        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur kebun anggur.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDay()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 15,
            'sisa_kuota' => 12,
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Komang Ayu',
            'no_hp' => '081266667777',
            'email' => 'ayu@contoh.id',
            'instansi' => null,
        ]);

        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 3,
            'total_biaya' => 105000,
            'status' => $pemesananStatus,
        ]);

        $tiket = Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => 'TKT-' . str_pad((string) $pemesanan->id_pemesanan, 4, '0', STR_PAD_LEFT),
            'kode_qr' => 'qr-ayu-001',
            'status' => $tiketStatus,
        ]);

        return [$pemesanan, $tiket];
    }

    public function test_verified_visitor_with_used_ticket_can_submit_sanitized_review_once_and_shows_on_home(): void
    {
        [$pemesanan, $tiket] = $this->seedBooking('lunas', 'digunakan');

        $this->post('/ulasan', [
            'kode' => $tiket->nomor_tiket,
            'email' => 'AYU@CONTOH.ID',
            'rating' => 5,
            'komentar' => '<script>alert(1)</script>Kebun anggurnya sangat bersih dan pemandu ramah sekali.',
        ])->assertRedirect('/ulasan');

        $this->assertSame(1, LogNotifikasi::where('jenis', 'ulasan_pengunjung')->count());

        $log = LogNotifikasi::where('jenis', 'ulasan_pengunjung')->firstOrFail();
        $decoded = json_decode((string) $log->isi_pesan, true);
        $this->assertStringNotContainsString('<script>', $decoded['komentar']);
        $this->assertSame('Komang Ayu', $decoded['nama']);
        $this->assertSame(5, $decoded['rating']);

        // Kirim ulang kedua kalinya harus ditolak (anti-spam/idempoten per booking).
        $this->from('/ulasan')
            ->post('/ulasan', [
                'kode' => $pemesanan->kode_booking,
                'email' => 'ayu@contoh.id',
                'rating' => 4,
                'komentar' => 'Mencoba kirim ulasan ganda untuk kunjungan yang sama.',
            ])
            ->assertRedirect('/ulasan')
            ->assertSessionHasErrors('komentar');

        $this->assertSame(1, LogNotifikasi::where('jenis', 'ulasan_pengunjung')->count());

        // Ulasan tampil di landing page tanpa membocorkan email/no_hp.
        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Home')
                ->has('ulasanList', 1)
                ->where('ulasanList.0.nama', 'Komang Ayu')
                ->where('ulasanList.0.paket', 'Wisata Anggur')
                ->where('ulasanList.0.rating', 5)
                ->missing('ulasanList.0.email')
                ->missing('ulasanList.0.no_hp')
            );
    }

    public function test_rejects_review_when_ticket_not_used_or_email_mismatched(): void
    {
        [, $tiketAktif] = $this->seedBooking('lunas', 'aktif');

        $this->from('/ulasan')
            ->post('/ulasan', [
                'kode' => $tiketAktif->nomor_tiket,
                'email' => 'salah@contoh.id',
                'rating' => 5,
                'komentar' => 'Email tidak cocok sehingga wajib ditolak server.',
            ])
            ->assertRedirect('/ulasan')
            ->assertSessionHasErrors('kode');

        $this->from('/ulasan')
            ->post('/ulasan', [
                'kode' => $tiketAktif->nomor_tiket,
                'email' => 'ayu@contoh.id',
                'rating' => 5,
                'komentar' => 'Tiket masih aktif belum cek-in jadi wajib ditolak.',
            ])
            ->assertRedirect('/ulasan')
            ->assertSessionHasErrors('kode');

        $this->assertSame(0, LogNotifikasi::count());
    }
}
