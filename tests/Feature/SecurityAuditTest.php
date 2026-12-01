<?php

namespace Tests\Feature;

use App\Http\Controllers\Admin\AdminLaporanController;
use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SecurityAuditTest extends TestCase
{
    use RefreshDatabase;

    private function seedBooking(): array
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
            'kuota' => 20,
            'sisa_kuota' => 20,
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Tester Keamanan',
            'no_hp' => '081211112222',
            'email' => 'tester@contoh.id',
            'instansi' => 'QA',
        ]);

        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 2,
            'total_biaya' => 70000,
            'status' => 'menunggu',
        ]);

        return [$paket, $jadwal, $pengunjung, $pemesanan];
    }

    public function test_double_submit_without_idempotency_key_is_deduplicated(): void
    {
        [, $jadwal] = $this->seedBooking();

        $payload = [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 2,
            'nama' => 'Anti Dobel',
            'no_hp' => '081233334444',
            'email' => 'antidobel@contoh.id',
            'instansi' => 'Bali QA',
            'setuju' => true,
        ];

        $r1 = $this->post('/reservasi', $payload);
        $r2 = $this->post('/reservasi', $payload);

        $r1->assertRedirect();
        $r2->assertRedirect($r1->headers->get('Location'));

        $this->assertSame(2, Pemesanan::count()); // 1 seeded + 1 created
        $jadwal->refresh();
        $this->assertSame(18, (int) $jadwal->sisa_kuota);
    }

    public function test_pembayaran_and_tiket_show_enforce_rate_limit_without_locking_admin_login(): void
    {
        [, , , $pemesanan] = $this->seedBooking();
        $kode = $pemesanan->kode_booking;

        for ($i = 0; $i < 15; $i++) {
            $this->get("/pembayaran/{$kode}?email=tebak{$i}@contoh.id")->assertOk();
        }
        $this->get("/pembayaran/{$kode}?email=tebak16@contoh.id")->assertStatus(429);

        for ($i = 0; $i < 15; $i++) {
            $this->get("/tiket/{$kode}?email=tebak{$i}@contoh.id")->assertOk();
        }
        $this->get("/tiket/{$kode}?email=tebak16@contoh.id")->assertStatus(429);

        // Admin login uses isolated 'admin-login' throttle bucket and must NOT be locked out.
        $admin = Admin::create([
            'nama' => 'Admin QA',
            'username' => 'admin_qa',
            'password' => 'rahasia123',
            'role' => 'superadmin',
        ]);

        $this->post('/admin/login', [
            'username' => $admin->username,
            'password' => 'rahasia123',
        ])->assertRedirect('/admin/dashboard');
    }

    public function test_admin_bukti_response_includes_nosniff_and_sandbox_csp(): void
    {
        Storage::fake('local');
        [, , , $pemesanan] = $this->seedBooking();

        $path = UploadedFile::fake()->image('bukti.png')->storeAs('bukti-bayar', 'qa-bukti.png', 'local');
        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'transfer',
            'jumlah_bayar' => 70000,
            'waktu_bayar' => now(),
            'bukti_bayar' => $path,
            'status' => 'menunggu',
        ]);

        $admin = Admin::create([
            'nama' => 'Admin Bukti',
            'username' => 'admin_bukti',
            'password' => 'rahasia123',
            'role' => 'admin',
        ]);

        $response = $this->actingAs($admin, 'admin')
            ->get("/admin/pembayaran/{$pembayaran->id_pembayaran}/bukti");

        $response->assertOk();
        $response->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertStringContainsString('sandbox', (string) $response->headers->get('Content-Security-Policy'));
    }

    public function test_csv_sanitizer_neutralizes_whitespace_and_control_prefixed_formulas(): void
    {
        $this->assertSame("' =SUM(1+1)", AdminLaporanController::sanitizeCsvCell(' =SUM(1+1)'));
        $this->assertSame("'\n+1+1", AdminLaporanController::sanitizeCsvCell("\n+1+1"));
        $this->assertSame("'\x00@CMD", AdminLaporanController::sanitizeCsvCell("\x00@CMD"));
        $this->assertSame("'\t=1+1", AdminLaporanController::sanitizeCsvCell("\t=1+1"));
        $this->assertSame('Keluarga Made', AdminLaporanController::sanitizeCsvCell('Keluarga Made'));
    }

    public function test_ulasan_strips_html_xss_tags(): void
    {
        [, , $pengunjung, $pemesanan] = $this->seedBooking();
        $pemesanan->update(['status' => 'lunas']);
        $tiket = Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => 'TKT-0099',
            'kode_qr' => 'qr-token-xss-test',
            'status' => 'digunakan',
        ]);

        $this->post('/ulasan', [
            'kode' => $tiket->nomor_tiket,
            'email' => $pengunjung->email,
            'rating' => 5,
            'komentar' => '<script>alert(1)</script>Kebun anggur sangat bersih dan rapi.',
        ])->assertRedirect('/ulasan');

        $this->assertDatabaseHas('log_notifikasi', [
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'jenis' => 'ulasan_pengunjung',
        ]);

        $home = $this->get('/')->assertOk();
        $this->assertStringNotContainsString('<script>', $home->getContent());
    }

    public function test_ulasan_lookup_rate_limit_and_post_verification_and_legal_pages(): void
    {
        [, , $pengunjung, $pemesanan] = $this->seedBooking();
        $kode = $pemesanan->kode_booking;

        $this->get('/kebijakan-privasi')->assertOk();
        $this->get('/syarat-ketentuan')->assertOk();

        // POST ownership verification works cleanly without exposing email in query string.
        $this->post("/pembayaran/{$kode}/verifikasi", ['email' => $pengunjung->email])
            ->assertRedirect("/pembayaran/{$kode}");

        $this->get("/pembayaran/{$kode}")->assertOk();

        // Rate limit on GET /ulasan lookup queries (F-04 closure) without blocking normal GET /ulasan.
        $this->get('/ulasan')->assertOk();

        for ($i = 0; $i < 15; $i++) {
            $this->get("/ulasan?kode={$kode}&email=tebak{$i}@contoh.id")->assertOk();
        }
        $this->get("/ulasan?kode={$kode}&email=tebak16@contoh.id")->assertStatus(429);
    }
}
