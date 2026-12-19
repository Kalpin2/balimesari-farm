<?php

namespace Tests\Feature;

use App\Exceptions\MidtransApiException;
use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\PaketWisata;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use App\Services\MidtransClient;
use App\Services\MidtransService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class SecurityBatch1Test extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'midtrans.server_key' => 'SB-Mid-server-TEST-SECRET',
            'midtrans.client_key' => 'SB-Mid-client-TEST-PUBLIC',
            'midtrans.signature_secret_key' => 'SB-Mid-server-TEST-SECRET',
            'midtrans.is_production' => false,
            'midtrans.snap_url' => 'https://app.sandbox.midtrans.com/snap/snap.js',
        ]);
    }

    /**
     * @return array{Jadwal, Pemesanan}
     */
    private function createBooking(
        int $jumlah = 2,
        string $status = 'menunggu',
        ?int $sisaKuota = null,
        ?\DateTimeInterface $tanggalPemesanan = null,
        string $emailSuffix = ''
    ): array {
        $paket = PaketWisata::firstOrCreate(
            ['nama_paket' => 'Wisata Anggur'],
            [
                'deskripsi' => 'Tur kebun anggur.',
                'harga' => 35000,
                'status_aktif' => true,
            ]
        );

        static $dayOffset = 1;
        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDays($dayOffset++)->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 10,
            'sisa_kuota' => $sisaKuota ?? (10 - $jumlah),
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Pengunjung Uji',
            'no_hp' => '081234567890',
            'email' => 'uji'.($emailSuffix ?: uniqid()).'@contoh.id',
        ]);

        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => $tanggalPemesanan ?? now(),
            'jumlah_pengunjung' => $jumlah,
            'total_biaya' => 35000 * $jumlah,
            'status' => $status,
        ]);

        return [$jadwal, $pemesanan];
    }

    private function sign(string $orderId, string $statusCode, string $grossAmount): string
    {
        return hash('sha512', $orderId.$statusCode.$grossAmount.(string) config('midtrans.signature_secret_key'));
    }

    public function test_s1_late_settlement_webhook_does_not_resurrect_cancelled_or_expired_booking(): void
    {
        foreach (['cancelled', 'expired', 'ditolak'] as $terminalStatus) {
            [$jadwal, $pemesanan] = $this->createBooking(jumlah: 2, status: 'batal', sisaKuota: 10);
            $orderId = "BMF-{$pemesanan->id_pemesanan}-{$terminalStatus}";

            $pembayaran = Pembayaran::create([
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'metode' => Pembayaran::METODE_MIDTRANS,
                'jumlah_bayar' => 70000,
                'midtrans_order_id' => $orderId,
                'status' => $terminalStatus,
            ]);

            $payload = [
                'order_id' => $orderId,
                'status_code' => '200',
                'gross_amount' => '70000.00',
                'transaction_status' => 'settlement',
                'payment_type' => 'qris',
                'transaction_id' => 'tx-late-'.$terminalStatus,
                'signature_key' => $this->sign($orderId, '200', '70000.00'),
            ];

            $this->postJson('/api/webhooks/midtrans', $payload)->assertOk();

            $pemesanan->refresh();
            $pembayaran->refresh();
            $jadwal->refresh();

            $this->assertSame('batal', $pemesanan->status);
            $this->assertSame($terminalStatus, $pembayaran->status);
            $this->assertSame(10, (int) $jadwal->sisa_kuota);
            $this->assertSame(0, Tiket::where('id_pemesanan', $pemesanan->id_pemesanan)->count());
            $this->assertTrue(
                LogNotifikasi::where('id_pemesanan', $pemesanan->id_pemesanan)
                    ->where('jenis', 'webhook_anomali_pembayaran')
                    ->exists(),
                "Anomaly log missing for terminal status {$terminalStatus}"
            );
        }
    }

    public function test_s1_late_pending_webhook_does_not_overwrite_cancelled_booking(): void
    {
        [, $pemesanan] = $this->createBooking(status: 'batal', sisaKuota: 10);
        $orderId = "BMF-{$pemesanan->id_pemesanan}-pending-late";

        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => Pembayaran::METODE_MIDTRANS,
            'jumlah_bayar' => 70000,
            'midtrans_order_id' => $orderId,
            'status' => 'cancelled',
        ]);

        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $orderId,
            'status_code' => '201',
            'gross_amount' => '70000.00',
            'transaction_status' => 'pending',
            'signature_key' => $this->sign($orderId, '201', '70000.00'),
        ])->assertOk();

        $this->assertSame('cancelled', $pembayaran->fresh()->status);
        $this->assertSame('batal', $pemesanan->fresh()->status);
    }

    public function test_s2_demo_mode_is_disabled_in_production_and_never_leaks_credentials(): void
    {
        config([
            'app.env' => 'production',
            'app.demo_mode' => true,
            'app.demo_admin' => [
                'username' => 'secret_admin',
                'password' => 'secret_pass_123',
            ],
        ]);

        $home = $this->get('/')->assertOk();
        $home->assertInertia(fn (Assert $page) => $page->where('demo', null));
        $this->assertStringNotContainsString('secret_pass_123', $home->getContent());

        $login = $this->get('/admin/login')->assertOk();
        $login->assertInertia(fn (Assert $page) => $page->where('demo', null));
        $this->assertStringNotContainsString('secret_pass_123', $login->getContent());
    }

    public function test_s2_demo_admin_is_not_exposed_on_public_pages_or_without_config(): void
    {
        config([
            'app.env' => 'local',
            'app.demo_mode' => true,
        ]);

        $home = $this->get('/')->assertOk();
        $home->assertInertia(fn (Assert $page) => $page
            ->where('demo.enabled', true)
            ->where('demo.admin', null)
        );

        // SEC-06: Admin credentials/passwords are never exposed on /admin/login even in non-production demo mode.
        $login = $this->get('/admin/login')->assertOk();
        $login->assertInertia(fn (Assert $page) => $page
            ->where('demo.admin', null)
        );
    }

    public function test_s2_no_hardcoded_demo_password_or_deterministic_app_key_in_repo_files(): void
    {
        $files = [
            base_path('app/Http/Middleware/HandleInertiaRequests.php'),
            base_path('api/index.php'),
            base_path('docker/prod-entrypoint.sh'),
            base_path('render.yaml'),
            base_path('vercel.json'),
        ];

        foreach ($files as $file) {
            $content = (string) file_get_contents($file);
            $this->assertStringNotContainsString('supersebenarnya#2026', $content, "Hardcoded password found in {$file}");
            $this->assertStringNotContainsString('bmf-demo-key', $content, "Deterministic APP_KEY seed found in {$file}");
        }
    }

    public function test_s3_create_snap_token_does_not_overwrite_booking_paid_during_api_call(): void
    {
        [, $pemesanan] = $this->createBooking(status: 'menunggu');

        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('getSnapToken')
            ->once()
            ->andReturnUsing(function () use ($pemesanan): string {
                // Simulate a racing webhook settling the order while getSnapToken is in flight.
                Pembayaran::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'metode' => Pembayaran::METODE_MIDTRANS,
                    'jumlah_bayar' => 70000,
                    'midtrans_order_id' => 'BMF-ORIGINAL-PAID',
                    'status' => 'paid',
                    'paid_at' => now(),
                ]);
                $pemesanan->update(['status' => 'lunas']);

                return 'snap-token-stale';
            });
        $this->app->instance(MidtransClient::class, $mock);

        $service = app(MidtransService::class);

        try {
            $service->createSnapToken($pemesanan);
            $this->fail('Expected MidtransApiException when order becomes paid mid-request.');
        } catch (MidtransApiException $e) {
            $this->assertSame(409, $e->httpStatus);
        }

        $pembayaran = Pembayaran::where('id_pemesanan', $pemesanan->id_pemesanan)->firstOrFail();
        $this->assertSame('paid', $pembayaran->status);
        $this->assertSame('BMF-ORIGINAL-PAID', $pembayaran->midtrans_order_id);
        $this->assertNotNull($pembayaran->paid_at);
    }

    public function test_s3_refund_blocks_concurrent_call_and_reverts_on_api_failure(): void
    {
        $admin = Admin::create([
            'nama' => 'Admin Uji',
            'username' => 'admin_uji_s3',
            'password' => 'rahasia123',
            'role' => 'superadmin',
        ]);
        [, $pemesanan] = $this->createBooking(status: 'lunas');
        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => Pembayaran::METODE_MIDTRANS,
            'jumlah_bayar' => 70000,
            'midtrans_order_id' => 'BMF-REFUND-RACE-1',
            'status' => 'refund_requested',
            'paid_at' => now(),
        ]);

        $capturedRefundKey = null;
        $service = null;

        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('refundTransaction')
            ->once()
            ->andReturnUsing(function (string $orderId, array $params) use ($pemesanan, $pembayaran, $admin, &$capturedRefundKey, &$service): array {
                $capturedRefundKey = $params['refund_key'] ?? null;

                // While Midtrans API call is in flight, DB status must be refund_processing.
                $this->assertSame('refund_processing', $pembayaran->fresh()->status);

                // A concurrent second refund attempt must be rejected with 409 and NOT call Midtrans.
                try {
                    $service->refundReservation($pemesanan, 'Dobel klik', null, $admin->id_admin);
                    $this->fail('Expected 409 for concurrent refund.');
                } catch (MidtransApiException $e) {
                    $this->assertSame(409, $e->httpStatus);
                }

                // P0-07: Definite 4xx rejection (412) reverts refund_processing cleanly.
                throw new RuntimeException('HTTP status code: 412 - {"status_message":"Transaction cannot be refunded"}', 412);
            });
        $this->app->instance(MidtransClient::class, $mock);
        $service = app(MidtransService::class);

        try {
            $service->refundReservation($pemesanan, 'Batal hujan', null, $admin->id_admin);
            $this->fail('Expected MidtransApiException on Midtrans failure.');
        } catch (MidtransApiException $e) {
            $this->assertSame(422, $e->httpStatus);
        }

        // Must revert back to previous status on failure.
        $this->assertSame('refund_requested', $pembayaran->fresh()->status);
        $this->assertNotEmpty($capturedRefundKey);

        // Retry with same order & amount must produce the exact same deterministic refund_key.
        $mock2 = Mockery::mock(MidtransClient::class);
        $mock2->shouldReceive('refundTransaction')
            ->once()
            ->withArgs(fn (string $orderId, array $params): bool => ($params['refund_key'] ?? null) === $capturedRefundKey)
            ->andReturn(['status_code' => '200']);
        $this->app->instance(MidtransClient::class, $mock2);

        app(MidtransService::class)->refundReservation($pemesanan, 'Batal hujan', null, $admin->id_admin);
        $this->assertSame('refunded', $pembayaran->fresh()->status);
        $this->assertSame('batal', $pemesanan->fresh()->status);
    }

    public function test_s4_expire_unpaid_reservations_command_respects_cutoffs_and_is_idempotent(): void
    {
        // 1. No payment, 90 min old -> MUST expire (cutoff 60m)
        [$j1, $p1] = $this->createBooking(jumlah: 2, status: 'menunggu', sisaKuota: 8, tanggalPemesanan: now()->subMinutes(90));

        // 2. Midtrans pending, 75 min old -> MUST expire
        [$j2, $p2] = $this->createBooking(jumlah: 3, status: 'menunggu', sisaKuota: 7, tanggalPemesanan: now()->subMinutes(75));
        $pay2 = Pembayaran::create([
            'id_pemesanan' => $p2->id_pemesanan,
            'metode' => Pembayaran::METODE_MIDTRANS,
            'jumlah_bayar' => 105000,
            'midtrans_order_id' => 'BMF-EXP-2',
            'status' => 'pending',
        ]);

        // 3. No payment, 20 min old -> MUST stay menunggu
        [$j3, $p3] = $this->createBooking(jumlah: 2, status: 'menunggu', sisaKuota: 8, tanggalPemesanan: now()->subMinutes(20));

        // 4. Manual transfer, 12 hours old -> MUST stay menunggu (cutoff 24h)
        [$j4, $p4] = $this->createBooking(jumlah: 2, status: 'menunggu', sisaKuota: 8, tanggalPemesanan: now()->subHours(12));
        $pay4 = Pembayaran::create([
            'id_pemesanan' => $p4->id_pemesanan,
            'metode' => 'transfer',
            'jumlah_bayar' => 70000,
            'status' => 'menunggu',
        ]);

        // 5. Manual transfer, 25 hours old -> MUST expire
        [$j5, $p5] = $this->createBooking(jumlah: 4, status: 'menunggu', sisaKuota: 6, tanggalPemesanan: now()->subHours(25));
        $pay5 = Pembayaran::create([
            'id_pemesanan' => $p5->id_pemesanan,
            'metode' => 'transfer',
            'jumlah_bayar' => 140000,
            'status' => 'menunggu',
        ]);

        // 6. Already paid, 30 hours old -> MUST stay lunas
        [$j6, $p6] = $this->createBooking(jumlah: 2, status: 'lunas', sisaKuota: 8, tanggalPemesanan: now()->subHours(30));

        // P1-10: Mock live Midtrans check for BMF-EXP-2 (no real API calls).
        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('getStatus')
            ->once()
            ->with('BMF-EXP-2')
            ->andReturn(['status_code' => '200', 'transaction_status' => 'pending']);
        $mock->shouldReceive('cancelTransaction')
            ->once()
            ->with('BMF-EXP-2')
            ->andReturn(['status_code' => '200', 'transaction_status' => 'cancel']);
        $this->app->instance(MidtransClient::class, $mock);

        $this->artisan('reservasi:expire-unpaid')->assertExitCode(0);

        $this->assertSame('batal', $p1->fresh()->status);
        $this->assertSame(10, (int) $j1->fresh()->sisa_kuota);

        $this->assertSame('batal', $p2->fresh()->status);
        $this->assertSame('expired', $pay2->fresh()->status);
        $this->assertSame(10, (int) $j2->fresh()->sisa_kuota);

        $this->assertSame('menunggu', $p3->fresh()->status);
        $this->assertSame(8, (int) $j3->fresh()->sisa_kuota);

        $this->assertSame('menunggu', $p4->fresh()->status);
        $this->assertSame('menunggu', $pay4->fresh()->status);
        $this->assertSame(8, (int) $j4->fresh()->sisa_kuota);

        $this->assertSame('batal', $p5->fresh()->status);
        $this->assertSame('expired', $pay5->fresh()->status);
        $this->assertSame(10, (int) $j5->fresh()->sisa_kuota);

        $this->assertSame('lunas', $p6->fresh()->status);
        $this->assertSame(8, (int) $j6->fresh()->sisa_kuota);

        $logCountAfterFirst = LogNotifikasi::where('jenis', 'pembatalan_otomatis')->count();
        $this->assertSame(3, $logCountAfterFirst);

        // Idempotency: running a second time must not double-restore quota or duplicate logs.
        $j1->update(['sisa_kuota' => 5]);
        $this->artisan('reservasi:expire-unpaid')->assertExitCode(0);
        $this->assertSame(5, (int) $j1->fresh()->sisa_kuota);
        $this->assertSame(3, LogNotifikasi::where('jenis', 'pembatalan_otomatis')->count());
    }
}
