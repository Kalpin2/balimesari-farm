<?php

namespace Tests\Feature;

use App\Mail\PembayaranLunasEtiketMail;
use App\Mail\ReservasiDibuatMail;
use App\Mail\StatusRefundMail;
use App\Mail\TiketDigunakanMail;
use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\PaketWisata;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use App\Services\EmailNotificationService;
use App\Services\MidtransClient;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class Cluster2CQueueObservabilityTest extends TestCase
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
     * @return array{Admin, Admin, PaketWisata, Jadwal, Pengunjung, Pemesanan}
     */
    private function seedBooking(int $jumlah = 2, int $harga = 50000, string $suffix = 'c'): array
    {
        $superadmin = Admin::firstOrCreate(
            ['username' => 'superadmin_2c'],
            ['nama' => 'Superadmin 2C', 'password' => 'rahasia123', 'role' => 'superadmin']
        );

        $staff = Admin::firstOrCreate(
            ['username' => 'admin_biasa_2c'],
            ['nama' => 'Admin Biasa 2C', 'password' => 'rahasia123', 'role' => 'admin']
        );

        $paket = PaketWisata::firstOrCreate(
            ['nama_paket' => 'Wisata Edukasi 2C'],
            ['deskripsi' => 'Tur kebun 2C.', 'harga' => $harga, 'status_aktif' => true]
        );

        $jadwal = Jadwal::firstOrCreate(
            [
                'id_paket' => $paket->id_paket,
                'tanggal' => now()->timezone('Asia/Makassar')->addDays(3)->toDateString(),
                'jam_mulai' => '09:00:00',
            ],
            [
                'jam_selesai' => '11:00:00',
                'kuota' => 20,
                'sisa_kuota' => 20 - $jumlah,
            ]
        );

        $pengunjung = Pengunjung::create([
            'nama' => 'Pengunjung 2C '.$suffix,
            'no_hp' => '081234567890',
            'email' => "user2c_{$suffix}@contoh.id",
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

        return [$superadmin, $staff, $paket, $jadwal, $pengunjung, $pemesanan];
    }

    private function signWebhook(string $orderId, string $statusCode, string $grossAmount): string
    {
        return hash('sha512', $orderId.$statusCode.$grossAmount.(string) config('midtrans.signature_secret_key'));
    }

    public function test_p1_12_mailables_have_retry_config_failed_hook_and_soft_delete_guard(): void
    {
        [, , , , , $pemesanan] = $this->seedBooking(2, 50000, 'mail');
        $pemesanan->update(['status' => 'lunas']);
        $tiket = Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => $pemesanan->kode_booking,
            'kode_qr' => $pemesanan->kode_booking,
            'status' => 'aktif',
        ]);

        $mailables = [
            new PembayaranLunasEtiketMail($pemesanan, $tiket),
            new ReservasiDibuatMail($pemesanan),
            new StatusRefundMail($pemesanan, 'approved', 'Alasan uji'),
            new TiketDigunakanMail($tiket),
        ];

        Log::spy();

        foreach ($mailables as $mailable) {
            $this->assertSame(3, $mailable->tries);
            $this->assertSame([10, 60, 180], $mailable->backoff);
            $this->assertSame(30, $mailable->timeout);
            $this->assertTrue($mailable->deleteWhenMissingModels);

            $mailable->failed(new RuntimeException('SMTP connection refused'));
        }

        $this->assertSame(4, LogNotifikasi::where('id_pemesanan', $pemesanan->id_pemesanan)->where('jenis', 'email_gagal')->count());

        // failed() must never throw even if idPemesanan no longer exists (FK constraint).
        $orphanMail = new ReservasiDibuatMail($pemesanan);
        $orphanMail->idPemesanan = 999999;
        $orphanMail->failed(new RuntimeException('Orphan model failure'));
        $this->assertTrue(true);

        // Soft-deleted booking/ticket skips sending PembayaranLunasEtiketMail.
        Mail::fake();
        $pemesanan->delete();
        app(EmailNotificationService::class)->sendPembayaranLunasEtiket($pemesanan->fresh(), $tiket);
        Mail::assertNothingQueued();
    }

    public function test_p1_18_midtrans_reconcile_command_supports_dry_run_and_reconciles_stuck_and_pending(): void
    {
        // Stuck refund_processing (timeout log 20 minutes ago) -> resolves to refunded
        [, , , , , $stuckResolved] = $this->seedBooking(1, 50000, 'rec1');
        $stuckResolved->update(['status' => 'lunas']);
        $payResolved = Pembayaran::create([
            'id_pemesanan' => $stuckResolved->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-REC-REFUND-OK',
            'refund_requested_at' => now()->timezone('Asia/Makassar')->subMinutes(20),
            'status' => 'refund_processing',
        ]);
        Tiket::create([
            'id_pemesanan' => $stuckResolved->id_pemesanan,
            'nomor_tiket' => $stuckResolved->kode_booking,
            'kode_qr' => $stuckResolved->kode_booking,
            'status' => 'aktif',
        ]);

        // Stuck refund_processing where Midtrans still errors -> remains refund_processing
        [, , , , , $stuckError] = $this->seedBooking(1, 50000, 'rec2');
        $stuckError->update(['status' => 'lunas']);
        $payError = Pembayaran::create([
            'id_pemesanan' => $stuckError->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-REC-REFUND-ERR',
            'refund_requested_at' => now()->timezone('Asia/Makassar')->subMinutes(20),
            'status' => 'refund_processing',
        ]);

        // Old pending order -> syncs to paid/lunas
        [, , , , , $pendingOld] = $this->seedBooking(1, 50000, 'rec3');
        $pendingOld->update(['tanggal_pemesanan' => now()->timezone('Asia/Makassar')->subMinutes(30)]);
        $payPending = Pembayaran::create([
            'id_pemesanan' => $pendingOld->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-REC-PENDING',
            'status' => 'pending',
        ]);

        // Dry-run must NOT call MidtransClient or change DB.
        $dryMock = Mockery::mock(MidtransClient::class);
        $dryMock->shouldNotReceive('getStatus');
        $this->app->instance(MidtransClient::class, $dryMock);

        Artisan::call('midtrans:reconcile', ['--dry-run' => true]);
        $output = Artisan::output();
        $this->assertStringContainsString('2 refund_processing', $output);
        $this->assertStringContainsString('1 pending', $output);
        $this->assertSame('refund_processing', $payResolved->fresh()->status);
        $this->assertSame('pending', $payPending->fresh()->status);

        // Actual run reconciles all candidates safely.
        Mail::fake();
        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('getStatus')
            ->once()
            ->with('BMF-REC-REFUND-OK')
            ->andReturn(['transaction_status' => 'refund', 'refund_amount' => '50000.00']);
        $mock->shouldReceive('getStatus')
            ->once()
            ->with('BMF-REC-REFUND-ERR')
            ->andThrow(new RuntimeException('HTTP status code: 503', 503));
        $mock->shouldReceive('getStatus')
            ->once()
            ->with('BMF-REC-PENDING')
            ->andReturn(['transaction_status' => 'settlement', 'payment_type' => 'qris']);
        $this->app->instance(MidtransClient::class, $mock);

        Artisan::call('midtrans:reconcile', ['--stuck-minutes' => 10, '--pending-minutes' => 15]);
        $this->assertSame('refunded', $payResolved->fresh()->status);
        $this->assertSame('batal', $stuckResolved->fresh()->status);
        $this->assertSame('refund_processing', $payError->fresh()->status);
        $this->assertSame('paid', $payPending->fresh()->status);
        $this->assertSame('lunas', $pendingOld->fresh()->status);
    }

    public function test_p1_18_admin_reconcile_refund_endpoint_is_superadmin_only_and_resolves_refund_processing(): void
    {
        [$superadmin, $staff, , , , $pemesanan] = $this->seedBooking(1, 50000, 'recapi');
        $pemesanan->update(['status' => 'lunas']);
        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-REC-API-1',
            'status' => 'refund_processing',
        ]);

        // Unauthenticated -> 401
        $this->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/reconcile-refund")
            ->assertUnauthorized();

        // Admin biasa -> 403
        $this->actingAs($staff, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/reconcile-refund")
            ->assertForbidden();

        // Superadmin reconciles stuck refund_processing -> 200 refunded
        Mail::fake();
        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('getStatus')
            ->once()
            ->with('BMF-REC-API-1')
            ->andReturn(['transaction_status' => 'refund', 'refund_amount' => '50000.00']);
        $this->app->instance(MidtransClient::class, $mock);

        $this->actingAs($superadmin, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/reconcile-refund")
            ->assertOk()
            ->assertJsonPath('status', 'refunded');

        $this->assertSame('refunded', $pembayaran->fresh()->status);
        $this->assertSame('batal', $pemesanan->fresh()->status);

        // Calling again when status is no longer refund_processing -> 422
        $this->actingAs($superadmin, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/reconcile-refund")
            ->assertStatus(422);
    }

    public function test_p1_18_resend_etiket_works_for_lunas_rejects_invalid_states_and_enforces_cooldown(): void
    {
        Mail::fake();
        Cache::flush();

        [, $staff, , , , $lunasBooking] = $this->seedBooking(1, 50000, 'resend1');
        $lunasBooking->update(['status' => 'lunas']);
        Pembayaran::create([
            'id_pemesanan' => $lunasBooking->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-RESEND-1',
            'paid_at' => now(),
            'status' => 'paid',
        ]);
        Tiket::create([
            'id_pemesanan' => $lunasBooking->id_pemesanan,
            'nomor_tiket' => $lunasBooking->kode_booking,
            'kode_qr' => $lunasBooking->kode_booking,
            'status' => 'aktif',
        ]);

        // Unauthenticated -> 401
        $this->postJson("/api/admin/reservations/{$lunasBooking->id_pemesanan}/resend-etiket")
            ->assertUnauthorized();

        // Admin biasa can resend e-tiket -> 200
        $this->actingAs($staff, 'admin')
            ->postJson("/api/admin/reservations/{$lunasBooking->id_pemesanan}/resend-etiket")
            ->assertOk();

        Mail::assertQueued(PembayaranLunasEtiketMail::class, 1);
        $this->assertSame(1, LogNotifikasi::where('id_pemesanan', $lunasBooking->id_pemesanan)->where('jenis', 'kirim_ulang_etiket')->count());

        // Immediate repeat -> 429 cooldown
        $this->actingAs($staff, 'admin')
            ->postJson("/api/admin/reservations/{$lunasBooking->id_pemesanan}/resend-etiket")
            ->assertStatus(429);

        // Unpaid / refund / batal bookings -> 422
        [, , , , , $unpaid] = $this->seedBooking(1, 50000, 'resend2');
        $this->actingAs($staff, 'admin')
            ->postJson("/api/admin/reservations/{$unpaid->id_pemesanan}/resend-etiket")
            ->assertStatus(422);

        [, , , , , $refunded] = $this->seedBooking(1, 50000, 'resend3');
        $refunded->update(['status' => 'batal']);
        Pembayaran::create([
            'id_pemesanan' => $refunded->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-RESEND-3',
            'status' => 'refunded',
        ]);
        $this->actingAs($staff, 'admin')
            ->postJson("/api/admin/reservations/{$refunded->id_pemesanan}/resend-etiket")
            ->assertStatus(422);
    }

    public function test_p2_08_after_commit_dry_run_expire_and_scheduler_registration(): void
    {
        $this->assertTrue(config('queue.connections.database.after_commit'));

        [, , , $jadwal, , $oldPending] = $this->seedBooking(2, 50000, 'dryexp');
        $oldPending->update(['tanggal_pemesanan' => now()->timezone('Asia/Makassar')->subHours(2)]);
        $pay = Pembayaran::create([
            'id_pemesanan' => $oldPending->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'midtrans_order_id' => 'BMF-DRY-EXP',
            'expired_at' => now()->timezone('Asia/Makassar')->subMinutes(10),
            'status' => 'pending',
        ]);

        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldNotReceive('getStatus');
        $mock->shouldNotReceive('cancelTransaction');
        $this->app->instance(MidtransClient::class, $mock);

        Artisan::call('reservasi:expire-unpaid', ['--dry-run' => true]);
        $this->assertStringContainsString('Mode dry-run: 1 pemesanan', Artisan::output());
        $this->assertSame('menunggu', $oldPending->fresh()->status);
        $this->assertSame('pending', $pay->fresh()->status);
        $this->assertSame(18, (int) $jadwal->fresh()->sisa_kuota);

        // Verify scheduler registers heartbeat & midtrans:reconcile.
        $events = app(Schedule::class)->events();
        $descriptions = array_map(fn ($e): string => (string) ($e->description ?: $e->command), $events);
        $joined = implode(' | ', $descriptions);
        $this->assertStringContainsString('scheduler-heartbeat', $joined);
        $this->assertStringContainsString('midtrans:reconcile', $joined);
    }

    public function test_p1_18_webhook_structured_logging_tracks_403_404_422_and_200_with_correlation_id(): void
    {
        Mail::fake();
        Log::spy();

        [, , , , , $pemesanan] = $this->seedBooking(1, 50000, 'wblog');
        Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-LOG-ORDER-1',
            'status' => 'pending',
        ]);

        $cid = 'req-cid-test-2c';

        // 403 bad signature
        $this->withHeader('X-Request-Id', $cid)
            ->postJson('/api/webhooks/midtrans', [
                'order_id' => 'BMF-LOG-ORDER-1',
                'status_code' => '200',
                'gross_amount' => '50000.00',
                'signature_key' => 'INVALID',
                'transaction_status' => 'settlement',
            ])->assertStatus(403);

        // 404 unknown order
        $this->withHeader('X-Request-Id', $cid)
            ->postJson('/api/webhooks/midtrans', [
                'order_id' => 'BMF-NO-SUCH-ORDER',
                'status_code' => '200',
                'gross_amount' => '50000.00',
                'signature_key' => $this->signWebhook('BMF-NO-SUCH-ORDER', '200', '50000.00'),
                'transaction_status' => 'settlement',
            ])->assertStatus(404);

        // 422 mismatched gross_amount
        $this->withHeader('X-Request-Id', $cid)
            ->postJson('/api/webhooks/midtrans', [
                'order_id' => 'BMF-LOG-ORDER-1',
                'status_code' => '200',
                'gross_amount' => '10000.00',
                'signature_key' => $this->signWebhook('BMF-LOG-ORDER-1', '200', '10000.00'),
                'transaction_status' => 'settlement',
            ])->assertStatus(422);

        // 200 settlement success
        $this->withHeader('X-Request-Id', $cid)
            ->postJson('/api/webhooks/midtrans', [
                'order_id' => 'BMF-LOG-ORDER-1',
                'status_code' => '200',
                'gross_amount' => '50000.00',
                'signature_key' => $this->signWebhook('BMF-LOG-ORDER-1', '200', '50000.00'),
                'transaction_status' => 'settlement',
            ])->assertOk();

        Log::shouldHaveReceived('warning')
            ->withArgs(fn (string $msg, array $ctx): bool => str_contains($msg, 'signature') && ($ctx['correlation_id'] ?? null) === $cid && ($ctx['http_status'] ?? null) === 403)
            ->once();
        Log::shouldHaveReceived('warning')
            ->withArgs(fn (string $msg, array $ctx): bool => str_contains($msg, 'order_id') && ($ctx['correlation_id'] ?? null) === $cid && ($ctx['http_status'] ?? null) === 404)
            ->once();
        Log::shouldHaveReceived('warning')
            ->withArgs(fn (string $msg, array $ctx): bool => str_contains($msg, 'nominal') && ($ctx['correlation_id'] ?? null) === $cid && ($ctx['http_status'] ?? null) === 422)
            ->once();
        Log::shouldHaveReceived('info')
            ->withArgs(fn (string $msg, array $ctx): bool => str_contains($msg, 'diproses') && ($ctx['correlation_id'] ?? null) === $cid && ($ctx['midtrans_order_id'] ?? null) === 'BMF-LOG-ORDER-1')
            ->once();
    }

    public function test_p2_13_admin_audit_logs_dashboard_health_and_minimal_public_up(): void
    {
        Log::spy();
        [$superadmin] = $this->seedBooking(1, 50000, 'health');

        // Public /up must NOT leak queue/scheduler/health metrics.
        $upBody = $this->get('/up')->assertOk()->getContent();
        $this->assertStringNotContainsString('pending_jobs', (string) $upBody);
        $this->assertStringNotContainsString('failed_jobs', (string) $upBody);
        $this->assertStringNotContainsString('scheduler_heartbeat', (string) $upBody);

        // Seed 1 pending job, 1 failed job, and fresh heartbeat.
        DB::table('jobs')->insert([
            'queue' => 'default',
            'payload' => '{}',
            'attempts' => 0,
            'available_at' => time(),
            'created_at' => time(),
        ]);
        DB::table('failed_jobs')->insert([
            'uuid' => '00000000-0000-0000-0000-000000000001',
            'connection' => 'database',
            'queue' => 'default',
            'payload' => '{}',
            'exception' => 'Test failure',
            'failed_at' => now(),
        ]);
        $heartbeat = now()->timezone('Asia/Makassar')->toIso8601String();
        Cache::put('bmf:scheduler:last_heartbeat', $heartbeat, 300);

        $this->actingAs($superadmin, 'admin')
            ->get('/admin/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Dashboard')
                ->where('systemHealth.pending_jobs', 1)
                ->where('systemHealth.failed_jobs', 1)
                ->where('systemHealth.scheduler_heartbeat_at', $heartbeat)
                ->where('systemHealth.scheduler_healthy', true)
            );

        // Verify admin audit trail log for paket store/update/destroy + trash restore.
        $this->actingAs($superadmin, 'admin')
            ->post('/admin/paket', [
                'nama_paket' => 'Paket Audit 2C',
                'deskripsi' => 'Deskripsi uji audit 2C.',
                'harga' => 45000,
                'status_aktif' => true,
            ])
            ->assertRedirect(route('admin.paket'));

        $paketBaru = PaketWisata::where('nama_paket', 'Paket Audit 2C')->firstOrFail();

        $this->actingAs($superadmin, 'admin')
            ->delete("/admin/paket/{$paketBaru->id_paket}")
            ->assertRedirect(route('admin.paket'));

        $this->actingAs($superadmin, 'admin')
            ->post("/admin/tempat-sampah/paket/{$paketBaru->id_paket}/restore")
            ->assertRedirect(route('admin.trash'));

        Log::shouldHaveReceived('info')
            ->withArgs(fn (string $msg, array $ctx): bool => $msg === 'Admin action audit.' && ($ctx['event'] ?? null) === 'paket_store')
            ->once();
        Log::shouldHaveReceived('info')
            ->withArgs(fn (string $msg, array $ctx): bool => $msg === 'Admin action audit.' && ($ctx['event'] ?? null) === 'paket_soft_delete')
            ->once();
        Log::shouldHaveReceived('info')
            ->withArgs(fn (string $msg, array $ctx): bool => $msg === 'Admin action audit.' && ($ctx['event'] ?? null) === 'trash_restore')
            ->once();
    }
}
