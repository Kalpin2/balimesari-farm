<?php

namespace Tests\Feature;

use App\Mail\PembayaranLunasEtiketMail;
use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use App\Services\MidtransClient;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Tests\TestCase;

class ClientDemoFixesTest extends TestCase
{
    use RefreshDatabase;

    private function createSuperadmin(): Admin
    {
        return Admin::create([
            'nama' => 'Superadmin Uji',
            'username' => 'super_uji',
            'password' => 'SecretSuper123!',
            'role' => 'superadmin',
        ]);
    }

    private function createRegularAdmin(): Admin
    {
        return Admin::create([
            'nama' => 'Admin Biasa Uji',
            'username' => 'admin_uji',
            'password' => 'SecretAdmin123!',
            'role' => 'admin',
        ]);
    }

    private function createBookingFixture(string $email = 'pengunjung@contoh.id', ?string $legacyKode = null): array
    {
        $paket = PaketWisata::firstOrCreate(
            ['nama_paket' => 'Wisata Anggur'],
            [
                'deskripsi' => 'Tur kebun anggur.',
                'harga' => 35000,
                'status_aktif' => true,
            ]
        );

        $jadwal = Jadwal::firstOrCreate(
            [
                'id_paket' => $paket->id_paket,
                'tanggal' => now()->addDays(2)->toDateString(),
                'jam_mulai' => '08:00:00',
            ],
            [
                'jam_selesai' => '10:00:00',
                'kuota' => 15,
                'sisa_kuota' => 13,
            ]
        );

        $pengunjung = Pengunjung::create([
            'nama' => 'Pengunjung Uji',
            'no_hp' => '081234567890',
            'email' => $email,
        ]);

        $attrs = [
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 2,
            'total_biaya' => 70000,
            'status' => 'menunggu',
        ];
        if ($legacyKode !== null) {
            $attrs['kode_booking'] = $legacyKode;
        }

        $pemesanan = Pemesanan::create($attrs);

        return compact('paket', 'jadwal', 'pengunjung', 'pemesanan');
    }

    public function test_new_bookings_receive_unique_random_hyphenless_code_and_support_case_insensitive_lookup(): void
    {
        $first = $this->createBookingFixture('a@contoh.id');
        $second = Pemesanan::create([
            'id_pengunjung' => $first['pengunjung']->id_pengunjung,
            'id_jadwal' => $first['jadwal']->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 1,
            'total_biaya' => 35000,
            'status' => 'menunggu',
        ]);

        $kode1 = $first['pemesanan']->kode_booking;
        $kode2 = $second->kode_booking;

        $this->assertMatchesRegularExpression('/^BMF\d{8}$/', $kode1);
        $this->assertMatchesRegularExpression('/^BMF\d{8}$/', $kode2);
        $this->assertNotSame($kode1, $kode2);
        $this->assertStringNotContainsString('-', $kode1);

        // Case-insensitive lookup on /cek
        $this->post('/cek', [
            'kode' => strtolower($kode1),
            'email' => 'a@contoh.id',
        ])
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('hasil.ok', true)
                ->where('hasil.pemesanan.kode', $kode1));

        // Legacy code fallback (BMF-001 & TKT-0001) still resolves
        $legacy = $this->createBookingFixture('legacy@contoh.id', '');
        $legacyPemesanan = $legacy['pemesanan'];
        \Illuminate\Support\Facades\DB::table('pemesanan')
            ->where('id_pemesanan', $legacyPemesanan->id_pemesanan)
            ->update(['kode_booking' => null]);

        $legacyFresh = Pemesanan::find($legacyPemesanan->id_pemesanan);
        $expectedLegacy = sprintf('BMF-%03d', $legacyFresh->id_pemesanan);
        $expectedLegacyTicket = sprintf('TKT-%04d', $legacyFresh->id_pemesanan);

