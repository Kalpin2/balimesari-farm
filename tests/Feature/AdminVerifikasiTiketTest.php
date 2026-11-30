<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\PaketWisata;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdminVerifikasiTiketTest extends TestCase
{
    use RefreshDatabase;

    private function seedScenario(): array
    {
        $admin = Admin::create([
            'nama' => 'Admin Keuangan',
            'username' => 'admin_keu',
            'password' => 'secret123',
            'role' => 'admin',
        ]);

        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur anggur.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDay()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 15,
            'sisa_kuota' => 11, // 4 orang dipesan
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Dewi Lestari',
            'no_hp' => '081233334444',
            'email' => 'dewi@contoh.id',
            'instansi' => null,
        ]);

        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 4,
            'total_biaya' => 140000,
            'status' => 'menunggu',
        ]);

        Storage::fake('local');
        $path = UploadedFile::fake()->image('bukti.jpg')->storeAs('bukti-bayar', 'sample-bukti.jpg', 'local');

        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'transfer',
            'jumlah_bayar' => 140000,
            'waktu_bayar' => now(),
            'bukti_bayar' => $path,
            'status' => 'menunggu',
        ]);

        return [$admin, $jadwal, $pemesanan, $pembayaran];
    }

    public function test_guest_cannot_access_admin_pembayaran_bukti_or_tiket_actions(): void
    {
        [, , , $pembayaran] = $this->seedScenario();

        $this->get('/admin/pembayaran')->assertRedirect('/admin/login');
        $this->get("/admin/pembayaran/{$pembayaran->id_pembayaran}/bukti")->assertRedirect('/admin/login');
        $this->post("/admin/pembayaran/{$pembayaran->id_pembayaran}/verify")->assertRedirect('/admin/login');
        $this->post("/admin/pembayaran/{$pembayaran->id_pembayaran}/reject")->assertRedirect('/admin/login');
        $this->get('/admin/tiket')->assertRedirect('/admin/login');
    }

    public function test_admin_verify_is_idempotent_and_issues_single_ticket_and_log(): void
    {
        [$admin, , $pemesanan, $pembayaran] = $this->seedScenario();

        $this->actingAs($admin, 'admin')
            ->get("/admin/pembayaran/{$pembayaran->id_pembayaran}/bukti")
            ->assertOk();

        $this->actingAs($admin, 'admin')
            ->post("/admin/pembayaran/{$pembayaran->id_pembayaran}/verify")
            ->assertRedirect('/admin/pembayaran');

        // Panggil verifikasi kedua kali: harus idempoten (tidak duplikasi tiket / log).
        $this->actingAs($admin, 'admin')
            ->post("/admin/pembayaran/{$pembayaran->id_pembayaran}/verify")
            ->assertRedirect('/admin/pembayaran');

        $pembayaran->refresh();
        $pemesanan->refresh();

        $this->assertSame('verified', $pembayaran->status);
        $this->assertSame('lunas', $pemesanan->status);
        $this->assertSame(1, Tiket::count());
        $this->assertSame(1, LogNotifikasi::where('jenis', 'verifikasi_pembayaran')->count());

        $tiket = Tiket::firstOrFail();
        $this->assertSame('aktif', $tiket->status);

        // Tidak boleh ditolak setelah terverifikasi.
        $this->actingAs($admin, 'admin')
            ->from('/admin/pembayaran')
            ->post("/admin/pembayaran/{$pembayaran->id_pembayaran}/reject")
            ->assertRedirect('/admin/pembayaran')
            ->assertSessionHasErrors('pembayaran');
    }

    public function test_admin_reject_restores_quota_once_and_prevents_subsequent_verify(): void
    {
        [$admin, $jadwal, $pemesanan, $pembayaran] = $this->seedScenario();

        $this->actingAs($admin, 'admin')
            ->post("/admin/pembayaran/{$pembayaran->id_pembayaran}/reject", ['alasan' => 'Nominal tidak sesuai'])
            ->assertRedirect('/admin/pembayaran');

        // Reject kedua kali harus idempoten (kuota tidak bertambah dua kali).
        $this->actingAs($admin, 'admin')
            ->post("/admin/pembayaran/{$pembayaran->id_pembayaran}/reject", ['alasan' => 'Nominal tidak sesuai'])
            ->assertRedirect('/admin/pembayaran');

        $pembayaran->refresh();
        $pemesanan->refresh();
        $jadwal->refresh();

        $this->assertSame('ditolak', $pembayaran->status);
        $this->assertSame('batal', $pemesanan->status);
        $this->assertSame(15, (int) $jadwal->sisa_kuota);
        $this->assertSame(0, Tiket::count());
        $this->assertSame(1, LogNotifikasi::where('jenis', 'penolakan_pembayaran')->count());

        $this->actingAs($admin, 'admin')
            ->from('/admin/pembayaran')
            ->post("/admin/pembayaran/{$pembayaran->id_pembayaran}/verify")
            ->assertRedirect('/admin/pembayaran')
            ->assertSessionHasErrors('pembayaran');
    }

    public function test_admin_can_checkin_ticket_and_blocks_invalid_transitions(): void
    {
        [$admin, , , $pembayaran] = $this->seedScenario();

        $this->actingAs($admin, 'admin')
            ->post("/admin/pembayaran/{$pembayaran->id_pembayaran}/verify")
            ->assertRedirect('/admin/pembayaran');

        $tiket = Tiket::firstOrFail();

        $this->actingAs($admin, 'admin')
            ->patch("/admin/tiket/{$tiket->id_tiket}/status", ['status' => 'digunakan'])
            ->assertRedirect('/admin/tiket');

        $tiket->refresh();
        $this->assertSame('digunakan', $tiket->status);

        // Tiket yang sudah digunakan tidak boleh dibatalkan.
        $this->actingAs($admin, 'admin')
            ->from('/admin/tiket')
            ->patch("/admin/tiket/{$tiket->id_tiket}/status", ['status' => 'batal'])
            ->assertRedirect('/admin/tiket')
            ->assertSessionHasErrors('status');
    }
}
