<?php

namespace Tests\Feature;

use App\Exceptions\MidtransApiException;
use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\PaketWisata;
use App\Models\PaymentAttempt;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use App\Services\BookingStateMachine;
use App\Services\MidtransClient;
use App\Services\MidtransService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Inertia\Testing\AssertableInertia as Assert;
use Midtrans\Config;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class Cluster2BMidtransStateMachineTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'midtrans.server_key' => 'SB-Mid-server-TEST-SECRET-KEY',
            'midtrans.client_key' => 'SB-Mid-client-TEST-PUBLIC-KEY',
            'midtrans.is_production' => false,
            'midtrans.is_sanitized' => true,
            'midtrans.is_3ds' => true,
            'midtrans.signature_secret_key' => 'SB-Mid-SIGNATURE-SECRET-KEY',
            'midtrans.snap_url' => 'https://app.sandbox.midtrans.com/snap/snap.js',
        ]);
    }

    /**
     * @return array{Admin, Admin, Jadwal, Pengunjung, Pemesanan}
     */
    private function seedBooking(int $jumlah = 2, int $harga = 50000, string $suffix = 'a'): array
    {
        $superadmin = Admin::firstOrCreate(
            ['username' => 'superadmin_2b'],
            ['nama' => 'Superadmin 2B', 'password' => 'rahasia123', 'role' => 'superadmin']
        );

        $staff = Admin::firstOrCreate(
            ['username' => 'admin_biasa_2b'],
            ['nama' => 'Admin Biasa 2B', 'password' => 'rahasia123', 'role' => 'admin']
        );

        $paket = PaketWisata::firstOrCreate(
            ['nama_paket' => 'Wisata Edukasi 2B'],
            ['deskripsi' => 'Tur kebun 2B.', 'harga' => $harga, 'status_aktif' => true]
        );

        $jadwal = Jadwal::firstOrCreate(
            [
                'id_paket' => $paket->id_paket,
                'tanggal' => now()->timezone('Asia/Makassar')->addDays(2)->toDateString(),
                'jam_mulai' => '09:00:00',
            ],
            [
                'jam_selesai' => '11:00:00',
                'kuota' => 20,
                'sisa_kuota' => 20 - $jumlah,
            ]
        );

        $pengunjung = Pengunjung::create([
            'nama' => 'Pengunjung 2B '.$suffix,
            'no_hp' => '081234567890',
            'email' => "user2b_{$suffix}@contoh.id",
            'instansi' => 'Bali Test',
        ]);

        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now()->timezone('Asia/Makassar'),
            'jumlah_pengunjung' => $jumlah,
            'total_biaya' => $harga * $jumlah,
            'nama_paket_snapshot' => $paket->nama_paket,
            'harga_satuan_snapshot' => $harga,
            'tanggal_kunjungan_snapshot' => substr((string) $jadwal->tanggal, 0, 10),
            'jam_mulai_snapshot' => '09:00:00',
            'jam_selesai_snapshot' => '11:00:00',
            'nama_pengunjung_snapshot' => $pengunjung->nama,
            'email_snapshot' => $pengunjung->email,
            'no_hp_snapshot' => $pengunjung->no_hp,
            'instansi_snapshot' => $pengunjung->instansi,
            'status' => 'menunggu',
        ]);

        return [$superadmin, $staff, $jadwal, $pengunjung, $pemesanan];
    }

    private function signWebhook(string $orderId, string $statusCode, string $grossAmount): string
    {
        $secret = (string) config('midtrans.signature_secret_key');

        return hash('sha512', $orderId.$statusCode.$grossAmount.$secret);
    }

    public function test_p0_02_paid_midtrans_ticket_cannot_be_cancelled_manually_by_admin_or_superadmin(): void
    {
        [$superadmin, $staff, $jadwal, , $pemesanan] = $this->seedBooking(2, 50000, 'p002');
        $pemesanan->update(['status' => 'lunas']);

        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'midtrans_order_id' => 'BMF-P002-1',
            'paid_at' => now(),
            'waktu_bayar' => now(),
            'status' => 'paid',
        ]);

        $tiket = Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => $pemesanan->kode_booking,
            'kode_qr' => $pemesanan->kode_booking,
            'status' => 'aktif',
        ]);

        $this->actingAs($staff, 'admin')
            ->patch("/admin/tiket/{$tiket->id_tiket}/status", ['status' => 'batal'])
            ->assertSessionHasErrors('status');

        $this->actingAs($superadmin, 'admin')
            ->patch("/admin/tiket/{$tiket->id_tiket}/status", ['status' => 'batal'])
            ->assertSessionHasErrors('status');

        $this->assertSame('aktif', $tiket->fresh()->status);
        $this->assertSame('lunas', $pemesanan->fresh()->status);
        $this->assertSame('paid', $pembayaran->fresh()->status);
        $this->assertSame(18, (int) $jadwal->fresh()->sisa_kuota);
    }

    public function test_p0_03_cancel_reservation_is_blocked_for_refund_states(): void
    {
        $states = ['refund_requested', 'refund_processing', 'partially_refunded', 'refunded'];

        foreach ($states as $idx => $state) {
            [, , $jadwal, $pengunjung, $pemesanan] = $this->seedBooking(2, 50000, "p003_{$idx}");
            $pemesanan->update(['status' => $state === 'refunded' ? 'batal' : 'lunas']);

            $pembayaran = Pembayaran::create([
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'metode' => 'midtrans',
                'jumlah_bayar' => 100000,
                'midtrans_order_id' => "BMF-P003-{$idx}",
                'paid_at' => now(),
                'waktu_bayar' => now(),
                'status' => $state,
            ]);

            $mock = Mockery::mock(MidtransClient::class);
            $mock->shouldNotReceive('cancelTransaction');
            $this->app->instance(MidtransClient::class, $mock);

            $this->postJson("/api/reservations/{$pemesanan->id_pemesanan}/cancel", [
                'email' => $pengunjung->email,
            ])->assertStatus(422);

            $this->assertSame($state, $pembayaran->fresh()->status);
            $this->assertSame(18, (int) $jadwal->fresh()->sisa_kuota);
        }
    }

    public function test_p0_04_admin_partial_refund_is_rejected_and_webhook_partial_refund_keeps_booking_and_subtracts_revenue(): void
    {
        [$superadmin, , $jadwal, , $pemesanan] = $this->seedBooking(2, 50000, 'p004');
        $pemesanan->update(['status' => 'lunas']);
        $orderId = 'BMF-P004-ORDER';

        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'midtrans_order_id' => $orderId,
            'paid_at' => now(),
            'waktu_bayar' => now(),
            'status' => 'paid',
        ]);

        PaymentAttempt::create([
            'id_pembayaran' => $pembayaran->id_pembayaran,
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'midtrans_order_id' => $orderId,
            'snap_token' => 'snap-p004',
            'status' => 'paid',
        ]);

        $tiket = Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => $pemesanan->kode_booking,
            'kode_qr' => $pemesanan->kode_booking,
            'status' => 'aktif',
        ]);

        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldNotReceive('refundTransaction');
        $this->app->instance(MidtransClient::class, $mock);

        // Partial amount rejected with 422 before calling Midtrans.
        $this->actingAs($superadmin, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/refund", [
                'reason' => 'Coba refund sebagian',
                'amount' => 40000,
            ])
            ->assertStatus(422);

        $this->assertSame('paid', $pembayaran->fresh()->status);

        // Webhook partial_refund from Midtrans dashboard keeps booking lunas, ticket aktif, quota unchanged.
        $gross = '100000.00';
        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $orderId,
            'status_code' => '200',
            'gross_amount' => $gross,
            'signature_key' => $this->signWebhook($orderId, '200', $gross),
            'transaction_status' => 'partial_refund',
            'refund_amount' => '35000.00',
            'transaction_id' => 'txn-p004-partial',
        ])->assertOk();

        $pembayaran->refresh();
        $this->assertSame('partially_refunded', $pembayaran->status);
        $this->assertSame(35000.0, (float) $pembayaran->refund_amount);
        $this->assertSame('lunas', $pemesanan->fresh()->status);
        $this->assertSame('aktif', $tiket->fresh()->status);
        $this->assertSame(18, (int) $jadwal->fresh()->sisa_kuota);

        // Dashboard and Laporan net revenue both subtract refund_amount (100000 - 35000 = 65000).
        $this->actingAs($superadmin, 'admin')
            ->get('/admin/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Dashboard')
                ->where('stats.pendapatanBulanIni', 65000)
            );

        $this->actingAs($superadmin, 'admin')
            ->get('/admin/laporan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Laporan')
                ->where('laporan.summary.pendapatan', 65000)
            );
    }

    public function test_p0_05_payment_attempts_preserve_old_orders_and_handle_duplicate_pending_and_trashed_webhooks(): void
    {
        Mail::fake();
        [$superadmin, , , $pengunjung, $pemesanan] = $this->seedBooking(2, 50000, 'p005');

        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('getSnapToken')->twice()->andReturn('snap-old', 'snap-new');
        $mock->shouldReceive('getStatus')->once()->andReturn(['transaction_status' => 'pending']);
        $this->app->instance(MidtransClient::class, $mock);

        // First Snap token creates attempt 1.
        $first = $this->postJson('/api/payments/snap-token', [
            'reservation_id' => $pemesanan->id_pemesanan,
            'email' => $pengunjung->email,
        ])->assertOk()->json();

        // force_new creates attempt 2 while keeping attempt 1 in payment_attempts.
        $second = $this->postJson('/api/payments/snap-token', [
            'reservation_id' => $pemesanan->id_pemesanan,
            'email' => $pengunjung->email,
            'force_new' => true,
        ])->assertOk()->json();

        $oldOrderId = $first['order_id'];
        $newOrderId = $second['order_id'];
        $this->assertNotSame($oldOrderId, $newOrderId);
        $this->assertDatabaseHas('payment_attempts', ['midtrans_order_id' => $oldOrderId]);
        $this->assertDatabaseHas('payment_attempts', ['midtrans_order_id' => $newOrderId]);

        $gross = '100000.00';

        // Non-paid expire webhook for superseded old order must NOT cancel the new active order.
        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $oldOrderId,
            'status_code' => '200',
            'gross_amount' => $gross,
            'signature_key' => $this->signWebhook($oldOrderId, '200', $gross),
            'transaction_status' => 'expire',
        ])->assertOk();

        $this->assertSame('menunggu', $pemesanan->fresh()->status);
        $this->assertSame($newOrderId, Pembayaran::where('id_pemesanan', $pemesanan->id_pemesanan)->first()->midtrans_order_id);

        // Paying the new order settles normally.
        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $newOrderId,
            'status_code' => '200',
            'gross_amount' => $gross,
            'signature_key' => $this->signWebhook($newOrderId, '200', $gross),
            'transaction_status' => 'settlement',
        ])->assertOk();
        $this->assertSame('lunas', $pemesanan->fresh()->status);

        // Duplicate paid webhook for old order returns 200 (not 404) and logs Perlu Refund Manual anomaly.
        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $oldOrderId,
            'status_code' => '200',
            'gross_amount' => $gross,
            'signature_key' => $this->signWebhook($oldOrderId, '200', $gross),
            'transaction_status' => 'settlement',
        ])->assertOk()->assertJsonPath('data.anomaly', true);

        $this->assertTrue(
            LogNotifikasi::where('id_pemesanan', $pemesanan->id_pemesanan)
                ->where('jenis', 'webhook_anomali_pembayaran')
                ->where('isi_pesan', 'like', '%Perlu Refund Manual%')
                ->exists()
        );

        // Pending booking paid via old order promotes midtrans_order_id to the actually-paid order.
        [, , , , $pendingBooking] = $this->seedBooking(1, 50000, 'p005b');
        $pembayaranPending = Pembayaran::create([
            'id_pemesanan' => $pendingBooking->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-P005B-NEW',
            'status' => 'pending',
        ]);
        PaymentAttempt::create([
            'id_pembayaran' => $pembayaranPending->id_pembayaran,
            'id_pemesanan' => $pendingBooking->id_pemesanan,
            'midtrans_order_id' => 'BMF-P005B-OLD',
            'status' => 'pending',
        ]);

        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => 'BMF-P005B-OLD',
            'status_code' => '200',
            'gross_amount' => '50000.00',
            'signature_key' => $this->signWebhook('BMF-P005B-OLD', '200', '50000.00'),
            'transaction_status' => 'settlement',
        ])->assertOk();

        $this->assertSame('lunas', $pendingBooking->fresh()->status);
        $this->assertSame('BMF-P005B-OLD', $pembayaranPending->fresh()->midtrans_order_id);

        // Trashed booking receiving paid webhook returns 200 (never 404) and logs anomaly.
        [, , , , $trashedBooking] = $this->seedBooking(1, 50000, 'p005c');
        $trashedPay = Pembayaran::create([
            'id_pemesanan' => $trashedBooking->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-P005C-TRASH',
            'status' => 'pending',
        ]);
        $trashedPay->delete();
        $trashedBooking->delete();

        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => 'BMF-P005C-TRASH',
            'status_code' => '200',
            'gross_amount' => '50000.00',
            'signature_key' => $this->signWebhook('BMF-P005C-TRASH', '200', '50000.00'),
            'transaction_status' => 'settlement',
        ])->assertOk()->assertJsonPath('data.anomaly', true);

        $this->assertTrue(
            LogNotifikasi::where('id_pemesanan', $trashedBooking->id_pemesanan)
                ->where('jenis', 'webhook_anomali_pembayaran')
                ->exists()
        );

        // Dashboard surfaces anomaly count.
        $this->actingAs($superadmin, 'admin')
            ->get('/admin/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Dashboard')
                ->where('stats.anomaliRefundManual', 2)
            );
    }

    public function test_p0_05_migration_000003_is_reversible_and_backfills_existing_orders(): void
    {
        [, , , , $pemesanan] = $this->seedBooking(1, 50000, 'mig');
        Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-MIG-BACKFILL',
            'snap_token' => 'snap-mig',
            'status' => 'pending',
        ]);

        $migration = require database_path('migrations/2026_12_19_000003_create_payment_attempts_table.php');
        $migration->down();
        $this->assertFalse(Schema::hasTable('payment_attempts'));

        $migration->up();
        $this->assertTrue(Schema::hasTable('payment_attempts'));
        $this->assertDatabaseHas('payment_attempts', [
            'midtrans_order_id' => 'BMF-MIG-BACKFILL',
            'snap_token' => 'snap-mig',
            'status' => 'pending',
        ]);
    }

    public function test_p0_07_refund_timeout_keeps_refund_processing_definite_412_reverts_and_reconcile_resolves(): void
    {
        [$superadmin, , , , $pemesanan] = $this->seedBooking(2, 50000, 'p007a');
        $pemesanan->update(['status' => 'lunas']);
        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'midtrans_order_id' => 'BMF-P007-TIMEOUT',
            'paid_at' => now(),
            'status' => 'paid',
        ]);
        Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => $pemesanan->kode_booking,
            'kode_qr' => $pemesanan->kode_booking,
            'status' => 'aktif',
        ]);

        // Network timeout on refund AND getStatus fails -> MUST keep refund_processing (never auto-revert).
        $timeoutMock = Mockery::mock(MidtransClient::class);
        $timeoutMock->shouldReceive('refundTransaction')
            ->once()
            ->andThrow(new RuntimeException('cURL error 28: Operation timed out', 0));
        $timeoutMock->shouldReceive('getStatus')
            ->once()
            ->andThrow(new RuntimeException('HTTP status code: 503', 503));
        $this->app->instance(MidtransClient::class, $timeoutMock);

        $this->actingAs($superadmin, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/refund", [
                'reason' => 'Kendala cuaca',
            ])
            ->assertStatus(502);

        $this->assertSame('refund_processing', $pembayaran->fresh()->status);
        $this->assertTrue(
            LogNotifikasi::where('id_pemesanan', $pemesanan->id_pemesanan)
                ->where('jenis', 'refund_anomali_timeout')
                ->exists()
        );

        // reconcileRefundProcessing resolves to refunded once Midtrans confirms refund.
        $reconcileMock = Mockery::mock(MidtransClient::class);
        $reconcileMock->shouldReceive('getStatus')
            ->once()
            ->with('BMF-P007-TIMEOUT')
            ->andReturn(['transaction_status' => 'refund', 'refund_amount' => '100000.00']);
        $this->app->instance(MidtransClient::class, $reconcileMock);

        $reconciled = app(MidtransService::class)->reconcileRefundProcessing($pembayaran->fresh());
        $this->assertSame('refunded', $reconciled['status']);
        $this->assertSame('refunded', $pembayaran->fresh()->status);
        $this->assertSame('batal', $pemesanan->fresh()->status);
    }

    public function test_p0_07_definite_412_refund_rejection_reverts_status(): void
    {
        // Definite 412 rejection reverts refund_processing back to previous status cleanly.
        [$superadmin, , , , $pemesanan2] = $this->seedBooking(1, 50000, 'p007b');
        $pemesanan2->update(['status' => 'lunas']);
        $pembayaran2 = Pembayaran::create([
            'id_pemesanan' => $pemesanan2->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-P007-412',
            'payment_type' => 'bank_transfer',
            'paid_at' => now(),
            'status' => 'refund_requested',
            'refund_reason' => 'Minta refund VA',
        ]);

        $rejectMock = Mockery::mock(MidtransClient::class);
        $rejectMock->shouldReceive('refundTransaction')
            ->once()
            ->andThrow(new RuntimeException('HTTP status code: 412 - {"status_message":"Transaction cannot be refunded"}', 412));
        $rejectMock->shouldNotReceive('getStatus');
        $this->app->instance(MidtransClient::class, $rejectMock);

        $this->actingAs($superadmin, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan2->id_pemesanan}/refund", [])
            ->assertStatus(422);

        $this->assertSame('refund_requested', $pembayaran2->fresh()->status);
    }

    public function test_p1_05_state_machine_blocks_illegal_transitions_and_a5_11_ignores_stray_refund_webhook(): void
    {
        $this->assertFalse(BookingStateMachine::canTransitionPemesanan('batal', 'lunas'));
        $this->assertFalse(BookingStateMachine::canTransitionPembayaran('refunded', 'paid'));
        $this->assertFalse(BookingStateMachine::canTransitionTiket('digunakan', 'aktif'));
        $this->assertFalse(BookingStateMachine::canTransitionTiket('batal', 'aktif'));

        Mail::fake();
        [, , , , $pemesanan] = $this->seedBooking(1, 50000, 'a511');
        $pemesanan->update(['status' => 'batal']);
        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-A511-CANCEL',
            'paid_at' => null,
            'status' => 'cancelled',
        ]);

        // Stray refund webhook for a booking that was never paid must be ignored without emailing.
        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => 'BMF-A511-CANCEL',
            'status_code' => '200',
            'gross_amount' => '50000.00',
            'signature_key' => $this->signWebhook('BMF-A511-CANCEL', '200', '50000.00'),
            'transaction_status' => 'refund',
        ])->assertOk();

        $this->assertSame('cancelled', $pembayaran->fresh()->status);
        $this->assertSame(0, LogNotifikasi::where('id_pemesanan', $pemesanan->id_pemesanan)->where('jenis', 'refund_pembayaran')->count());
        Mail::assertNothingQueued();
        Mail::assertNothingSent();
    }

    public function test_p1_06_cek_and_tiket_show_hide_qr_consistently_during_refund_states(): void
    {
        foreach (['refund_requested', 'refund_processing'] as $idx => $state) {
            [, , , $pengunjung, $pemesanan] = $this->seedBooking(1, 50000, "p106_{$idx}");
            $pemesanan->update(['status' => 'lunas']);
            Pembayaran::create([
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'metode' => 'midtrans',
                'jumlah_bayar' => 50000,
                'midtrans_order_id' => "BMF-P106-{$idx}",
                'paid_at' => now(),
                'status' => $state,
            ]);
            Tiket::create([
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'nomor_tiket' => $pemesanan->kode_booking,
                'kode_qr' => $pemesanan->kode_booking,
                'status' => 'aktif',
            ]);

            $this->post('/cek', [
                'kode' => $pemesanan->kode_booking,
                'email' => $pengunjung->email,
            ])
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('Cek')
                    ->where('hasil.tiket.kode_qr', null)
                );

            $this->withSession(['verified_bookings' => [$pemesanan->kode_booking]])
                ->get("/tiket/{$pemesanan->kode_booking}")
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('Tiket/Show')
                    ->where('dataTiket.tiket.kode_qr', null)
                    ->where('dataTiket.payment_status', $state)
                    ->whereType('dataTiket.qr_hidden_reason', 'string')
                );
        }
    }

    public function test_p1_09_client_timeouts_transient_get_status_returns_503_and_cancel_syncs_settled_order(): void
    {
        $client = new MidtransClient();
        $client->configure();
        $this->assertSame(5, Config::$curlOptions[CURLOPT_CONNECTTIMEOUT]);
        $this->assertSame(15, Config::$curlOptions[CURLOPT_TIMEOUT]);
        $this->assertArrayHasKey(CURLOPT_HTTPHEADER, Config::$curlOptions);

        // createSnapToken returns 503 (never stale snap_token) when getStatus hits transient 5xx.
        [, , , $pengunjung, $pemesanan] = $this->seedBooking(1, 50000, 'p109a');
        Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'snap_token' => 'STALE-TOKEN-SHOULD-NOT-LEAK',
            'midtrans_order_id' => 'BMF-P109-TRANS',
            'status' => 'pending',
        ]);

        $transientMock = Mockery::mock(MidtransClient::class);
        $transientMock->shouldReceive('getStatus')
            ->once()
            ->andThrow(new RuntimeException('HTTP status code: 502 Bad Gateway', 502));
        $this->app->instance(MidtransClient::class, $transientMock);

        $this->postJson('/api/payments/snap-token', [
            'reservation_id' => $pemesanan->id_pemesanan,
            'email' => $pengunjung->email,
        ])
            ->assertStatus(503)
            ->assertJsonMissing(['snap_token' => 'STALE-TOKEN-SHOULD-NOT-LEAK']);

        // cancelReservation checks live status first and syncs to paid instead of cancelling.
        [, , , $pengunjung2, $pemesanan2] = $this->seedBooking(1, 50000, 'p109b');
        $pembayaran2 = Pembayaran::create([
            'id_pemesanan' => $pemesanan2->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-P109-PAID',
            'status' => 'pending',
        ]);

        $settledMock = Mockery::mock(MidtransClient::class);
        $settledMock->shouldReceive('getStatus')
            ->once()
            ->with('BMF-P109-PAID')
            ->andReturn(['transaction_status' => 'settlement', 'payment_type' => 'qris']);
        $settledMock->shouldNotReceive('cancelTransaction');
        $this->app->instance(MidtransClient::class, $settledMock);

        $this->postJson("/api/reservations/{$pemesanan2->id_pemesanan}/cancel", [
            'email' => $pengunjung2->email,
        ])->assertStatus(422);

        $this->assertSame('lunas', $pemesanan2->fresh()->status);
        $this->assertSame('paid', $pembayaran2->fresh()->status);
    }

    public function test_p1_10_expire_unpaid_checks_live_midtrans_status_before_expiring(): void
    {
        Mail::fake();
        // 1) Settlement in Midtrans -> syncs to paid, does NOT expire or restore quota.
        [, , $jadwal, , $paidLate] = $this->seedBooking(2, 50000, 'p110a');
        $paidLate->update(['tanggal_pemesanan' => now()->subHours(2)]);
        $pay1 = Pembayaran::create([
            'id_pemesanan' => $paidLate->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'midtrans_order_id' => 'BMF-P110-PAID',
            'expired_at' => now()->subMinutes(5),
            'status' => 'pending',
        ]);

        // 2) Network error -> skipped, NOT expired.
        [, , , , $errOrder] = $this->seedBooking(2, 50000, 'p110b');
        $errOrder->update(['tanggal_pemesanan' => now()->subHours(2)]);
        $pay2 = Pembayaran::create([
            'id_pemesanan' => $errOrder->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'midtrans_order_id' => 'BMF-P110-ERR',
            'expired_at' => now()->subMinutes(5),
            'status' => 'pending',
        ]);

        // 3) Pending past expired_at -> cancelled in Midtrans and expired locally.
        [, , , , $expOrder] = $this->seedBooking(2, 50000, 'p110c');
        $expOrder->update(['tanggal_pemesanan' => now()->subHours(2)]);
        $pay3 = Pembayaran::create([
            'id_pemesanan' => $expOrder->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'midtrans_order_id' => 'BMF-P110-EXP',
            'expired_at' => now()->subMinutes(5),
            'status' => 'pending',
        ]);

        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('getStatus')
            ->once()
            ->with('BMF-P110-PAID')
            ->andReturn(['transaction_status' => 'settlement']);
        $mock->shouldReceive('getStatus')
            ->once()
            ->with('BMF-P110-ERR')
            ->andThrow(new RuntimeException('Timeout connecting to Midtrans'));
        $mock->shouldReceive('getStatus')
            ->once()
            ->with('BMF-P110-EXP')
            ->andReturn(['transaction_status' => 'pending']);
        $mock->shouldReceive('cancelTransaction')
            ->once()
            ->with('BMF-P110-EXP')
            ->andReturn(['transaction_status' => 'cancel']);
        $this->app->instance(MidtransClient::class, $mock);

        Artisan::call('reservasi:expire-unpaid');

        $this->assertSame('lunas', $paidLate->fresh()->status);
        $this->assertSame('paid', $pay1->fresh()->status);

        $this->assertSame('menunggu', $errOrder->fresh()->status);
        $this->assertSame('pending', $pay2->fresh()->status);

        $this->assertSame('batal', $expOrder->fresh()->status);
        $this->assertSame('expired', $pay3->fresh()->status);
        $this->assertSame(20, (int) $jadwal->fresh()->sisa_kuota);
    }

    public function test_p2_07_webhook_rejects_empty_or_non_numeric_gross_amount_with_422(): void
    {
        [, , , , $pemesanan] = $this->seedBooking(1, 50000, 'p207');
        Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-P207-1',
            'status' => 'pending',
        ]);

        foreach (['', 'abc'] as $badGross) {
            $this->postJson('/api/webhooks/midtrans', [
                'order_id' => 'BMF-P207-1',
                'status_code' => '200',
                'gross_amount' => $badGross,
                'signature_key' => $this->signWebhook('BMF-P207-1', '200', $badGross),
                'transaction_status' => 'settlement',
            ])->assertStatus(422);
        }

        // Also assert whitespace-only gross_amount is rejected at service level (bypasses TrimStrings).
        try {
            app(MidtransService::class)->handleWebhook([
                'order_id' => 'BMF-P207-1',
                'status_code' => '200',
                'gross_amount' => '   ',
                'signature_key' => $this->signWebhook('BMF-P207-1', '200', '   '),
                'transaction_status' => 'settlement',
            ]);
            $this->fail('Expected 422 for whitespace gross_amount.');
        } catch (MidtransApiException $e) {
            $this->assertSame(422, $e->httpStatus);
        }

        // Also assert BookingStateMachine throws MidtransApiException directly on illegal transition.
        $this->expectException(MidtransApiException::class);
        BookingStateMachine::assertPembayaranTransition('refunded', 'paid');
    }
}
