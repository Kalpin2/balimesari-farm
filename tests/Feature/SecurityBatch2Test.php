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
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SecurityBatch2Test extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'app.url' => 'https://balimesarifarm.id',
            'midtrans.server_key' => 'SB-Mid-server-TEST-SECRET',
            'midtrans.client_key' => 'SB-Mid-client-TEST-PUBLIC',
            'midtrans.signature_secret_key' => 'SB-Mid-server-TEST-SECRET',
        ]);
    }

    private function makeAdmin(string $role = 'admin', string $username = ''): Admin
    {
        return Admin::create([
            'nama' => 'Admin '.$role,
            'username' => $username ?: 'adm_'.$role.'_'.uniqid(),
            'password' => 'rahasia123',
            'role' => $role,
        ]);
    }

    /**
     * @return array{PaketWisata, Jadwal, Pengunjung, Pemesanan}
     */
    private function makeBooking(string $status = 'lunas', int $jumlah = 2, string $email = ''): array
    {
        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur '.uniqid(),
            'deskripsi' => 'Tur kebun.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDay()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 20,
            'sisa_kuota' => 20 - $jumlah,
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Pemilik Asli',
            'no_hp' => '081200001111',
            'email' => $email ?: 'user'.uniqid().'@contoh.id',
            'instansi' => 'Instansi Asli',
        ]);

        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => $jumlah,
            'total_biaya' => 35000 * $jumlah,
            'status' => $status,
        ]);

        return [$paket, $jadwal, $pengunjung, $pemesanan];
    }

    private function sign(string $orderId, string $statusCode, string $grossAmount): string
    {
        return hash('sha512', $orderId.$statusCode.$grossAmount.(string) config('midtrans.signature_secret_key'));
    }

    public function test_s5_scan_blocks_unpaid_batal_and_refund_requested_tickets_and_blocks_reactivation(): void
    {
        $admin = $this->makeAdmin('admin');

        // 1. Active ticket on refund_requested payment -> blocked (422)
        [, , , $pRefund] = $this->makeBooking('lunas');
        Pembayaran::create([
            'id_pemesanan' => $pRefund->id_pemesanan,
            'metode' => Pembayaran::METODE_MIDTRANS,
            'jumlah_bayar' => 70000,
            'midtrans_order_id' => 'BMF-SCAN-RF-1',
            'status' => 'refund_requested',
        ]);
        $tRefund = Tiket::create([
            'id_pemesanan' => $pRefund->id_pemesanan,
            'nomor_tiket' => 'TKT-9001',
            'kode_qr' => 'qr-refund-requested-1',
            'status' => 'aktif',
        ]);

        $this->actingAs($admin, 'admin')
            ->postJson('/admin/tiket/scan', ['qr_payload' => 'qr-refund-requested-1'])
            ->assertStatus(422)
            ->assertJsonPath('status', 'refund_requested');
        $this->assertSame('aktif', $tRefund->fresh()->status);

        // 2. Active ticket on menunggu (unpaid) booking -> blocked (422)
        [, , , $pUnpaid] = $this->makeBooking('menunggu');
        Tiket::create([
            'id_pemesanan' => $pUnpaid->id_pemesanan,
            'nomor_tiket' => 'TKT-9002',
            'kode_qr' => 'qr-unpaid-2',
            'status' => 'aktif',
        ]);

        $this->actingAs($admin, 'admin')
            ->postJson('/admin/tiket/scan', ['qr_payload' => 'qr-unpaid-2'])
            ->assertStatus(422);

        // 3. Admin cannot re-activate a cancelled or used ticket via updateStatus
        $tRefund->update(['status' => 'batal']);
        $this->actingAs($admin, 'admin')
            ->from('/admin/tiket')
            ->patch("/admin/tiket/{$tRefund->id_tiket}/status", ['status' => 'aktif'])
            ->assertRedirect('/admin/tiket')
            ->assertSessionHasErrors('status');
        $this->assertSame('batal', $tRefund->fresh()->status);

        [, , , $pUsed] = $this->makeBooking('lunas');
        $tUsed = Tiket::create([
            'id_pemesanan' => $pUsed->id_pemesanan,
            'nomor_tiket' => 'TKT-9003',
            'kode_qr' => 'qr-used-3',
            'status' => 'digunakan',
        ]);
        $this->actingAs($admin, 'admin')
            ->from('/admin/tiket')
            ->patch("/admin/tiket/{$tUsed->id_tiket}/status", ['status' => 'aktif'])
            ->assertRedirect('/admin/tiket')
            ->assertSessionHasErrors('status');
        $this->assertSame('digunakan', $tUsed->fresh()->status);
    }

    public function test_s6_admin_login_throttles_by_username_across_ips_and_seo_uses_app_url(): void
    {
        $this->makeAdmin('admin', 'target_user');

        for ($i = 0; $i < 5; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.".($i + 1)])
                ->post('/admin/login', ['username' => 'target_user', 'password' => 'salah'])
                ->assertSessionHasErrors('username');
        }

        // 6th attempt from a brand new IP must still be throttled (429) for the same username.
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.99'])
            ->post('/admin/login', ['username' => 'target_user', 'password' => 'salah'])
            ->assertStatus(429);

        // Spoofed Host / X-Forwarded-Host must not poison canonical URL.
        $html = $this->withHeaders([
            'Host' => 'evil.example',
            'X-Forwarded-Host' => 'evil.example',
        ])->get('/')->assertOk()->getContent();

        $this->assertStringContainsString('rel="canonical" href="https://balimesarifarm.id/"', $html);
        $this->assertStringNotContainsString('evil.example', $html);
    }

    public function test_s7_rbac_blocks_regular_admin_from_superadmin_actions(): void
    {
        $staff = $this->makeAdmin('admin');
        [$paket, , , $pemesanan] = $this->makeBooking('lunas');

        // Staff (role=admin) blocked with 403 on sensitive routes
        $this->actingAs($staff, 'admin')
            ->post('/admin/paket', ['nama_paket' => 'Baru', 'harga' => 10000, 'status_aktif' => true])
            ->assertForbidden();
        $this->actingAs($staff, 'admin')
            ->put("/admin/paket/{$paket->id_paket}", ['nama_paket' => 'Ubah', 'harga' => 10000, 'status_aktif' => true])
            ->assertForbidden();
        $this->actingAs($staff, 'admin')
            ->delete("/admin/paket/{$paket->id_paket}")
            ->assertForbidden();
        $this->actingAs($staff, 'admin')
            ->delete('/admin/jadwal/tutup-tanggal', ['tanggal' => now()->addDay()->toDateString()])
            ->assertForbidden();
        $this->actingAs($staff, 'admin')
            ->get('/admin/laporan/export')
            ->assertForbidden();
        $this->actingAs($staff, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/refund", ['reason' => 'Test'])
            ->assertForbidden();
        $this->actingAs($staff, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/reject-refund", ['rejection_reason' => 'Test'])
            ->assertForbidden();

        // Staff can still access operational pages
        $this->actingAs($staff, 'admin')->get('/admin/tiket')->assertOk();
        $this->actingAs($staff, 'admin')->get('/admin/dashboard')->assertOk();

        // Superadmin can access export CSV
        $super = $this->makeAdmin('superadmin');
        $this->actingAs($super, 'admin')->get('/admin/laporan/export')->assertOk();
    }

    public function test_s9_public_api_returns_uniform_403_for_missing_reservation_and_verify_returns_uniform_error(): void
    {
        $this->postJson('/api/payments/snap-token', ['reservation_id' => 999999])
            ->assertForbidden();
        $this->postJson('/api/reservations/999999/sync-payment')
            ->assertForbidden();
        $this->postJson('/api/reservations/999999/cancel')
            ->assertForbidden();
        $this->postJson('/api/reservations/999999/request-refund', ['reason' => 'Ingin batal'])
            ->assertForbidden();

        $this->from('/pembayaran/BMF-999999')
            ->post('/pembayaran/BMF-999999/verifikasi', ['email' => 'siapa@contoh.id'])
            ->assertRedirect('/pembayaran/BMF-999999')
            ->assertSessionHasErrors('email');

        $this->from('/tiket/BMF-999999')
            ->post('/tiket/BMF-999999/verifikasi', ['email' => 'siapa@contoh.id'])
            ->assertRedirect('/tiket/BMF-999999')
            ->assertSessionHasErrors('email');
    }

    public function test_s11_manual_upload_cannot_overwrite_active_midtrans_payment(): void
    {
        Storage::fake('local');
        [, , $pengunjung, $pemesanan] = $this->makeBooking('menunggu', email: 'mid@contoh.id');
        Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => Pembayaran::METODE_MIDTRANS,
            'jumlah_bayar' => 70000,
            'midtrans_order_id' => 'BMF-ACTIVE-SNAP-1',
            'status' => 'pending',
        ]);

        $this->from("/pembayaran/{$pemesanan->kode_booking}")
            ->post("/pembayaran/{$pemesanan->kode_booking}", [
                'email' => $pengunjung->email,
                'metode' => 'transfer',
                'bukti_bayar' => UploadedFile::fake()->image('bukti.jpg'),
            ])
            ->assertRedirect("/pembayaran/{$pemesanan->kode_booking}")
            ->assertSessionHasErrors('pembayaran');

        $bayar = Pembayaran::where('id_pemesanan', $pemesanan->id_pemesanan)->firstOrFail();
        $this->assertSame(Pembayaran::METODE_MIDTRANS, $bayar->metode);
        $this->assertSame('pending', $bayar->status);
    }

    public function test_s12_and_s13_partial_refund_preserves_booking_and_gross_amount_mismatch_is_rejected(): void
    {
        [, $jadwal, , $pemesanan] = $this->makeBooking('lunas', jumlah: 2);
        $orderId = 'BMF-PARTIAL-1';
        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => Pembayaran::METODE_MIDTRANS,
            'jumlah_bayar' => 70000,
            'midtrans_order_id' => $orderId,
            'status' => 'paid',
        ]);
        $tiket = Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => 'TKT-9012',
            'kode_qr' => 'qr-partial-12',
            'status' => 'aktif',
        ]);

        // S13: Mismatched gross_amount even with valid signature -> 422
        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $orderId,
            'status_code' => '200',
            'gross_amount' => '1000.00',
            'transaction_status' => 'refund',
            'signature_key' => $this->sign($orderId, '200', '1000.00'),
        ])->assertStatus(422);

        // S12: partial_refund -> status partially_refunded, booking & ticket & quota stay intact
        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $orderId,
            'status_code' => '200',
            'gross_amount' => '70000.00',
            'transaction_status' => 'partial_refund',
            'signature_key' => $this->sign($orderId, '200', '70000.00'),
        ])->assertOk();

        $this->assertSame('partially_refunded', $pembayaran->fresh()->status);
        $this->assertSame('lunas', $pemesanan->fresh()->status);
        $this->assertSame('aktif', $tiket->fresh()->status);
        $this->assertSame(18, (int) $jadwal->fresh()->sisa_kuota);
        $this->assertTrue(
            LogNotifikasi::where('id_pemesanan', $pemesanan->id_pemesanan)
                ->where('jenis', 'refund_parsial_pembayaran')
                ->exists()
        );
    }

    public function test_s14_idempotency_key_is_scoped_to_session_and_email(): void
    {
        [, $jadwal] = $this->makeBooking('lunas', jumlah: 1);
        $sharedKey = 'shared-idem-key-123';

        // Victim creates reservation in session A
        $this->post('/reservasi', [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 1,
            'nama' => 'Korban',
            'no_hp' => '081211112222',
            'email' => 'korban@contoh.id',
            'setuju' => true,
            'idempotency_key' => $sharedKey,
        ])->assertRedirect();

        $victimBooking = Pemesanan::orderByDesc('id_pemesanan')->firstOrFail();

        // Attacker in a fresh session reuses the same key with a different email
        $this->flushSession();
        $res = $this->post('/reservasi', [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 1,
            'nama' => 'Orang Lain',
            'no_hp' => '081299998888',
            'email' => 'lain@contoh.id',
            'setuju' => true,
            'idempotency_key' => $sharedKey,
        ])->assertRedirect();

        // Must NOT redirect to victim's booking or grant access to it
        $this->assertNotSame(
            route('pembayaran.kode', ['kode' => $victimBooking->kode_booking]),
            $res->headers->get('Location')
        );
        $this->assertNotContains($victimBooking->kode_booking, (array) session('verified_bookings', []));
    }

    public function test_s15_cek_lookup_hides_qr_token_for_cancelled_or_refunded_booking(): void
    {
        [, , $pengunjung, $pemesanan] = $this->makeBooking('batal', email: 'batal@contoh.id');
        Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => 'TKT-9015',
            'kode_qr' => 'secret-qr-should-be-hidden',
            'status' => 'batal',
        ]);

        $this->post('/cek', [
            'kode' => $pemesanan->kode_booking,
            'email' => $pengunjung->email,
        ])->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('hasil.ok', true)
                ->where('hasil.tiket.nomor_tiket', 'TKT-9015')
                ->where('hasil.tiket.kode_qr', null)
            );
    }
}
