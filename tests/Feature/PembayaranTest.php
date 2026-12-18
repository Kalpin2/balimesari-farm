<?php

namespace Tests\Feature;

use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PembayaranTest extends TestCase
{
    use RefreshDatabase;

    private function createBooking(string $status = 'menunggu', int $total = 70000): Pemesanan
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
            'sisa_kuota' => 13,
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Rani Sari',
            'no_hp' => '081234567890',
            'email' => 'rani@contoh.id',
            'instansi' => 'Keluarga Rani',
        ]);

        return Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 2,
            'total_biaya' => $total,
            'status' => $status,
        ]);
    }

    public function test_pembayaran_hides_pii_without_verification_and_unlocks_with_matching_email(): void
    {
        $pemesanan = $this->createBooking();
        $kode = $pemesanan->kode_booking;

        $this->get("/pembayaran/{$kode}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Reservasi/Pembayaran')
                ->where('needsVerification', true)
                ->where('pesanan', null)
            );

        // GET ?email= must NOT verify (S9).
        $this->get("/pembayaran/{$kode}?email=rani@contoh.id")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('needsVerification', true)
                ->where('pesanan', null)
            );

        $this->from("/pembayaran/{$kode}")
            ->post("/pembayaran/{$kode}/verifikasi", ['email' => 'salah@contoh.id'])
            ->assertRedirect("/pembayaran/{$kode}")
            ->assertSessionHasErrors('email');

        $this->post("/pembayaran/{$kode}/verifikasi", ['email' => 'rani@contoh.id'])
            ->assertRedirect("/pembayaran/{$kode}");

        $this->get("/pembayaran/{$kode}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('needsVerification', false)
                ->where('pesanan.kode', $kode)
                ->where('pesanan.pemesan', 'Rani Sari')
                ->where('pesanan.total_biaya', 70000)
            );
    }

    public function test_upload_bukti_stores_on_private_local_disk_with_random_name_and_server_amount(): void
    {
        Storage::fake('local');
        $pemesanan = $this->createBooking(total: 70000);
        $kode = $pemesanan->kode_booking;
        $file = UploadedFile::fake()->image('struk-rahasia.jpg', 600, 800);

        $this->post("/pembayaran/{$kode}", [
            'email' => 'RANI@CONTOH.ID',
            'metode' => 'transfer',
            'bukti_bayar' => $file,
            'jumlah_bayar' => 1, // Manipulasi client harus diabaikan
            'status' => 'verified', // Manipulasi client harus diabaikan
            'idempotency_key' => (string) Str::uuid(),
        ])->assertRedirect("/pembayaran/{$kode}");

        $pembayaran = Pembayaran::where('id_pemesanan', $pemesanan->id_pemesanan)->firstOrFail();
        $this->assertSame('transfer', $pembayaran->metode);
        $this->assertSame('70000.00', (string) $pembayaran->jumlah_bayar);
        $this->assertSame('menunggu', $pembayaran->status);
        $this->assertStringStartsWith('bukti-bayar/', $pembayaran->bukti_bayar);
        $this->assertStringNotContainsString('struk-rahasia', $pembayaran->bukti_bayar);
        Storage::disk('local')->assertExists($pembayaran->bukti_bayar);
    }

    public function test_upload_rejects_mismatched_email_invalid_file_and_double_pay(): void
    {
        Storage::fake('local');
        $pemesanan = $this->createBooking();
        $kode = $pemesanan->kode_booking;

        $this->from("/pembayaran/{$kode}")
            ->post("/pembayaran/{$kode}", [
                'email' => 'hacker@contoh.id',
                'metode' => 'transfer',
                'bukti_bayar' => UploadedFile::fake()->image('bukti.jpg'),
            ])
            ->assertRedirect("/pembayaran/{$kode}")
            ->assertSessionHasErrors('email');

        $this->from("/pembayaran/{$kode}")
            ->post("/pembayaran/{$kode}", [
                'email' => 'rani@contoh.id',
                'metode' => 'qris',
                'bukti_bayar' => UploadedFile::fake()->create('exploit.php', 10, 'application/x-php'),
            ])
            ->assertRedirect("/pembayaran/{$kode}")
            ->assertSessionHasErrors('bukti_bayar');

        $pemesanan->update(['status' => 'lunas']);

        $this->from("/pembayaran/{$kode}")
            ->post("/pembayaran/{$kode}", [
                'email' => 'rani@contoh.id',
                'metode' => 'transfer',
                'bukti_bayar' => UploadedFile::fake()->image('ulang.jpg'),
            ])
            ->assertRedirect("/pembayaran/{$kode}")
            ->assertSessionHasErrors('pembayaran');

        $this->assertSame(0, Pembayaran::count());
    }

    public function test_unknown_booking_code_returns_uniform_verification_for_guest(): void
    {
        $this->get('/pembayaran/BMF-999')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('needsVerification', true)
                ->where('pesanan', null)
            );
    }
}
