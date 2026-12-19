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
use Carbon\Carbon;
use Illuminate\Contracts\Cache\Lock;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class Cluster2AReliabilityTest extends TestCase
{
    use RefreshDatabase;

    private function createSuperadmin(): Admin
    {
        return Admin::create([
            'nama' => 'Superadmin 2A',
            'username' => 'super_2a',
            'password' => 'SecretSuper123!',
            'role' => 'superadmin',
        ]);
    }

    private function createPaketJadwal(
        string $nama = 'Wisata Anggur',
        int $harga = 35000,
        ?string $tanggal = null,
        string $jamMulai = '08:00:00',
        string $jamSelesai = '10:00:00',
        int $kuota = 15,
        int $sisa = 10
    ): array {
        $paket = PaketWisata::create([
            'nama_paket' => $nama,
            'deskripsi' => 'Deskripsi '.$nama,
            'harga' => $harga,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => $tanggal ?? now()->timezone('Asia/Makassar')->addDays(2)->toDateString(),
            'jam_mulai' => $jamMulai,
            'jam_selesai' => $jamSelesai,
            'kuota' => $kuota,
            'sisa_kuota' => $sisa,
        ]);

        return [$paket, $jadwal];
    }

    public function test_p0_01_soft_deleted_package_is_hidden_from_public_and_blocked_from_booking(): void
    {
        [$paket, $jadwal] = $this->createPaketJadwal('Wisata Terhapus');
        // status_aktif remains true while soft-deleted in Tempat Sampah
        $paket->delete();

        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('paketList', 0)
                ->has('jadwalList', 0));

        $this->get('/reservasi')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('paketList', 0)
                ->has('jadwalList', 0));

        $this->from('/reservasi')
            ->post('/reservasi', [
                'id_jadwal' => $jadwal->id_jadwal,
                'jumlah_pengunjung' => 2,
                'nama' => 'Pengunjung Uji',
                'no_hp' => '081234567890',
                'email' => 'uji@contoh.id',
                'setuju' => true,
                'idempotency_key' => (string) Str::uuid(),
            ])
            ->assertRedirect('/reservasi')
            ->assertSessionHasErrors('id_jadwal');

        $this->assertSame(0, Pemesanan::count());
        $this->assertSame(10, (int) $jadwal->fresh()->sisa_kuota);
    }

    public function test_p1_01_today_past_wita_session_is_excluded_and_rejected_while_future_is_allowed(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 12, 19, 10, 0, 0, 'Asia/Makassar'));
        try {
            $today = '2026-12-19';
            [$paket, $sesiPagi] = $this->createPaketJadwal('Wisata Anggur', 35000, $today, '08:00:00', '10:00:00');
            $sesiSiang = Jadwal::create([
                'id_paket' => $paket->id_paket,
                'tanggal' => $today,
                'jam_mulai' => '13:00:00',
                'jam_selesai' => '15:00:00',
                'kuota' => 15,
                'sisa_kuota' => 10,
            ]);

            $this->get('/')
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->has('jadwalList', 1)
                    ->where('jadwalList.0.id_jadwal', $sesiSiang->id_jadwal)
                    ->where('serverTimeWita.today', $today)
                    ->where('serverTimeWita.time', '10:00:00'));

            $this->get('/reservasi')
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->has('jadwalList', 1)
                    ->where('jadwalList.0.id_jadwal', $sesiSiang->id_jadwal));

            $this->get('/paket/'.$paket->slug)
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->has('jadwalList', 1)
                    ->where('jadwalList.0.id_jadwal', $sesiSiang->id_jadwal));

            // Morning session (already passed at 10:00 WITA) is rejected
            $this->from('/reservasi')
                ->post('/reservasi', [
                    'id_jadwal' => $sesiPagi->id_jadwal,
                    'jumlah_pengunjung' => 2,
                    'nama' => 'Telat Sesi',
                    'no_hp' => '081234567890',
                    'email' => 'telat@contoh.id',
                    'setuju' => true,
                    'idempotency_key' => (string) Str::uuid(),
                ])
                ->assertRedirect('/reservasi')
                ->assertSessionHasErrors('id_jadwal');

            // Afternoon session is accepted
            $this->post('/reservasi', [
                'id_jadwal' => $sesiSiang->id_jadwal,
                'jumlah_pengunjung' => 2,
                'nama' => 'Tepat Sesi',
                'no_hp' => '081234567891',
                'email' => 'tepat@contoh.id',
                'setuju' => true,
                'idempotency_key' => (string) Str::uuid(),
            ])->assertRedirect();

            $this->assertSame(1, Pemesanan::count());
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_p1_02_expected_total_mismatch_rejects_cleanly_without_taking_quota(): void
    {
        [$paket, $jadwal] = $this->createPaketJadwal('Wisata Anggur', 35000);

        // Admin raises price mid-checkout
        $paket->update(['harga' => 45000]);

        $this->from('/reservasi')
            ->post('/reservasi', [
                'id_jadwal' => $jadwal->id_jadwal,
                'jumlah_pengunjung' => 2,
                'nama' => 'Cek Harga',
                'no_hp' => '081234567890',
                'email' => 'harga@contoh.id',
                'setuju' => true,
                'expected_total' => 70000,
                'idempotency_key' => (string) Str::uuid(),
            ])
            ->assertRedirect('/reservasi')
            ->assertSessionHasErrors('harga');

        $this->assertSame(0, Pemesanan::count());
        $this->assertSame(10, (int) $jadwal->fresh()->sisa_kuota);

        // Resubmitting with updated expected_total succeeds
        $this->post('/reservasi', [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 2,
            'nama' => 'Cek Harga',
            'no_hp' => '081234567890',
            'email' => 'harga@contoh.id',
            'setuju' => true,
            'expected_total' => 90000,
            'idempotency_key' => (string) Str::uuid(),
        ])->assertRedirect();

        $pemesanan = Pemesanan::firstOrFail();
        $this->assertSame('90000.00', (string) $pemesanan->total_biaya);
        $this->assertSame('45000.00', (string) $pemesanan->harga_satuan_snapshot);
    }

    public function test_p1_03_expired_at_is_persisted_and_returned_to_pembayaran_and_cek(): void
    {
        Storage::fake('local');
        Carbon::setTestNow(Carbon::create(2026, 12, 19, 10, 0, 0, 'Asia/Makassar'));

        try {
            config([
                'midtrans.server_key' => 'SB-Mid-server-2A-EXP',
                'midtrans.client_key' => 'SB-Mid-client-2A-EXP',
                'midtrans.signature_secret_key' => 'SB-Mid-sig-2A-EXP',
                'midtrans.is_production' => false,
            ]);

            [, $jadwal] = $this->createPaketJadwal('Wisata Anggur', 35000);

            $this->post('/reservasi', [
                'id_jadwal' => $jadwal->id_jadwal,
                'jumlah_pengunjung' => 2,
                'nama' => 'Pengunjung Deadline',
                'no_hp' => '081234567890',
                'email' => 'deadline@contoh.id',
                'setuju' => true,
                'idempotency_key' => (string) Str::uuid(),
            ])->assertRedirect();

            $p1 = Pemesanan::firstOrFail();
            $this->get('/pembayaran/'.$p1->kode_booking)
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->where('pesanan.expired_at', '2026-12-19T11:00:00+08:00')
                    ->where('pesanan.expired_at_label', fn ($label) => is_string($label) && str_contains($label, '11.00')));

            $mockClient = $this->createMock(MidtransClient::class);
            $mockClient->expects($this->once())
                ->method('getSnapToken')
                ->willReturn('snap-token-exp');
            $this->app->instance(MidtransClient::class, $mockClient);

            $this->postJson('/api/payments/snap-token', [
                'reservation_id' => $p1->id_pemesanan,
                'kode' => $p1->kode_booking,
                'email' => 'deadline@contoh.id',
            ])->assertOk();

            $bayarMidtrans = Pembayaran::where('id_pemesanan', $p1->id_pemesanan)->firstOrFail();
            $this->assertSame('2026-12-19 11:00:00', $bayarMidtrans->expired_at?->toDateTimeString());

            $this->post('/cek', [
                'kode' => $p1->kode_booking,
                'email' => 'deadline@contoh.id',
            ])
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->where('hasil.pembayaran.expired_at', '2026-12-19T11:00:00+08:00'));

            // Manual transfer gets 24h expired_at
            $this->post('/reservasi', [
                'id_jadwal' => $jadwal->id_jadwal,
                'jumlah_pengunjung' => 1,
                'nama' => 'Pengunjung Manual',
                'no_hp' => '081234567892',
                'email' => 'manual@contoh.id',
                'setuju' => true,
                'idempotency_key' => (string) Str::uuid(),
            ])->assertRedirect();

            $p2 = Pemesanan::where('id_pemesanan', '!=', $p1->id_pemesanan)->firstOrFail();
            $this->post('/pembayaran/'.$p2->kode_booking, [
                'email' => 'manual@contoh.id',
                'metode' => 'transfer',
                'bukti_bayar' => UploadedFile::fake()->image('bukti.jpg'),
                'idempotency_key' => (string) Str::uuid(),
            ])->assertRedirect('/pembayaran/'.$p2->kode_booking);

            $bayarManual = Pembayaran::where('id_pemesanan', $p2->id_pemesanan)->firstOrFail();
            $this->assertSame('2026-12-20 10:00:00', $bayarManual->expired_at?->toDateTimeString());
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_p1_04_lock_timeout_returns_friendly_error_and_cancelled_token_resets(): void
    {
        [, $jadwal] = $this->createPaketJadwal();
        $token = (string) Str::uuid();

        $payload = [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 2,
            'nama' => 'Token Uji',
            'no_hp' => '081234567890',
            'email' => 'token@contoh.id',
            'setuju' => true,
            'idempotency_key' => $token,
        ];

        // 1. Create booking, cancel it, then resubmit same idempotency_key -> creates a new booking
        $this->post('/reservasi', $payload)->assertRedirect();
        $first = Pemesanan::firstOrFail();
        $first->update(['status' => 'batal']);

        $this->post('/reservasi', $payload)->assertRedirect();
        $this->assertSame(2, Pemesanan::count());
        $second = Pemesanan::orderByDesc('id_pemesanan')->firstOrFail();
        $this->assertNotSame($first->kode_booking, $second->kode_booking);

        // 2. LockTimeoutException is caught gracefully instead of HTTP 500
        $fakeLock = $this->createMock(Lock::class);
        $fakeLock->expects($this->once())
            ->method('block')
            ->willThrowException(new LockTimeoutException('Lock busy'));

        Cache::shouldReceive('get')->andReturn(null);
        Cache::shouldReceive('lock')->andReturn($fakeLock);

        $this->from('/reservasi')
            ->post('/reservasi', [...$payload, 'idempotency_key' => (string) Str::uuid()])
            ->assertRedirect('/reservasi')
            ->assertSessionHasErrors('id_jadwal');
    }

    public function test_p1_07_unique_tiket_per_pemesanan_enforced_at_database_level(): void
    {
        [, $jadwal] = $this->createPaketJadwal();
        $pengunjung = Pengunjung::create([
            'nama' => 'Pemesan Unik',
            'no_hp' => '081234567890',
            'email' => 'unik@contoh.id',
        ]);
        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 1,
            'total_biaya' => 35000,
            'status' => 'lunas',
        ]);

        Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => $pemesanan->kode_booking,
            'kode_qr' => $pemesanan->kode_booking,
            'status' => 'aktif',
        ]);

        $this->expectException(QueryException::class);
        Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => 'BMF99999999',
            'kode_qr' => 'BMF99999999',
            'status' => 'aktif',
        ]);
    }

    public function test_p1_08_and_p2_01_snapshots_preserve_history_when_master_changes_and_for_repeat_email(): void
    {
        [$paket, $jadwal] = $this->createPaketJadwal('Wisata Anggur Awal', 35000, now()->timezone('Asia/Makassar')->addDays(3)->toDateString(), '08:00:00', '10:00:00');

        // Booking 1
        $this->post('/reservasi', [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 2,
            'nama' => 'Nama Pertama',
            'no_hp' => '081234567890',
            'email' => 'histori@contoh.id',
            'instansi' => 'Instansi Awal',
            'setuju' => true,
            'idempotency_key' => (string) Str::uuid(),
        ])->assertRedirect();

        $p1 = Pemesanan::firstOrFail();
        $p1->update(['status' => 'lunas']);
        $t1 = Tiket::create([
            'id_pemesanan' => $p1->id_pemesanan,
            'nomor_tiket' => $p1->kode_booking,
            'kode_qr' => $p1->kode_booking,
            'status' => 'aktif',
        ]);

        // Booking 2 with same email but different name/phone/instansi
        $this->post('/reservasi', [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 1,
            'nama' => 'Nama Kedua',
            'no_hp' => '081987654321',
            'email' => 'histori@contoh.id',
            'instansi' => '',
            'setuju' => true,
            'idempotency_key' => (string) Str::uuid(),
        ])->assertRedirect();

        $p2 = Pemesanan::where('id_pemesanan', '!=', $p1->id_pemesanan)->firstOrFail();
        $pengunjung = Pengunjung::where('email', 'histori@contoh.id')->firstOrFail();

        // Master pengunjung NOT overwritten
        $this->assertSame('Nama Pertama', $pengunjung->nama);
        $this->assertSame('081234567890', $pengunjung->no_hp);
        $this->assertSame('Instansi Awal', $pengunjung->instansi);

        // Booking 2 keeps its own snapshot
        $this->assertSame('Nama Kedua', $p2->snapshotNamaPengunjung());
        $this->assertSame('081987654321', $p2->snapshotNoHp());
        $this->assertNull($p2->snapshotInstansi());

        // Now mutate master paket & jadwal
        $paket->update(['nama_paket' => 'Wisata Anggur Baru', 'harga' => 99000]);
        $jadwal->update(['tanggal' => now()->timezone('Asia/Makassar')->addDays(10)->toDateString(), 'jam_mulai' => '16:00:00', 'jam_selesai' => '18:00:00']);

        $expectedDate = $p1->tanggal_kunjungan_snapshot;
        $this->assertSame('Wisata Anggur Awal', $p1->fresh()->snapshotNamaPaket());
        $this->assertSame(35000.0, $p1->fresh()->snapshotHargaSatuan());

        // /cek shows snapshot
        $this->post('/cek', ['kode' => $p1->kode_booking, 'email' => 'histori@contoh.id'])
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('hasil.paket.nama_paket', 'Wisata Anggur Awal')
                ->where('hasil.pengunjung.nama', 'Nama Pertama')
                ->where('hasil.jadwal.tanggal', substr((string) $expectedDate, 0, 10))
                ->where('hasil.jadwal.jam_mulai', '08:00'));

        // /tiket/{kode} shows snapshot
        $this->withSession(['verified_bookings' => [$p1->kode_booking]])
            ->get('/tiket/'.$p1->kode_booking)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('dataTiket.paket', 'Wisata Anggur Awal')
                ->where('dataTiket.pemesan', 'Nama Pertama')
                ->where('dataTiket.jam_mulai', '08:00'));

        // Mailable uses snapshot
        $mail = new PembayaranLunasEtiketMail($p1->fresh(), $t1);
        $this->assertSame('Wisata Anggur Awal', $mail->namaPaket);
        $this->assertSame('Nama Pertama', $mail->namaPemesan);
        $this->assertSame('08:00–10:00', $mail->sesiJam);

        // Admin pembayaran list shows snapshot across both server-filtered tabs (menunggu & verified)
        $super = $this->createSuperadmin();
        $this->actingAs($super, 'admin')
            ->get('/admin/pembayaran?tab=menunggu')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('pembayaranList.0.pemesan', 'Nama Kedua')
                ->where('pembayaranList.0.paket', 'Wisata Anggur Awal'));

        $this->actingAs($super, 'admin')
            ->get('/admin/pembayaran?tab=verified')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('pembayaranList.0.pemesan', 'Nama Pertama')
                ->where('pembayaranList.0.paket', 'Wisata Anggur Awal'));
    }

    public function test_p2_03_phone_normalization_accepts_dots_parens_and_rejects_dummy_zeros(): void
    {
        [, $jadwal] = $this->createPaketJadwal();

        // Accepts dots & parentheses
        $this->post('/reservasi', [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 1,
            'nama' => 'Normalisasi HP',
            'no_hp' => '(0812).3456.7890',
            'email' => 'hp1@contoh.id',
            'setuju' => true,
            'idempotency_key' => (string) Str::uuid(),
        ])->assertRedirect();

        $this->assertDatabaseHas('pemesanan', [
            'email_snapshot' => 'hp1@contoh.id',
            'no_hp_snapshot' => '081234567890',
        ]);

        // Rejects +0000000000 and 0000000000
        foreach (['+0000000000', '0000000000'] as $badPhone) {
            $this->from('/reservasi')
                ->post('/reservasi', [
                    'id_jadwal' => $jadwal->id_jadwal,
                    'jumlah_pengunjung' => 1,
                    'nama' => 'HP Palsu',
                    'no_hp' => $badPhone,
                    'email' => 'badhp@contoh.id',
                    'setuju' => true,
                    'idempotency_key' => (string) Str::uuid(),
                ])
                ->assertRedirect('/reservasi')
                ->assertSessionHasErrors('no_hp');
        }
    }

    public function test_p2_04_find_by_any_code_blocks_legacy_enumeration_for_random_kode_booking(): void
    {
        [, $jadwal] = $this->createPaketJadwal();
        $pengunjung = Pengunjung::create([
            'nama' => 'Acak Uji',
            'no_hp' => '081234567890',
            'email' => 'acak@contoh.id',
        ]);
        $baru = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 1,
            'total_biaya' => 35000,
            'status' => 'menunggu',
        ]);

        $this->assertMatchesRegularExpression('/^BMF\d{8}$/', $baru->kode_booking);
        $this->assertSame($baru->id_pemesanan, Pemesanan::findByAnyCode(strtolower($baru->kode_booking))?->id_pemesanan);
        $this->assertNull(Pemesanan::findByAnyCode(sprintf('BMF-%03d', $baru->id_pemesanan)));
        $this->assertNull(Pemesanan::findByAnyCode(sprintf('TKT-%04d', $baru->id_pemesanan)));
    }

    public function test_p2_05_paket_validation_warns_when_name_exists_in_tempat_sampah(): void
    {
        $super = $this->createSuperadmin();
        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Durian',
            'deskripsi' => 'Tur durian.',
            'harga' => 40000,
            'status_aktif' => true,
        ]);
        $paket->delete();

        $this->actingAs($super, 'admin')
            ->from('/admin/paket')
            ->post('/admin/paket', [
                'nama_paket' => 'Wisata Durian',
                'deskripsi' => 'Duplikat di sampah.',
                'harga' => 40000,
                'status_aktif' => true,
            ])
            ->assertRedirect('/admin/paket')
            ->assertSessionHasErrors('nama_paket');

        $errors = session('errors')->get('nama_paket');
        $this->assertStringContainsString('Tempat Sampah', $errors[0]);
    }

    public function test_p2_06_trashed_pembayaran_excluded_from_dashboard_laporan_and_bulk_store_reports_trashed(): void
    {
        $super = $this->createSuperadmin();
        [$paket, $jadwal] = $this->createPaketJadwal('Wisata Sayur', 25000);
        $pengunjung = Pengunjung::create([
            'nama' => 'Laporan Uji',
            'no_hp' => '081234567890',
            'email' => 'laporan@contoh.id',
        ]);

        // Active lunas booking with soft-deleted pembayaran row (simulating isolated soft-delete)
        $p1 = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now()->timezone('Asia/Makassar'),
            'jumlah_pengunjung' => 2,
            'total_biaya' => 50000,
            'nama_paket_snapshot' => 'Wisata Sayur',
            'status' => 'lunas',
        ]);
        $pb = Pembayaran::create([
            'id_pemesanan' => $p1->id_pemesanan,
            'metode' => Pembayaran::METODE_MIDTRANS,
            'jumlah_bayar' => 50000,
            'status' => 'refunded',
        ]);
        $pb->delete();

        // Symmetry check: Pembayaran::pemesanan() & Tiket::pemesanan() include trashed parent
        $p1->delete();
        $this->assertSame($p1->id_pemesanan, $pb->fresh()->pemesanan?->id_pemesanan);
        $p1->restore();

        // Because the refunded pembayaran row is soft-deleted, raw join excludes it cleanly
        $this->actingAs($super, 'admin')
            ->get('/admin/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('stats.pendapatanBulanIni', 50000));

        $this->actingAs($super, 'admin')
            ->get('/admin/laporan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('laporan.summary.pendapatan', 50000));

        // Bulk store reports trashed sessions skipped
        $tgl = now()->timezone('Asia/Makassar')->addDays(5)->toDateString();
        $trashedJadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => $tgl,
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 15,
            'sisa_kuota' => 15,
        ]);
        $trashedJadwal->delete();

        $this->actingAs($super, 'admin')
            ->post('/admin/jadwal/bulk', [
                'tanggal_mulai' => $tgl,
                'tanggal_selesai' => $tgl,
                'paket_ids' => [$paket->id_paket],
                'sesi' => ['pagi', 'siang'],
                'kuota' => 15,
            ])
            ->assertRedirect(route('admin.jadwal'))
            ->assertSessionHas('success', fn (string $msg): bool => str_contains($msg, '1 sesi baru dibuat')
                && str_contains($msg, '1 dilewati karena masih berada di Tempat Sampah'));
    }

    public function test_migration_2a_is_reversible_and_backfills_legacy_rows(): void
    {
        $migration = require database_path('migrations/2026_12_19_000002_cluster_2a_integrity_and_snapshots.php');

        [$paket, $jadwal] = $this->createPaketJadwal('Wisata Kopi', 30000);
        $pengunjung = Pengunjung::create([
            'nama' => 'Legacy Backfill',
            'no_hp' => '081211112222',
            'email' => 'backfill@contoh.id',
            'instansi' => 'Sekolah Bali',
        ]);

        // Roll down 2A columns cleanly first
        $migration->down();

        $idP = DB::table('pemesanan')->insertGetId([
            'kode_booking' => null,
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => '2026-12-19 09:00:00',
            'jumlah_pengunjung' => 2,
            'total_biaya' => 60000,
            'status' => 'menunggu',
        ]);

        DB::table('pembayaran')->insert([
            'id_pemesanan' => $idP,
            'metode' => 'midtrans',
            'jumlah_bayar' => 60000,
            'status' => 'pending',
        ]);

        // Re-run up() to verify idempotent backfill & constraints
        $migration->up();

        $row = DB::table('pemesanan')->where('id_pemesanan', $idP)->first();
        $this->assertMatchesRegularExpression('/^BMF\d{8}$/', (string) $row->kode_booking);
        $this->assertSame('Wisata Kopi', $row->nama_paket_snapshot);
        $this->assertSame('Legacy Backfill', $row->nama_pengunjung_snapshot);
        $this->assertSame('Sekolah Bali', $row->instansi_snapshot);

        $bayar = DB::table('pembayaran')->where('id_pemesanan', $idP)->first();
        $this->assertSame('2026-12-19 10:00:00', $bayar->expired_at);
    }
}