        $this->assertSame($expectedLegacy, $legacyFresh->kode_booking);
        $this->assertSame($legacyFresh->id_pemesanan, Pemesanan::findByAnyCode(strtolower($expectedLegacy))?->id_pemesanan);
        $this->assertSame($legacyFresh->id_pemesanan, Pemesanan::findByAnyCode(strtolower($expectedLegacyTicket))?->id_pemesanan);
    }

    public function test_snap_token_blocks_double_payment_when_midtrans_is_already_paid_and_sends_email_once(): void
    {
        Mail::fake();

        config([
            'midtrans.server_key' => 'SB-Mid-server-SYNC-LOCK',
            'midtrans.client_key' => 'SB-Mid-client-SYNC-LOCK',
            'midtrans.signature_secret_key' => 'SB-Mid-server-SYNC-LOCK',
            'midtrans.is_production' => false,
        ]);

        $fixture = $this->createBookingFixture('bayar@contoh.id');
        $pemesanan = $fixture['pemesanan'];
        $orderId = $pemesanan->kode_booking.'-20261219-ABCD';

        Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => Pembayaran::METODE_MIDTRANS,
            'jumlah_bayar' => 70000,
            'snap_token' => 'snap-token-lama',
            'midtrans_order_id' => $orderId,
            'status' => 'pending',
        ]);

        $mockClient = $this->createMock(MidtransClient::class);
        $mockClient->expects($this->once())
            ->method('getStatus')
            ->with($orderId)
            ->willReturn([
                'transaction_status' => 'settlement',
                'payment_type' => 'qris',
                'transaction_id' => 'trx-lock-001',
                'order_id' => $orderId,
                'status_code' => '200',
                'gross_amount' => '70000.00',
            ]);
        $mockClient->expects($this->never())->method('getSnapToken');
        $this->app->instance(MidtransClient::class, $mockClient);

        $this->withSession(['verified_bookings' => [$pemesanan->kode_booking]])
            ->postJson('/api/payments/snap-token', [
                'reservation_id' => $pemesanan->id_pemesanan,
                'kode' => $pemesanan->kode_booking,
                'email' => 'bayar@contoh.id',
            ])
            ->assertStatus(409)
            ->assertJsonPath('already_paid', true);

        $pemesanan->refresh();
        $this->assertSame('lunas', $pemesanan->status);

        $tiket = Tiket::where('id_pemesanan', $pemesanan->id_pemesanan)->first();
        $this->assertNotNull($tiket);
        $this->assertSame($pemesanan->kode_booking, $tiket->nomor_tiket);
        $this->assertSame($pemesanan->kode_booking, $tiket->kode_qr);

        // Webhook arriving later must NOT send duplicate email
        $sig = hash('sha512', $orderId.'200'.'70000.00'.'SB-Mid-server-SYNC-LOCK');
        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $orderId,
            'status_code' => '200',
            'gross_amount' => '70000.00',
            'signature_key' => $sig,
            'transaction_status' => 'settlement',
            'payment_type' => 'qris',
            'transaction_id' => 'trx-lock-001',
        ])->assertOk();

        Mail::assertQueued(PembayaranLunasEtiketMail::class, 1);

        // Manual check-in with lowercase unified code works (visit date = today WITA per Decision #3)
        $fixture['jadwal']->update(['tanggal' => now()->timezone('Asia/Makassar')->toDateString()]);
        $pemesanan->update(['tanggal_kunjungan_snapshot' => now()->timezone('Asia/Makassar')->toDateString()]);
        $admin = $this->createRegularAdmin();
        $this->actingAs($admin, 'admin')
            ->postJson('/admin/tiket/scan', [
                'qr_payload' => strtolower($pemesanan->kode_booking),
            ])
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('tiket.kode', $pemesanan->kode_booking);
    }

    public function test_soft_delete_tempat_sampah_restore_force_delete_and_rbac(): void
    {
        $super = $this->createSuperadmin();
        $biasa = $this->createRegularAdmin();
        $fixture = $this->createBookingFixture('trash@contoh.id');
        $pemesanan = $fixture['pemesanan'];
        // Decision #5 (Opsi A): Only non-financial cancelled/test bookings may move to Trash & forceDelete.
        $pemesanan->update(['status' => 'batal']);
        Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => Pembayaran::METODE_MIDTRANS,
            'jumlah_bayar' => 70000,
            'status' => 'cancelled',
        ]);
        Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => $pemesanan->kode_booking,
            'kode_qr' => $pemesanan->kode_booking,
            'status' => 'batal',
        ]);

        // Regular admin CANNOT access trash or delete reservations
        $this->actingAs($biasa, 'admin')
            ->get('/admin/tempat-sampah')
            ->assertForbidden();

        $this->actingAs($biasa, 'admin')
            ->delete("/admin/pemesanan/{$pemesanan->id_pemesanan}")
            ->assertForbidden();

        // Superadmin soft-deletes reservation into Tempat Sampah
        $this->actingAs($super, 'admin')
            ->delete("/admin/pemesanan/{$pemesanan->id_pemesanan}")
            ->assertRedirect(route('admin.pembayaran'));

        $this->assertSoftDeleted('pemesanan', ['id_pemesanan' => $pemesanan->id_pemesanan]);
        $this->assertSoftDeleted('pembayaran', ['id_pemesanan' => $pemesanan->id_pemesanan]);
        $this->assertSoftDeleted('tiket', ['id_pemesanan' => $pemesanan->id_pemesanan]);

        // Hidden from active dashboard & pembayaran list
        $this->actingAs($super, 'admin')
            ->get('/admin/pembayaran')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->has('pembayaranList', 0));

        // Visible in Tempat Sampah for superadmin
        $this->actingAs($super, 'admin')
            ->get('/admin/tempat-sampah')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->has('trash.pemesanan', 1));

        // Regular admin cannot restore or force-delete
        $this->actingAs($biasa, 'admin')
            ->post("/admin/tempat-sampah/pemesanan/{$pemesanan->id_pemesanan}/restore")
            ->assertForbidden();

        $this->actingAs($biasa, 'admin')
            ->delete("/admin/tempat-sampah/pemesanan/{$pemesanan->id_pemesanan}/force")
            ->assertForbidden();

        // Superadmin restores reservation atomically
        $this->actingAs($super, 'admin')
            ->post("/admin/tempat-sampah/pemesanan/{$pemesanan->id_pemesanan}/restore")
            ->assertRedirect(route('admin.trash'));

        $this->assertNotSoftDeleted('pemesanan', ['id_pemesanan' => $pemesanan->id_pemesanan]);
        $this->assertNotSoftDeleted('pembayaran', ['id_pemesanan' => $pemesanan->id_pemesanan]);
        $this->assertNotSoftDeleted('tiket', ['id_pemesanan' => $pemesanan->id_pemesanan]);

        // Soft-delete again, then force delete permanently
        $this->actingAs($super, 'admin')
            ->delete("/admin/pemesanan/{$pemesanan->id_pemesanan}")
            ->assertRedirect(route('admin.pembayaran'));

        $this->actingAs($super, 'admin')
            ->delete("/admin/tempat-sampah/pemesanan/{$pemesanan->id_pemesanan}/force")
            ->assertRedirect(route('admin.trash'));

        $this->assertDatabaseMissing('pemesanan', ['id_pemesanan' => $pemesanan->id_pemesanan]);
        $this->assertDatabaseMissing('pembayaran', ['id_pemesanan' => $pemesanan->id_pemesanan]);
        $this->assertDatabaseMissing('tiket', ['id_pemesanan' => $pemesanan->id_pemesanan]);
    }

    public function test_database_seeder_reads_both_superadmin_and_admin_env_pairs(): void
    {
        $prev = [
            'SEED_SUPERADMIN_USERNAME' => [getenv('SEED_SUPERADMIN_USERNAME'), $_ENV['SEED_SUPERADMIN_USERNAME'] ?? null, $_SERVER['SEED_SUPERADMIN_USERNAME'] ?? null],
            'SEED_SUPERADMIN_PASSWORD' => [getenv('SEED_SUPERADMIN_PASSWORD'), $_ENV['SEED_SUPERADMIN_PASSWORD'] ?? null, $_SERVER['SEED_SUPERADMIN_PASSWORD'] ?? null],
            'SEED_ADMIN_USERNAME' => [getenv('SEED_ADMIN_USERNAME'), $_ENV['SEED_ADMIN_USERNAME'] ?? null, $_SERVER['SEED_ADMIN_USERNAME'] ?? null],
            'SEED_ADMIN_PASSWORD' => [getenv('SEED_ADMIN_PASSWORD'), $_ENV['SEED_ADMIN_PASSWORD'] ?? null, $_SERVER['SEED_ADMIN_PASSWORD'] ?? null],
        ];

        $setEnv = function (string $key, string $val): void {
            putenv("{$key}={$val}");
            $_ENV[$key] = $val;
            $_SERVER[$key] = $val;
        };

        $setEnv('SEED_SUPERADMIN_USERNAME', 'super_env_test');
        $setEnv('SEED_SUPERADMIN_PASSWORD', 'StrongSuperPassword123!');
        $setEnv('SEED_ADMIN_USERNAME', 'admin_env_test');
        $setEnv('SEED_ADMIN_PASSWORD', 'StrongAdminPassword123!');

        try {
            $this->seed(DatabaseSeeder::class);

            $super = Admin::where('username', 'super_env_test')->first();
            $admin = Admin::where('username', 'admin_env_test')->first();

            $this->assertNotNull($super);
            $this->assertSame('superadmin', $super->role);
            $this->assertNotNull($admin);
            $this->assertSame('admin', $admin->role);

            // Reject duplicate usernames
            $setEnv('SEED_ADMIN_USERNAME', 'super_env_test');
            $this->expectException(RuntimeException::class);
            $this->seed(DatabaseSeeder::class);
        } finally {
            foreach ($prev as $k => [$gVal, $eVal, $sVal]) {
                if ($gVal === false) {
                    putenv($k);
                } else {
                    putenv("{$k}={$gVal}");
                }
                if ($eVal === null) {
                    unset($_ENV[$k]);
                } else {
                    $_ENV[$k] = $eVal;
                }
                if ($sVal === null) {
                    unset($_SERVER[$k]);
                } else {
                    $_SERVER[$k] = $sVal;
                }
            }
        }
    }
}
