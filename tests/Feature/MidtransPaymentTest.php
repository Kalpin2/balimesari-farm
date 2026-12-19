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
use App\Services\MidtransClient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class MidtransPaymentTest extends TestCase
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
            'midtrans.signature_secret_key' => 'SB-Mid-server-TEST-SECRET-KEY',
            'midtrans.snap_url' => 'https://app.sandbox.midtrans.com/snap/snap.js',
        ]);
    }

    /**
     * @return array{Admin, Jadwal, Pengunjung, Pemesanan}
     */
    private function seedReservation(int $jumlah = 2, int $harga = 35000, string $emailSuffix = ''): array
    {
        $admin = Admin::firstOrCreate(
            ['username' => 'admin_midtrans'],
            [
                'nama' => 'Admin BMF',
                'password' => 'rahasia123',
                'role' => 'superadmin',
            ]
        );

        $paket = PaketWisata::firstOrCreate(
            ['nama_paket' => 'Wisata Kebun Anggur'],
            [
                'deskripsi' => 'Tur kebun anggur.',
                'harga' => $harga,
                'status_aktif' => true,
            ]
        );

        $jadwal = Jadwal::firstOrCreate(
            [
                'id_paket' => $paket->id_paket,
                'tanggal' => now()->addDay()->toDateString(),
                'jam_mulai' => '08:00:00',
            ],
            [
                'jam_selesai' => '10:00:00',
                'kuota' => 20,
                'sisa_kuota' => 20 - $jumlah,
            ]
        );

        $pengunjung = Pengunjung::create([
            'nama' => 'Ni Luh Sari',
            'no_hp' => '081234567890',
            'email' => "sari{$emailSuffix}@contoh.id",
            'instansi' => 'Keluarga Sari',
        ]);

        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => $jumlah,
            'total_biaya' => $harga * $jumlah,
            'status' => 'menunggu',
        ]);

        return [$admin, $jadwal, $pengunjung, $pemesanan];
    }

    private function signWebhook(string $orderId, string $statusCode, string $grossAmount, ?string $secret = null): string
    {
        $key = $secret ?? (string) config('midtrans.signature_secret_key');

        return hash('sha512', $orderId.$statusCode.$grossAmount.$key);
    }

    public function test_snap_token_uses_server_side_amount_and_never_exposes_server_keys(): void
    {
        [, , $pengunjung, $pemesanan] = $this->seedReservation(jumlah: 2, harga: 35000);

        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('getSnapToken')
            ->once()
            ->withArgs(function (array $params) use ($pengunjung): bool {
                return ($params['transaction_details']['gross_amount'] ?? null) === 70000
                    && ($params['customer_details']['email'] ?? null) === $pengunjung->email
                    && ($params['item_details'][0]['price'] ?? null) === 35000
                    && ($params['item_details'][0]['quantity'] ?? null) === 2;
            })
            ->andReturn('snap-token-sandbox-123');
        $this->app->instance(MidtransClient::class, $mock);

        // Unauthorized request without session or matching email -> 403
        $this->postJson('/api/payments/snap-token', [
            'reservation_id' => $pemesanan->id_pemesanan,
            'gross_amount' => 1, // Manipulasi client harus diabaikan
        ])->assertForbidden();

        // Authorized request with matching email
        $response = $this->postJson('/api/payments/snap-token', [
            'reservation_id' => $pemesanan->id_pemesanan,
            'email' => $pengunjung->email,
            'gross_amount' => 1, // Manipulasi client harus diabaikan
        ]);

        $response->assertOk()
            ->assertJsonPath('snap_token', 'snap-token-sandbox-123')
            ->assertJsonPath('gross_amount', 70000)
            ->assertJsonPath('client_key', 'SB-Mid-client-TEST-PUBLIC-KEY')
            ->assertJsonMissing(['server_key'])
            ->assertJsonMissing(['signature_secret_key']);

        $this->assertStringNotContainsString('SB-Mid-server-TEST-SECRET-KEY', $response->getContent());

        $pembayaran = Pembayaran::where('id_pemesanan', $pemesanan->id_pemesanan)->firstOrFail();
        $this->assertSame('midtrans', $pembayaran->metode);
        $this->assertSame('snap-token-sandbox-123', $pembayaran->snap_token);
        $this->assertNotEmpty($pembayaran->midtrans_order_id);
        $this->assertSame('pending', $pembayaran->status);

        // Inertia page also never leaks server_key or signature_secret_key (verified via POST)
        $this->post("/pembayaran/{$pemesanan->kode_booking}/verifikasi", [
            'email' => $pengunjung->email,
        ])->assertRedirect("/pembayaran/{$pemesanan->kode_booking}");

        $pageRes = $this->get("/pembayaran/{$pemesanan->kode_booking}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Reservasi/Pembayaran')
                ->where('midtrans.client_key', 'SB-Mid-client-TEST-PUBLIC-KEY')
                ->missing('midtrans.server_key')
                ->missing('midtrans.signature_secret_key')
            );
        $this->assertStringNotContainsString('SB-Mid-server-TEST-SECRET-KEY', $pageRes->getContent());
    }

    public function test_webhook_rejects_invalid_sha512_signature_with_403_and_accepts_valid_signature(): void
    {
        [, , , $pemesanan] = $this->seedReservation();
        $orderId = 'BMF-001-20261218-ABCD';

        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 70000,
            'snap_token' => 'snap-tok-1',
            'midtrans_order_id' => $orderId,
            'status' => 'pending',
        ]);

        // Invalid signature -> 403
        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $orderId,
            'status_code' => '200',
            'gross_amount' => '70000.00',
            'transaction_status' => 'settlement',
            'transaction_id' => 'txn-invalid',
            'payment_type' => 'qris',
            'signature_key' => 'forged-signature-key',
        ])->assertForbidden();

        $pembayaran->refresh();
        $pemesanan->refresh();
        $this->assertSame('pending', $pembayaran->status);
        $this->assertSame('menunggu', $pemesanan->status);
        $this->assertSame(0, Tiket::count());

        // Valid SHA-512 signature using dedicated signature_secret_key -> 200 & paid
        config(['midtrans.signature_secret_key' => 'DEDICATED-SIG-SECRET']);
        $validSig = $this->signWebhook($orderId, '200', '70000.00', 'DEDICATED-SIG-SECRET');

        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $orderId,
            'status_code' => '200',
            'gross_amount' => '70000.00',
            'transaction_status' => 'settlement',
            'transaction_id' => 'txn-valid-001',
            'payment_type' => 'qris',
            'signature_key' => $validSig,
        ])->assertOk()
            ->assertJsonPath('data.status', 'paid')
            ->assertJsonPath('data.reservation_status', 'lunas');

        $pembayaran->refresh();
        $pemesanan->refresh();

        $this->assertSame('paid', $pembayaran->status);
        $this->assertSame('qris', $pembayaran->payment_type);
        $this->assertSame('txn-valid-001', $pembayaran->midtrans_transaction_id);
        $this->assertNotNull($pembayaran->paid_at);
        $this->assertSame('lunas', $pemesanan->status);
        $this->assertSame(1, Tiket::where('id_pemesanan', $pemesanan->id_pemesanan)->count());
    }

    public function test_webhook_is_idempotent_and_ignores_duplicate_or_out_of_order_notifications(): void
    {
        [, , , $pemesanan] = $this->seedReservation();
        $orderId = 'BMF-001-IDEM-0001';

        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 70000,
            'snap_token' => 'snap-tok-idem',
            'midtrans_order_id' => $orderId,
            'status' => 'pending',
        ]);

        $sig200 = $this->signWebhook($orderId, '200', '70000.00');
        $payloadPaid = [
            'order_id' => $orderId,
            'status_code' => '200',
            'gross_amount' => '70000.00',
            'transaction_status' => 'capture',
            'fraud_status' => 'accept',
            'transaction_id' => 'txn-idem-1',
            'payment_type' => 'credit_card',
            'signature_key' => $sig200,
        ];

        // First webhook -> paid
        $this->postJson('/api/webhooks/midtrans', $payloadPaid)->assertOk();
        $firstPaidAt = $pembayaran->fresh()->paid_at?->toIso8601String();

        // Second identical webhook -> idempotent (no duplicate ticket/log, paid_at unchanged)
        $this->postJson('/api/webhooks/midtrans', $payloadPaid)->assertOk();

        // Out-of-order pending & expire webhooks after paid -> must be ignored
        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $orderId,
            'status_code' => '201',
            'gross_amount' => '70000.00',
            'transaction_status' => 'pending',
            'transaction_id' => 'txn-idem-1',
            'payment_type' => 'credit_card',
            'signature_key' => $this->signWebhook($orderId, '201', '70000.00'),
        ])->assertOk();

        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $orderId,
            'status_code' => '202',
            'gross_amount' => '70000.00',
            'transaction_status' => 'expire',
            'transaction_id' => 'txn-idem-1',
            'payment_type' => 'credit_card',
            'signature_key' => $this->signWebhook($orderId, '202', '70000.00'),
        ])->assertOk();

        $pembayaran->refresh();
        $pemesanan->refresh();

        $this->assertSame('paid', $pembayaran->status);
        $this->assertSame($firstPaidAt, $pembayaran->paid_at?->toIso8601String());
        $this->assertSame('lunas', $pemesanan->status);
        $this->assertSame(1, Tiket::count());
        $this->assertSame(1, LogNotifikasi::where('jenis', 'verifikasi_pembayaran')->count());

        // Refund webhook -> transitions to refunded, then subsequent settlement webhook is ignored
        $this->postJson('/api/webhooks/midtrans', [
            'order_id' => $orderId,
            'status_code' => '200',
            'gross_amount' => '70000.00',
            'transaction_status' => 'refund',
            'transaction_id' => 'txn-idem-1',
            'payment_type' => 'credit_card',
            'signature_key' => $sig200,
        ])->assertOk();

        $this->postJson('/api/webhooks/midtrans', $payloadPaid)->assertOk();

        $pembayaran->refresh();
        $this->assertSame('refunded', $pembayaran->status);
        $this->assertNotNull($pembayaran->refunded_at);
    }

    public function test_active_sync_updates_payment_status_without_webhook_tunnel(): void
    {
        [, , $pengunjung, $pemesanan] = $this->seedReservation();
        $orderId = 'BMF-001-SYNC-0001';

        Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 70000,
            'snap_token' => 'snap-sync',
            'midtrans_order_id' => $orderId,
            'status' => 'pending',
        ]);

        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('getStatus')
            ->once()
            ->with($orderId)
            ->andReturn([
                'transaction_status' => 'settlement',
                'payment_type' => 'gopay',
                'transaction_id' => 'txn-sync-777',
            ]);
        $this->app->instance(MidtransClient::class, $mock);

        $this->postJson("/api/reservations/{$pemesanan->id_pemesanan}/sync-payment", [
            'email' => $pengunjung->email,
        ])->assertOk()
            ->assertJsonPath('status', 'paid')
            ->assertJsonPath('reservation_status', 'lunas')
            ->assertJsonPath('payment_type', 'gopay')
            ->assertJsonPath('midtrans_transaction_id', 'txn-sync-777');

        $this->assertSame('lunas', $pemesanan->fresh()->status);
        $this->assertSame(1, Tiket::where('id_pemesanan', $pemesanan->id_pemesanan)->count());
    }

    public function test_cancel_pending_reservation_calls_midtrans_and_handles_404_gracefully(): void
    {
        // Case 1: Transaction exists on Midtrans -> cancel succeeds & restores quota
        [, $jadwal1, $pengunjung1, $pemesanan1] = $this->seedReservation(jumlah: 3);
        $orderId1 = 'BMF-CANCEL-EXISTS-1';

        Pembayaran::create([
            'id_pemesanan' => $pemesanan1->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 105000,
            'snap_token' => 'snap-cancel-1',
            'midtrans_order_id' => $orderId1,
            'status' => 'pending',
        ]);

        // Case 2: Midtrans returns 404 (user closed Snap popup before picking payment method)
        [, $jadwal2, $pengunjung2, $pemesanan2] = $this->seedReservation(jumlah: 2, emailSuffix: '2');
        $orderId2 = 'BMF-CANCEL-404-2';

        Pembayaran::create([
            'id_pemesanan' => $pemesanan2->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 70000,
            'snap_token' => 'snap-cancel-2',
            'midtrans_order_id' => $orderId2,
            'status' => 'pending',
        ]);

        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('getStatus')
            ->once()
            ->with($orderId1)
            ->andReturn(['status_code' => '200', 'transaction_status' => 'pending']);
        $mock->shouldReceive('cancelTransaction')
            ->once()
            ->with($orderId1)
            ->andReturn(['status_code' => '200', 'transaction_status' => 'cancel']);
        $mock->shouldReceive('getStatus')
            ->once()
            ->with($orderId2)
            ->andReturn(['status_code' => '200', 'transaction_status' => 'pending']);
        $mock->shouldReceive('cancelTransaction')
            ->once()
            ->with($orderId2)
            ->andThrow(new RuntimeException("Midtrans API is returning API error. HTTP status code: 404 API response: {\"status_code\":\"404\",\"status_message\":\"Transaction doesn't exist.\"}", 404));
        $this->app->instance(MidtransClient::class, $mock);

        $this->postJson("/api/reservations/{$pemesanan1->id_pemesanan}/cancel", [
            'email' => $pengunjung1->email,
        ])->assertOk()
            ->assertJsonPath('status', 'cancelled')
            ->assertJsonPath('reservation_status', 'batal');

        $this->assertSame('batal', $pemesanan1->fresh()->status);
        $this->assertSame('cancelled', $pemesanan1->pembayaran->fresh()->status);
        $this->assertSame(20, (int) $jadwal1->fresh()->sisa_kuota);

        $this->postJson("/api/reservations/{$pemesanan2->id_pemesanan}/cancel", [
            'email' => $pengunjung2->email,
        ])->assertOk()
            ->assertJsonPath('status', 'cancelled')
            ->assertJsonPath('reservation_status', 'batal');

        $this->assertSame('batal', $pemesanan2->fresh()->status);
        $this->assertSame('cancelled', $pemesanan2->pembayaran->fresh()->status);
        $this->assertSame(20, (int) $jadwal2->fresh()->sisa_kuota);
    }

    public function test_admin_refund_requires_auth_handles_success_and_graceful_midtrans_failure(): void
    {
        [$admin, $jadwal, , $pemesanan] = $this->seedReservation(jumlah: 2, harga: 50000);
        $orderId = 'BMF-REFUND-001';

        $pemesanan->update(['status' => 'lunas']);
        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'snap_token' => 'snap-ref-1',
            'midtrans_order_id' => $orderId,
            'midtrans_transaction_id' => 'txn-ref-1',
            'payment_type' => 'gopay',
            'paid_at' => now(),
            'waktu_bayar' => now(),
            'status' => 'paid',
        ]);

        $tiket = Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => 'TKT-0001',
            'kode_qr' => 'qr-refund-test',
            'status' => 'aktif',
        ]);

        // Unauthenticated request -> 401
        $this->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/refund", [
            'reason' => 'Permintaan pelanggan',
        ])->assertUnauthorized();

        // Midtrans manual verify/reject endpoints must block Midtrans transactions
        $this->actingAs($admin, 'admin')
            ->from('/admin/pembayaran')
            ->post("/admin/pembayaran/{$pembayaran->id_pembayaran}/verify")
            ->assertRedirect('/admin/pembayaran')
            ->assertSessionHasErrors('pembayaran');

        // Bind a single mock with ordered expectations: 1st call fails (412 VA), 2nd call succeeds (200)
        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('refundTransaction')
            ->once()
            ->ordered()
            ->andThrow(new RuntimeException('HTTP status code: 412 API response: {"status_code":"412","status_message":"Merchant cannot modify the status of the transaction. Direct refund is not supported."}', 412));
        $mock->shouldReceive('refundTransaction')
            ->once()
            ->ordered()
            ->withArgs(function (string $id, array $params) use ($orderId): bool {
                return $id === $orderId
                    && ($params['amount'] ?? null) === 100000
                    && ($params['reason'] ?? null) === 'Cuaca ekstrem'
                    && ! empty($params['refund_key']);
            })
            ->andReturn(['status_code' => '200', 'transaction_status' => 'refund']);
        $this->app->instance(MidtransClient::class, $mock);

        // Case A: Midtrans rejects refund (e.g., Virtual Account doesn't support direct API refund)
        $this->actingAs($admin, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/refund", [
                'reason' => 'Cuaca ekstrem',
            ])
            ->assertStatus(422)
            ->assertJsonStructure(['message']);

        // DB remains paid when Midtrans refund fails
        $this->assertSame('paid', $pembayaran->fresh()->status);
        $this->assertSame('lunas', $pemesanan->fresh()->status);
        $this->assertSame('aktif', $tiket->fresh()->status);

        // Case B: Midtrans refund succeeds
        $this->actingAs($admin, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/refund", [
                'reason' => 'Cuaca ekstrem',
            ])
            ->assertOk()
            ->assertJsonPath('status', 'refunded')
            ->assertJsonPath('reservation_status', 'batal')
            ->assertJsonPath('refund_reason', 'Cuaca ekstrem');

        $pembayaran->refresh();
        $pemesanan->refresh();
        $tiket->refresh();
        $jadwal->refresh();

        $this->assertSame('refunded', $pembayaran->status);
        $this->assertNotNull($pembayaran->refunded_at);
        $this->assertSame('Cuaca ekstrem', $pembayaran->refund_reason);
        $this->assertSame('batal', $pemesanan->status);
        $this->assertSame('batal', $tiket->status);
        $this->assertSame(20, (int) $jadwal->sisa_kuota);
        $this->assertSame(1, LogNotifikasi::where('jenis', 'refund_pembayaran')->count());
    }

    public function test_user_can_request_refund_when_paid_and_ticket_unused_and_blocked_otherwise(): void
    {
        [, $jadwal, $pengunjung, $pemesanan] = $this->seedReservation(jumlah: 2, harga: 40000);
        $pemesanan->update(['status' => 'lunas']);

        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 80000,
            'snap_token' => 'snap-req-1',
            'midtrans_order_id' => 'BMF-REQ-001',
            'midtrans_transaction_id' => 'txn-req-1',
            'payment_type' => 'qris',
            'paid_at' => now(),
            'waktu_bayar' => now(),
            'refund_rejected_reason' => 'Alasan lama',
            'status' => 'paid',
        ]);

        $tiket = Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => 'TKT-0101',
            'kode_qr' => 'qr-req-1',
            'status' => 'aktif',
        ]);

        // Ensure Midtrans API is NOT called during user refund request
        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldNotReceive('refundTransaction');
        $this->app->instance(MidtransClient::class, $mock);

        // Unauthorized stranger -> 403
        $this->postJson("/api/reservations/{$pemesanan->id_pemesanan}/request-refund", [
            'reason' => 'Ingin membatalkan kunjungan',
        ])->assertForbidden();

        // Authorized owner -> 200 & status becomes refund_requested (ticket & quota untouched)
        $this->postJson("/api/reservations/{$pemesanan->id_pemesanan}/request-refund", [
            'email' => $pengunjung->email,
            'reason' => 'Jadwal keluarga mendadak berubah',
        ])->assertOk()
            ->assertJsonPath('status', 'refund_requested')
            ->assertJsonPath('refund_reason', 'Jadwal keluarga mendadak berubah')
            ->assertJsonPath('refund_rejected_reason', null);

        $pembayaran->refresh();
        $pemesanan->refresh();
        $tiket->refresh();
        $jadwal->refresh();

        $this->assertSame('refund_requested', $pembayaran->status);
        $this->assertSame('Jadwal keluarga mendadak berubah', $pembayaran->refund_reason);
        $this->assertNotNull($pembayaran->refund_requested_at);
        $this->assertNull($pembayaran->refund_rejected_reason);
        $this->assertSame('lunas', $pemesanan->status);
        $this->assertSame('aktif', $tiket->status);
        $this->assertSame(18, (int) $jadwal->sisa_kuota);

        // Submitting again while already refund_requested -> 422
        $this->postJson("/api/reservations/{$pemesanan->id_pemesanan}/request-refund", [
            'email' => $pengunjung->email,
            'reason' => 'Ajukan ulang lagi',
        ])->assertStatus(422);

        // Used ticket cannot request refund even if status is paid -> 422
        $pembayaran->update(['status' => 'paid']);
        $tiket->update(['status' => 'digunakan']);

        $this->postJson("/api/reservations/{$pemesanan->id_pemesanan}/request-refund", [
            'email' => $pengunjung->email,
            'reason' => 'Sudah check-in tapi minta refund',
        ])->assertStatus(422);
    }

    public function test_admin_can_approve_refund_requested_using_default_user_reason(): void
    {
        [$admin, $jadwal, , $pemesanan] = $this->seedReservation(jumlah: 3, harga: 30000);
        $orderId = 'BMF-APPROVE-REQ-1';
        $pemesanan->update(['status' => 'lunas']);

        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 90000,
            'snap_token' => 'snap-app-1',
            'midtrans_order_id' => $orderId,
            'midtrans_transaction_id' => 'txn-app-1',
            'payment_type' => 'gopay',
            'paid_at' => now(),
            'waktu_bayar' => now(),
            'refund_reason' => 'Anak sakit mendadak',
            'refund_requested_at' => now(),
            'status' => 'refund_requested',
        ]);

        $tiket = Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => 'TKT-0102',
            'kode_qr' => 'qr-app-1',
            'status' => 'aktif',
        ]);

        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('refundTransaction')
            ->once()
            ->withArgs(function (string $id, array $params) use ($orderId): bool {
                return $id === $orderId
                    && ($params['amount'] ?? null) === 90000
                    && ($params['reason'] ?? null) === 'Anak sakit mendadak'
                    && ! empty($params['refund_key']);
            })
            ->andReturn(['status_code' => '200', 'transaction_status' => 'refund']);
        $this->app->instance(MidtransClient::class, $mock);

        // Admin approves without overriding reason -> defaults to user's refund_reason
        $this->actingAs($admin, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/refund", [])
            ->assertOk()
            ->assertJsonPath('status', 'refunded')
            ->assertJsonPath('reservation_status', 'batal')
            ->assertJsonPath('refund_reason', 'Anak sakit mendadak');

        $this->assertSame('refunded', $pembayaran->fresh()->status);
        $this->assertNotNull($pembayaran->fresh()->refunded_at);
        $this->assertSame('batal', $pemesanan->fresh()->status);
        $this->assertSame('batal', $tiket->fresh()->status);
        $this->assertSame(20, (int) $jadwal->fresh()->sisa_kuota);
    }

    public function test_admin_can_reject_refund_requested_and_keeps_ticket_active(): void
    {
        [$admin, $jadwal, , $pemesanan] = $this->seedReservation(jumlah: 2, harga: 35000);
        $pemesanan->update(['status' => 'lunas']);

        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 70000,
            'snap_token' => 'snap-rej-1',
            'midtrans_order_id' => 'BMF-REJ-REQ-1',
            'midtrans_transaction_id' => 'txn-rej-1',
            'payment_type' => 'qris',
            'paid_at' => now(),
            'waktu_bayar' => now(),
            'refund_reason' => 'Berubah pikiran',
            'refund_requested_at' => now(),
            'status' => 'refund_requested',
        ]);

        $tiket = Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => 'TKT-0103',
            'kode_qr' => 'qr-rej-1',
            'status' => 'aktif',
        ]);

        // Unauthenticated -> 401
        $this->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/reject-refund", [
            'rejection_reason' => 'Sudah lewat batas H-1',
        ])->assertUnauthorized();

        // Admin rejects refund request -> status returns to paid, ticket stays aktif
        $this->actingAs($admin, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/reject-refund", [
                'rejection_reason' => 'Sudah lewat batas H-1 kunjungan',
            ])
            ->assertOk()
            ->assertJsonPath('status', 'paid')
            ->assertJsonPath('reservation_status', 'lunas')
            ->assertJsonPath('refund_rejected_reason', 'Sudah lewat batas H-1 kunjungan');

        $pembayaran->refresh();
        $pemesanan->refresh();
        $tiket->refresh();
        $jadwal->refresh();

        $this->assertSame('paid', $pembayaran->status);
        $this->assertSame('Sudah lewat batas H-1 kunjungan', $pembayaran->refund_rejected_reason);
        $this->assertSame('lunas', $pemesanan->status);
        $this->assertSame('aktif', $tiket->status);
        $this->assertSame(18, (int) $jadwal->sisa_kuota);
        $this->assertSame(1, LogNotifikasi::where('jenis', 'penolakan_refund')->count());

        // Rejecting again when status is no longer refund_requested -> 422
        $this->actingAs($admin, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/reject-refund", [
                'rejection_reason' => 'Tolak dua kali',
            ])
            ->assertStatus(422);
    }

    public function test_laporan_excludes_refunded_and_cancelled_transactions_from_revenue(): void
    {
        [$admin, , , $paidOrder] = $this->seedReservation(jumlah: 2, harga: 50000, emailSuffix: 'rev1');
        $paidOrder->update(['status' => 'lunas']);
        Pembayaran::create([
            'id_pemesanan' => $paidOrder->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'midtrans_order_id' => 'BMF-REV-PAID',
            'paid_at' => now(),
            'waktu_bayar' => now(),
            'status' => 'paid',
        ]);

        [, , , $refundedOrder] = $this->seedReservation(jumlah: 2, harga: 50000, emailSuffix: 'rev2');
        $refundedOrder->update(['status' => 'batal']);
        Pembayaran::create([
            'id_pemesanan' => $refundedOrder->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'midtrans_order_id' => 'BMF-REV-REFUND',
            'refunded_at' => now(),
            'refund_reason' => 'Refund test',
            'status' => 'refunded',
        ]);

        [, , , $cancelledOrder] = $this->seedReservation(jumlah: 2, harga: 50000, emailSuffix: 'rev3');
        $cancelledOrder->update(['status' => 'batal']);
        Pembayaran::create([
            'id_pemesanan' => $cancelledOrder->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'midtrans_order_id' => 'BMF-REV-CANCEL',
            'status' => 'cancelled',
        ]);

        $this->actingAs($admin, 'admin')
            ->get('/admin/laporan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Laporan')
                ->where('laporan.summary.pendapatan', 100000)
            );
    }
}
