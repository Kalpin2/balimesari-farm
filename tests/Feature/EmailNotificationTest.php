<?php

namespace Tests\Feature;

use App\Mail\PembayaranLunasEtiketMail;
use App\Mail\ReservasiDibuatMail;
use App\Mail\StatusRefundMail;
use App\Mail\TiketDigunakanMail;
use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use App\Services\MidtransClient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class EmailNotificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'midtrans.server_key' => 'SB-Mid-server-EMAIL-TEST',
            'midtrans.client_key' => 'SB-Mid-client-EMAIL-TEST',
            'midtrans.signature_secret_key' => 'SB-Mid-server-EMAIL-TEST',
            'midtrans.is_production' => false,
        ]);
    }

    private function createSchedule(): array
    {
        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Kebun Anggur',
            'deskripsi' => 'Tur kebun anggur.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDays(2)->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 20,
            'sisa_kuota' => 20,
        ]);

        return [$paket, $jadwal];
    }

    public function test_reservasi_created_sends_pending_email_once_even_on_idempotent_double_submit(): void
    {
        Mail::fake();
        [, $jadwal] = $this->createSchedule();
        $idemKey = (string) Str::uuid();

        $payload = [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 2,
            'nama' => 'Putu Email',
            'no_hp' => '081234567890',
            'email' => 'putu.email@contoh.id',
            'instansi' => 'Keluarga Putu',
            'setuju' => true,
            'idempotency_key' => $idemKey,
        ];

        $this->post('/reservasi', $payload)->assertRedirect();
        // Double submit with same idempotency_key must NOT send duplicate email
        $this->post('/reservasi', $payload)->assertRedirect();

        Mail::assertQueued(ReservasiDibuatMail::class, 1);
        Mail::assertQueued(ReservasiDibuatMail::class, function (ReservasiDibuatMail $mail): bool {
            $html = $mail->render();

            return $mail->hasTo('putu.email@contoh.id')
                && preg_match('/^BMF\d{8}$/', $mail->kodeBooking) === 1
                && str_contains($html, $mail->kodeBooking)
                && str_contains($html, 'Wisata Kebun Anggur')
                && str_contains($html, '/pembayaran/');
        });
    }

    public function test_paid_webhook_sends_etiket_email_once_with_png_qr_cid_and_ticket_details(): void
    {
        Mail::fake();
        [, $jadwal] = $this->createSchedule();

        $pengunjung = Pengunjung::create([
            'nama' => 'Kadek Tiket',
            'no_hp' => '081211112222',
            'email' => 'kadek.tiket@contoh.id',
            'instansi' => null,
        ]);

        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 3,
            'total_biaya' => 105000,
            'status' => 'menunggu',
        ]);

        $orderId = 'BMF-EMAIL-PAID-001';
        Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 105000,
            'snap_token' => 'snap-email-1',
            'midtrans_order_id' => $orderId,
            'status' => 'pending',
        ]);

        $sig = hash('sha512', $orderId.'200'.'105000.00'.'SB-Mid-server-EMAIL-TEST');
        $webhookPayload = [
            'order_id' => $orderId,
            'status_code' => '200',
            'gross_amount' => '105000.00',
            'transaction_status' => 'settlement',
            'transaction_id' => 'txn-email-paid-1',
            'payment_type' => 'qris',
            'signature_key' => $sig,
        ];

        // First webhook -> transitions to paid & sends E-Tiket email
        $this->postJson('/api/webhooks/midtrans', $webhookPayload)->assertOk();
        // Duplicate webhook -> idempotent, must NOT send second email
        $this->postJson('/api/webhooks/midtrans', $webhookPayload)->assertOk();

        Mail::assertQueued(PembayaranLunasEtiketMail::class, 1);
        Mail::assertQueued(PembayaranLunasEtiketMail::class, function (PembayaranLunasEtiketMail $mail) use ($pemesanan): bool {
            $pngMagicHeader = "\x89PNG\r\n\x1a\n";
            $qrPngBinary = (string) ($mail->content()->with['qrPngBinary'] ?? '');
            $isPng = str_starts_with($qrPngBinary, $pngMagicHeader) && strlen($qrPngBinary) > 100;

            return $mail->hasTo('kadek.tiket@contoh.id')
                && $isPng
                && $mail->kodeBooking === $pemesanan->kode_booking
                && $mail->nomorTiket === $pemesanan->kode_booking
                && $mail->jumlahPengunjung === 3;
        });
    }

    public function test_refund_approved_and_rejected_send_status_refund_emails_with_reason(): void
    {
        Mail::fake();
        [, $jadwal] = $this->createSchedule();

        $admin = Admin::create([
            'nama' => 'Admin Mail',
            'username' => 'admin_mail_test',
            'password' => 'rahasia123',
            'role' => 'superadmin',
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Komang Refund',
            'no_hp' => '081233334444',
            'email' => 'komang.refund@contoh.id',
            'instansi' => null,
        ]);

        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 2,
            'total_biaya' => 70000,
            'status' => 'lunas',
        ]);

        $orderId = 'BMF-EMAIL-REF-001';
        $pembayaran = Pembayaran::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 70000,
            'snap_token' => 'snap-ref-email',
            'midtrans_order_id' => $orderId,
            'payment_type' => 'gopay',
            'paid_at' => now(),
            'refund_reason' => 'Jadwal bentrok',
            'refund_requested_at' => now(),
            'status' => 'refund_requested',
        ]);

        // 1. Admin rejects refund -> sends rejected StatusRefundMail
        $this->actingAs($admin, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/reject-refund", [
                'rejection_reason' => 'Melewati batas pembatalan H-1',
            ])
            ->assertOk();

        Mail::assertQueued(StatusRefundMail::class, function (StatusRefundMail $mail): bool {
            return $mail->hasTo('komang.refund@contoh.id')
                && $mail->disetujui === false
                && $mail->catatan === 'Melewati batas pembatalan H-1';
        });

        // 2. Admin approves refund -> sends approved StatusRefundMail
        $mock = Mockery::mock(MidtransClient::class);
        $mock->shouldReceive('refundTransaction')
            ->once()
            ->andReturn(['status_code' => '200', 'transaction_status' => 'refund']);
        $this->app->instance(MidtransClient::class, $mock);

        $this->actingAs($admin, 'admin')
            ->postJson("/api/admin/reservations/{$pemesanan->id_pemesanan}/refund", [
                'reason' => 'Force majeure hujan deras',
            ])
            ->assertOk();

        Mail::assertQueued(StatusRefundMail::class, 2);
        Mail::assertQueued(StatusRefundMail::class, function (StatusRefundMail $mail): bool {
            return $mail->hasTo('komang.refund@contoh.id')
                && $mail->disetujui === true
                && $mail->catatan === 'Force majeure hujan deras';
        });
    }

    public function test_smtp_failure_does_not_break_reservation_flow(): void
    {
        [, $jadwal] = $this->createSchedule();

        Mail::shouldReceive('to')
            ->once()
            ->andThrow(new RuntimeException('SMTP connection timed out'));

        $this->post('/reservasi', [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 1,
            'nama' => 'Tahan Banting',
            'no_hp' => '081299990000',
            'email' => 'tahan@contoh.id',
            'setuju' => true,
            'idempotency_key' => (string) Str::uuid(),
        ])->assertRedirect();

        $this->assertSame(1, Pemesanan::count());
    }

    public function test_checkin_via_scan_and_manual_button_send_tiket_digunakan_email_once(): void
    {
        Mail::fake();
        [, $jadwal] = $this->createSchedule();
        $jadwal->update(['tanggal' => now()->timezone('Asia/Makassar')->toDateString()]);

        $admin = Admin::create([
            'nama' => 'Admin Gate',
            'username' => 'admin_gate_mail',
            'password' => 'rahasia123',
            'role' => 'admin',
        ]);

        $pengunjung1 = Pengunjung::create([
            'nama' => 'Wayan Scan',
            'no_hp' => '081244445555',
            'email' => 'wayan.scan@contoh.id',
            'instansi' => null,
        ]);

        $pemesanan1 = Pemesanan::create([
            'id_pengunjung' => $pengunjung1->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 2,
            'total_biaya' => 70000,
            'status' => 'lunas',
        ]);

        $tiket1 = Tiket::create([
            'id_pemesanan' => $pemesanan1->id_pemesanan,
            'nomor_tiket' => 'TKT-0501',
            'kode_qr' => 'qr-token-scan-0501',
            'status' => 'aktif',
        ]);

        // 1. Scan check-in -> sends TiketDigunakanMail once
        $this->actingAs($admin, 'admin')
            ->postJson('/admin/tiket/scan', ['qr_payload' => 'qr-token-scan-0501'])
            ->assertOk();

        // 2. Double-scan (409) -> must NOT send duplicate email
        $this->actingAs($admin, 'admin')
            ->postJson('/admin/tiket/scan', ['qr_payload' => 'qr-token-scan-0501'])
            ->assertStatus(409);

        Mail::assertQueued(TiketDigunakanMail::class, 1);
        Mail::assertQueued(TiketDigunakanMail::class, function (TiketDigunakanMail $mail) use ($pemesanan1): bool {
            $html = $mail->render();

            return $mail->hasTo('wayan.scan@contoh.id')
                && $mail->nomorTiket === $pemesanan1->kode_booking
                && $mail->kodeBooking === $pemesanan1->kode_booking
                && str_contains($html, 'Check-in Berhasil')
                && str_contains($html, 'WITA')
                && str_contains($html, 'tidak dapat digunakan kembali');
        });

        // 3. Manual "Tandai digunakan" -> sends TiketDigunakanMail once (idempotent if called twice)
        $pengunjung2 = Pengunjung::create([
            'nama' => 'Made Manual',
            'no_hp' => '081266667777',
            'email' => 'made.manual@contoh.id',
            'instansi' => null,
        ]);

        $pemesanan2 = Pemesanan::create([
            'id_pengunjung' => $pengunjung2->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 3,
            'total_biaya' => 105000,
            'status' => 'lunas',
        ]);

        $tiket2 = Tiket::create([
            'id_pemesanan' => $pemesanan2->id_pemesanan,
            'nomor_tiket' => 'TKT-0502',
            'kode_qr' => 'qr-token-manual-0502',
            'status' => 'aktif',
        ]);

        $this->actingAs($admin, 'admin')
            ->patch("/admin/tiket/{$tiket2->id_tiket}/status", ['status' => 'digunakan'])
            ->assertRedirect('/admin/tiket');

        $this->actingAs($admin, 'admin')
            ->patch("/admin/tiket/{$tiket2->id_tiket}/status", ['status' => 'digunakan'])
            ->assertRedirect('/admin/tiket');

        Mail::assertQueued(TiketDigunakanMail::class, 2);
        Mail::assertQueued(TiketDigunakanMail::class, function (TiketDigunakanMail $mail) use ($pemesanan2): bool {
            return $mail->hasTo('made.manual@contoh.id')
                && $mail->nomorTiket === $pemesanan2->kode_booking
                && $mail->jumlahPengunjung === 3;
        });
    }
}
