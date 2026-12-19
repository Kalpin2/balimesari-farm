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
        [$admin, $jadwal, , $pembayaran] = $this->seedScenario();
        $jadwal->update(['tanggal' => now()->timezone('Asia/Makassar')->toDateString()]);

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

    public function test_admin_scan_endpoint_handles_qr_hash_ticket_number_booking_code_and_errors(): void
    {
        [$admin, $jadwal, $pemesanan1, $pembayaran1] = $this->seedScenario();
        $jadwal->update(['tanggal' => now()->timezone('Asia/Makassar')->toDateString()]);
        $pemesanan1->update(['status' => 'lunas']);
        $pembayaran1->update(['status' => 'verified']);

        $tiket1 = Tiket::create([
            'id_pemesanan' => $pemesanan1->id_pemesanan,
            'nomor_tiket' => 'TKT-0001',
            'kode_qr' => 'hash-qr-unik-0001',
            'status' => 'aktif',
        ]);

        // 0. Unauthenticated guest -> 401
        $this->postJson('/admin/tiket/scan', ['qr_payload' => 'hash-qr-unik-0001'])
            ->assertUnauthorized();

        // 1. Success via QR hash token -> 200
        $this->actingAs($admin, 'admin')
            ->postJson('/admin/tiket/scan', ['qr_payload' => 'hash-qr-unik-0001'])
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('tiket.nomor_tiket', 'TKT-0001')
            ->assertJsonPath('tiket.status', 'digunakan')
            ->assertJsonPath('tiket.pemesan', 'Dewi Lestari');

        $this->assertSame('digunakan', $tiket1->fresh()->status);

        // 2. Double-scan on already used ticket -> 409
        $this->actingAs($admin, 'admin')
            ->postJson('/admin/tiket/scan', ['qr_payload' => 'hash-qr-unik-0001'])
            ->assertStatus(409)
            ->assertJsonPath('status', 'digunakan')
            ->assertJsonPath('tiket.pemesan', 'Dewi Lestari');

        // 3. Success via ticket number (case-insensitive) -> 200
        $pemesanan2 = Pemesanan::create([
            'id_pengunjung' => $pemesanan1->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 2,
            'total_biaya' => 70000,
            'status' => 'lunas',
        ]);
        $tiket2 = Tiket::create([
            'id_pemesanan' => $pemesanan2->id_pemesanan,
            'nomor_tiket' => 'TKT-0002',
            'kode_qr' => 'hash-qr-unik-0002',
            'status' => 'aktif',
        ]);

        $this->actingAs($admin, 'admin')
            ->postJson('/admin/tiket/scan', ['qr_payload' => 'tkt-0002'])
            ->assertOk()
            ->assertJsonPath('tiket.nomor_tiket', 'TKT-0002');
        $this->assertSame('digunakan', $tiket2->fresh()->status);

        // 4. Success via booking code (BMF-XXX) -> 200
        $pemesanan3 = Pemesanan::create([
            'id_pengunjung' => $pemesanan1->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 1,
            'total_biaya' => 35000,
            'status' => 'lunas',
        ]);
        $tiket3 = Tiket::create([
            'id_pemesanan' => $pemesanan3->id_pemesanan,
            'nomor_tiket' => 'TKT-0003',
            'kode_qr' => 'hash-qr-unik-0003',
            'status' => 'aktif',
        ]);

        $this->actingAs($admin, 'admin')
            ->postJson('/admin/tiket/scan', ['qr_payload' => $pemesanan3->kode_booking])
            ->assertOk()
            ->assertJsonPath('tiket.nomor_tiket', 'TKT-0003');
        $this->assertSame('digunakan', $tiket3->fresh()->status);

        // 5. Cancelled ticket -> 422
        $pemesanan4 = Pemesanan::create([
            'id_pengunjung' => $pemesanan1->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 1,
            'total_biaya' => 35000,
            'status' => 'batal',
        ]);
        Tiket::create([
            'id_pemesanan' => $pemesanan4->id_pemesanan,
            'nomor_tiket' => 'TKT-0004',
            'kode_qr' => 'hash-qr-batal-0004',
            'status' => 'batal',
        ]);

        $this->actingAs($admin, 'admin')
            ->postJson('/admin/tiket/scan', ['qr_payload' => 'hash-qr-batal-0004'])
            ->assertStatus(422)
            ->assertJsonPath('status', 'batal');

        // 6. Unknown payload -> 404
        $this->actingAs($admin, 'admin')
            ->postJson('/admin/tiket/scan', ['qr_payload' => 'TKT-9999-TIDAK-ADA'])
            ->assertStatus(404)
            ->assertJsonPath('status', 'not_found');
    }
}
