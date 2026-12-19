<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Models\PaymentAttempt;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use App\Services\MidtransClient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SecurityPatchTest extends TestCase
{
    use RefreshDatabase;

    private function createFixture(string $email = 'korban@contoh.id', string $bookingStatus = 'lunas', string $payStatus = 'paid'): array
    {
        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur '.uniqid(),
            'deskripsi' => 'Tur edukasi kebun anggur.',
            'harga' => 50000,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->timezone('Asia/Makassar')->addDay()->toDateString(),
            'jam_mulai' => '09:00:00',
            'jam_selesai' => '11:00:00',
            'kuota' => 20,
            'sisa_kuota' => 18,
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Korban Asli',
            'no_hp' => '081211112222',
            'email' => $email,
            'instansi' => 'Pribadi',
        ]);

        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now()->timezone('Asia/Makassar'),
            'jumlah_pengunjung' => 2,
            'total_biaya' => 100000,
            'nama_paket_snapshot' => $paket->nama_paket,
            'harga_satuan_snapshot' => 50000,
            'tanggal_kunjungan_snapshot' => substr((string) $jadwal->tanggal, 0, 10),
            'jam_mulai_snapshot' => '09:00:00',
            'jam_selesai_snapshot' => '11:00:00',
            'nama_pengunjung_snapshot' => 'Korban Asli',
            'email_snapshot' => $email,
            'no_hp_snapshot' => '081211112222',
            'instansi_snapshot' => 'Pribadi',
            'status' => $bookingStatus,
        ]);

        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => Pembayaran::METODE_MIDTRANS,
            'jumlah_bayar' => 100000,
            'midtrans_order_id' => 'ORD-'.uniqid(),
            'snap_token' => 'snap-existing',
            'status' => $payStatus,
            'expired_at' => now()->timezone('Asia/Makassar')->addHour(),
        ]);

        $tiket = null;
        if ($bookingStatus === 'lunas') {
            $tiket = Tiket::create([
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'nomor_tiket' => $pemesanan->kode_booking,
                'kode_qr' => $pemesanan->kode_booking,
                'status' => 'aktif',
            ]);
        }

        return [$paket, $jadwal, $pengunjung, $pemesanan, $pembayaran, $tiket];
    }

    public function test_sec01_cross_booking_history_leak_and_session_chain_are_blocked(): void
    {
        [, $jadwal, , $victimBooking] = $this->createFixture('korban@contoh.id', 'lunas', 'paid');

        // Attacker creates a brand new reservation using the victim's email address.
        $storeResp = $this->post('/reservasi', [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 1,
            'nama' => 'Penyerang',
            'no_hp' => '081299990000',
            'email' => 'korban@contoh.id',
            'instansi' => '',
            'catatan' => '',
            'setuju' => true,
        ]);
        $storeResp->assertRedirect();
        $location = (string) $storeResp->headers->get('Location');
        $attackerKode = basename((string) parse_url($location, PHP_URL_PATH));
        $this->assertNotSame($victimBooking->kode_booking, $attackerKode);

        // Attacker uses their new code + victim email on POST /cek.
        // SEC-01: Must NOT return victim's booking in hasil.riwayat.
        $cekResp = $this->post('/cek', [
            'kode' => $attackerKode,
            'email' => 'korban@contoh.id',
        ]);
        $cekResp->assertOk();
        $cekResp->assertInertia(fn (Assert $page) => $page
            ->component('Cek')
            ->where('hasil.ok', true)
            ->where('hasil.pemesanan.kode', $attackerKode)
            ->where('hasil.riwayat', [])
        );
        $this->assertStringNotContainsString($victimBooking->kode_booking, $cekResp->getContent());

        // Session verified for attackerKode must NOT authorize victim's ticket, payment, cancel, or refund endpoints.
        $this->get("/tiket/{$victimBooking->kode_booking}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('needsVerification', true)
                ->where('dataTiket', null)
            );

        $this->get("/pembayaran/{$victimBooking->kode_booking}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('needsVerification', true)
                ->where('pesanan', null)
            );

        $this->postJson("/api/reservations/{$victimBooking->kode_booking}/cancel")
            ->assertStatus(403);

        $this->postJson("/api/reservations/{$victimBooking->kode_booking}/request-refund", [
            'reason' => 'Percobaan refund palsu',
        ])->assertStatus(403);
    }

    public function test_sec04_global_security_headers_and_bukti_sandbox_csp_are_enforced(): void
    {
        Storage::fake('local');
        [, , , $pemesanan, $pembayaran] = $this->createFixture('hdr@contoh.id', 'menunggu', 'menunggu');
        $path = UploadedFile::fake()->image('proof.png')->storeAs('bukti-bayar', 'sec04.png', 'local');
        $pembayaran->update(['metode' => 'transfer', 'bukti_bayar' => $path, 'midtrans_order_id' => null]);

        $home = $this->get('/')->assertOk();
        $home->assertHeader('X-Frame-Options', 'SAMEORIGIN');
        $home->assertHeader('X-Content-Type-Options', 'nosniff');
        $home->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        $home->assertHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
        $this->assertNull($home->headers->get('X-Powered-By'));
        $this->assertNull($home->headers->get('Strict-Transport-Security'));

        $csp = (string) $home->headers->get('Content-Security-Policy');
        $this->assertStringContainsString('https://app.sandbox.midtrans.com', $csp);
        $this->assertStringContainsString('data: blob:', $csp);
        $this->assertStringContainsString("frame-ancestors 'self'", $csp);

        // HTTPS requests receive HSTS.
        $httpsResp = $this->get('https://localhost/')->assertOk();
        $httpsResp->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

        // Non-debug strips Inertia devtools headers.
        config(['app.debug' => false]);
        $nonDebug = $this->get('/')->assertOk();
        $this->assertNull($nonDebug->headers->get('X-Inertia-Devtools-Id'));
        $this->assertNull($nonDebug->headers->get('X-Inertia-Devtools-Parent-Out'));

        // Proof download keeps stricter sandbox CSP instead of being overwritten.
        $admin = Admin::create([
            'nama' => 'Admin Header',
            'username' => 'admin_hdr',
            'password' => 'rahasia123',
            'role' => 'admin',
        ]);
        $bukti = $this->actingAs($admin, 'admin')
            ->get("/admin/pembayaran/{$pembayaran->id_pembayaran}/bukti")
            ->assertOk();
        $this->assertSame("default-src 'none'; sandbox", $bukti->headers->get('Content-Security-Policy'));
        $bukti->assertHeader('X-Content-Type-Options', 'nosniff');
    }

    public function test_sec05_webhook_rejects_array_payloads_with_422_and_has_throttle_middleware(): void
    {
        $route = Route::getRoutes()->getByName('webhooks.midtrans');
        $this->assertNotNull($route);
        $this->assertContains('throttle:120,1,midtrans-webhook', $route->gatherMiddleware());

        foreach (['order_id', 'status_code', 'gross_amount', 'signature_key', 'transaction_status', 'fraud_status'] as $field) {
            $payload = [
                'order_id' => 'ORD-1',
                'status_code' => '200',
                'gross_amount' => '100000.00',
                'signature_key' => 'invalid',
                'transaction_status' => 'settlement',
            ];
            $payload[$field] = ['malicious'];

            $this->postJson('/api/webhooks/midtrans', $payload)->assertStatus(422);
        }

        // Boolean value also rejected with 422.
        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => true,
            'status_code' => '200',
            'gross_amount' => '100000.00',
            'signature_key' => 'invalid',
            'transaction_status' => 'settlement',
        ])->assertStatus(422);
    }

    public function test_sec06_admin_login_never_exposes_passwords_in_staging_demo_mode(): void
    {
        config([
            'app.env' => 'staging',
            'app.demo_mode' => true,
        ]);

        $login = $this->get('/admin/login')->assertOk();
        $login->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Login')
            ->where('demo.admin', null)
        );
    }

    public function test_sec07_force_new_snap_token_enforces_cooldown_and_attempt_cap(): void
    {
        Cache::flush();
        [, , $pengunjung, $pemesanan, $pembayaran] = $this->createFixture('snap@contoh.id', 'menunggu', 'pending');

        $mock = $this->createMock(MidtransClient::class);
        $mock->method('getStatus')->willReturn(['transaction_status' => 'pending']);
        $mock->expects($this->once())->method('getSnapToken')->willReturn('snap-new-1');
        $this->app->instance(MidtransClient::class, $mock);

        // First force_new succeeds.
        $this->postJson('/api/payments/snap-token', [
            'kode' => $pemesanan->kode_booking,
            'email' => $pengunjung->email,
            'force_new' => true,
        ])->assertOk()->assertJsonPath('snap_token', 'snap-new-1');

        // Immediate second force_new hits 30s cooldown (429).
        $this->postJson('/api/payments/snap-token', [
            'kode' => $pemesanan->kode_booking,
            'email' => $pengunjung->email,
            'force_new' => true,
        ])->assertStatus(429);

        // After clearing cooldown, 10 existing attempts also hit hard cap (429).
        Cache::forget("midtrans:force-new:{$pemesanan->id_pemesanan}");
        for ($i = 0; $i < 10; $i++) {
            PaymentAttempt::firstOrCreate(
                ['midtrans_order_id' => "CAP-ORD-{$i}"],
                [
                    'id_pembayaran' => $pembayaran->id_pembayaran,
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'snap_token' => "tok-{$i}",
                    'status' => 'pending',
                ]
            );
        }

        $this->postJson('/api/payments/snap-token', [
            'kode' => $pemesanan->kode_booking,
            'email' => $pengunjung->email,
            'force_new' => true,
        ])->assertStatus(429);
    }

    public function test_sec08_and_sec09_uniform_pembayaran_error_and_ulasan_ignores_query_email(): void
    {
        [, , , $pemesanan] = $this->createFixture('ulasan@contoh.id', 'lunas', 'paid');

        // SEC-08: POST /pembayaran/{kode} returns uniform validation error (no 404 vs wrong-email oracle).
        $this->from('/cek')
            ->post('/pembayaran/BMF99999999', [
                'email' => 'salah@contoh.id',
                'metode' => 'lokasi',
            ])
            ->assertRedirect('/cek')
            ->assertSessionHasErrors('email');

        $this->from('/cek')
            ->post("/pembayaran/{$pemesanan->kode_booking}", [
                'email' => 'salah@contoh.id',
                'metode' => 'lokasi',
            ])
            ->assertRedirect('/cek')
            ->assertSessionHasErrors('email');

        // SEC-09: GET /ulasan?kode=...&email=... ignores email query parameter.
        $this->get("/ulasan?kode={$pemesanan->kode_booking}&email=ulasan@contoh.id")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Ulasan/Create')
                ->where('initialEmail', '')
                ->where('tiketVerif', null)
            );

        // Session-based POST /ulasan/verifikasi still works cleanly.
        $this->post('/ulasan/verifikasi', [
            'kode' => $pemesanan->kode_booking,
            'email' => 'ulasan@contoh.id',
        ])->assertRedirect('/ulasan');

        $this->get('/ulasan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('tiketVerif.kode_booking', $pemesanan->kode_booking)
            );
    }

    public function test_sec10_force_delete_tiket_blocks_financial_parent_and_used_ticket(): void
    {
        $superadmin = Admin::create([
            'nama' => 'Super Admin',
            'username' => 'super_sec10',
            'password' => 'rahasia123',
            'role' => 'superadmin',
        ]);

        // Case 1: Financial booking whose ticket was soft-deleted separately -> forceDelete MUST be blocked.
        [, , , $paidOrder, , $paidTiket] = $this->createFixture('fin@contoh.id', 'lunas', 'paid');
        $paidTiket->delete();

        $this->actingAs($superadmin, 'admin')
            ->from('/admin/tempat-sampah')
            ->delete("/admin/tempat-sampah/tiket/{$paidTiket->id_tiket}/force")
            ->assertRedirect('/admin/tempat-sampah')
            ->assertSessionHasErrors('trash');

        $this->assertNotNull(Tiket::withTrashed()->find($paidTiket->id_tiket));

        // Case 2: Non-financial batal booking with cancelled trashed ticket -> forceDelete allowed.
        [, , , $batalOrder] = $this->createFixture('batal@contoh.id', 'batal', 'cancelled');
        $batalTiket = Tiket::create([
            'id_pemesanan' => $batalOrder->id_pemesanan,
            'nomor_tiket' => $batalOrder->kode_booking,
            'kode_qr' => $batalOrder->kode_booking,
            'status' => 'batal',
        ]);
        $batalTiket->delete();

        $this->actingAs($superadmin, 'admin')
            ->delete("/admin/tempat-sampah/tiket/{$batalTiket->id_tiket}/force")
            ->assertRedirect('/admin/tempat-sampah')
            ->assertSessionHasNoErrors();

        $this->assertNull(Tiket::withTrashed()->find($batalTiket->id_tiket));
    }

    public function test_sec13_sec15_sec16_sec17_micro_patches(): void
    {
        $superadmin = Admin::create([
            'nama' => 'Super Micro',
            'username' => 'super_micro',
            'password' => 'rahasia123',
            'role' => 'superadmin',
        ]);

        // SEC-13: Invalid month 2026-99 safely falls back to current WITA month (no HTTP 500).
        $currentWitaMonth = now()->timezone('Asia/Makassar')->format('Y-m');
        $this->actingAs($superadmin, 'admin')
            ->get('/admin/jadwal?bulan=2026-99')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('bulanAktif', $currentWitaMonth)
            );

        // SEC-13 + SEC-16: Invalid periode 2026-99 skipped cleanly; CSV includes nosniff and sanitizes pipes.
        $csv = $this->actingAs($superadmin, 'admin')
            ->get('/admin/laporan/export?periode=2026-99')
            ->assertOk();
        $csv->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertSame("'|CMD", \App\Http\Controllers\Admin\AdminLaporanController::sanitizeCsvCell('|CMD'));
        $this->assertSame("'\u{00A0}=1+1", \App\Http\Controllers\Admin\AdminLaporanController::sanitizeCsvCell("\u{00A0}=1+1"));

        // SEC-15: SQL LIKE wildcards '%' and '_' in search query do not match unrelated rows.
        $this->createFixture('normal@contoh.id', 'lunas', 'paid');
        $this->actingAs($superadmin, 'admin')
            ->get('/admin/pembayaran?tab=verified&q=%25%25%25')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('pembayaranList', [])
            );
        $this->actingAs($superadmin, 'admin')
            ->get('/admin/tiket?status=aktif&q=___')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('tiketList', [])
            );

        // SEC-17: Email masking hides full local-part before logging.
        $this->assertSame('bu***@balimesarifarm.id', \App\Services\EmailNotificationService::maskEmail('budi.santoso@balimesarifarm.id'));
        $this->assertSame('a***@x.id', \App\Services\EmailNotificationService::maskEmail('a@x.id'));
        $this->assertSame('***', \App\Services\EmailNotificationService::maskEmail('invalid'));
    }
}
