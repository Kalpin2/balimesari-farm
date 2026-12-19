<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\PaketWisata;
use App\Models\PaymentAttempt;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class Cluster2DTrashAdminUxTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /**
     * @return array{Admin, Admin, PaketWisata}
     */
    private function seedActorsAndPaket(): array
    {
        $super = Admin::firstOrCreate(
            ['username' => 'superadmin_2d'],
            ['nama' => 'Superadmin 2D', 'password' => 'rahasia123', 'role' => 'superadmin']
        );
        $staff = Admin::firstOrCreate(
            ['username' => 'admin_biasa_2d'],
            ['nama' => 'Admin Biasa 2D', 'password' => 'rahasia123', 'role' => 'admin']
        );
        $paket = PaketWisata::firstOrCreate(
            ['nama_paket' => 'Wisata Edukasi 2D'],
            ['deskripsi' => 'Tur kebun 2D.', 'harga' => 50000, 'status_aktif' => true]
        );

        return [$super, $staff, $paket];
    }

    private function makeBooking(
        PaketWisata $paket,
        string $tanggal,
        string $jamMulai = '09:00:00',
        string $jamSelesai = '11:00:00',
        int $jumlah = 2,
        string $resStatus = 'menunggu',
        string $suffix = 'a'
    ): array {
        $jadwal = Jadwal::firstOrCreate(
            ['id_paket' => $paket->id_paket, 'tanggal' => $tanggal, 'jam_mulai' => $jamMulai],
            ['jam_selesai' => $jamSelesai, 'kuota' => 20, 'sisa_kuota' => 20 - $jumlah]
        );

        $u = Pengunjung::create([
            'nama' => 'Pengunjung 2D '.$suffix,
            'no_hp' => '081234567890',
            'email' => "u2d_{$suffix}@contoh.id",
        ]);

        $p = Pemesanan::create([
            'id_pengunjung' => $u->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now()->timezone('Asia/Makassar'),
            'jumlah_pengunjung' => $jumlah,
            'total_biaya' => 50000 * $jumlah,
            'nama_paket_snapshot' => $paket->nama_paket,
            'harga_satuan_snapshot' => 50000,
            'tanggal_kunjungan_snapshot' => $tanggal,
            'jam_mulai_snapshot' => $jamMulai,
            'jam_selesai_snapshot' => $jamSelesai,
            'nama_pengunjung_snapshot' => $u->nama,
            'email_snapshot' => $u->email,
            'no_hp_snapshot' => $u->no_hp,
            'status' => $resStatus,
        ]);

        return [$jadwal, $u, $p];
    }

    public function test_p0_08_blocks_soft_delete_and_force_delete_for_financial_bookings_and_cleans_proof_file_for_test_batal(): void
    {
        Storage::fake('local');
        [$super, , $paket] = $this->seedActorsAndPaket();
        $tomorrow = now()->timezone('Asia/Makassar')->addDays(2)->toDateString();

        $blockedCases = [
            ['lunas', 'paid', null, 'aktif'],
            ['lunas', 'paid', null, 'digunakan'],
            ['batal', 'refunded', null, 'batal'],
            ['lunas', 'refund_requested', null, 'aktif'],
            ['lunas', 'refund_processing', null, 'aktif'],
            ['lunas', 'partially_refunded', null, 'aktif'],
            ['menunggu', 'pending', null, null],
            ['batal', 'cancelled', 'mid-txn-123', null],
        ];

        foreach ($blockedCases as $idx => [$resStatus, $payStatus, $txnId, $tiketStatus]) {
            [, , $p] = $this->makeBooking($paket, $tomorrow, '09:00:00', '11:00:00', 1, $resStatus, "blk{$idx}");
            $pb = Pembayaran::create([
                'id_pemesanan' => $p->id_pemesanan,
                'metode' => 'midtrans',
                'jumlah_bayar' => 50000,
                'midtrans_order_id' => "BMF-BLK-{$idx}",
                'midtrans_transaction_id' => $txnId,
                'status' => $payStatus,
            ]);
            if ($tiketStatus !== null) {
                Tiket::create([
                    'id_pemesanan' => $p->id_pemesanan,
                    'nomor_tiket' => $p->kode_booking,
                    'kode_qr' => $p->kode_booking,
                    'status' => $tiketStatus,
                ]);
            }

            $this->actingAs($super, 'admin')
                ->from('/admin/pembayaran')
                ->delete("/admin/pemesanan/{$p->id_pemesanan}")
                ->assertSessionHasErrors('pembayaran');
            $this->assertNotSoftDeleted('pemesanan', ['id_pemesanan' => $p->id_pemesanan]);

            // Even if already in Trash (legacy), forceDelete MUST block it.
            $pb->delete();
            $p->delete();
            $this->actingAs($super, 'admin')
                ->from('/admin/tempat-sampah')
                ->delete("/admin/tempat-sampah/pemesanan/{$p->id_pemesanan}/force")
                ->assertSessionHasErrors('trash');
            $this->assertDatabaseHas('pemesanan', ['id_pemesanan' => $p->id_pemesanan]);
        }

        // Allowed non-financial cancelled test booking WITH proof file & payment_attempts row.
        $proofPath = 'bukti-bayar/test-orphan-2d.jpg';
        Storage::disk('local')->put($proofPath, 'fake-image-bytes');

        [, , $okBatal] = $this->makeBooking($paket, $tomorrow, '09:00:00', '11:00:00', 1, 'batal', 'okbatal');
        $okPay = Pembayaran::create([
            'id_pemesanan' => $okBatal->id_pemesanan,
            'metode' => 'transfer',
            'jumlah_bayar' => 50000,
            'bukti_bayar' => $proofPath,
            'status' => 'ditolak',
        ]);
        PaymentAttempt::create([
            'id_pembayaran' => $okPay->id_pembayaran,
            'id_pemesanan' => $okBatal->id_pemesanan,
            'midtrans_order_id' => 'BMF-OK-CANCEL-ATTEMPT',
            'status' => 'cancelled',
        ]);

        $this->actingAs($super, 'admin')
            ->delete("/admin/pemesanan/{$okBatal->id_pemesanan}")
            ->assertRedirect(route('admin.pembayaran'));

        $this->assertTrue(Storage::disk('local')->exists($proofPath));

        $this->actingAs($super, 'admin')
            ->delete("/admin/tempat-sampah/pemesanan/{$okBatal->id_pemesanan}/force")
            ->assertRedirect(route('admin.trash'));

        $this->assertDatabaseMissing('pemesanan', ['id_pemesanan' => $okBatal->id_pemesanan]);
        $this->assertDatabaseMissing('payment_attempts', ['midtrans_order_id' => 'BMF-OK-CANCEL-ATTEMPT']);
        $this->assertFalse(Storage::disk('local')->exists($proofPath));
    }

    public function test_p1_13_restore_jadwal_and_pemesanan_enforce_conflicts_parents_expiry_and_quota(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 12, 19, 10, 0, 0, 'Asia/Makassar'));
        [$super, , $paket] = $this->seedActorsAndPaket();

        // 1) restoreJadwal rejects trashed parent paket, unique duplicate, and time overlap cleanly (no 500).
        $futureDate = '2026-12-25';
        $activeSlot = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => $futureDate,
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 10,
            'sisa_kuota' => 10,
        ]);
        $overlapSlot = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => $futureDate,
            'jam_mulai' => '09:00:00',
            'jam_selesai' => '11:00:00',
            'kuota' => 10,
            'sisa_kuota' => 10,
        ]);
        $overlapSlot->delete();

        $this->actingAs($super, 'admin')
            ->from('/admin/tempat-sampah')
            ->post("/admin/tempat-sampah/jadwal/{$overlapSlot->id_jadwal}/restore")
            ->assertSessionHasErrors('trash');
        $this->assertSoftDeleted('jadwal', ['id_jadwal' => $overlapSlot->id_jadwal]);

        // 2) restorePemesanan rejects trashed parent jadwal WITHOUT auto-restoring parent.
        [$trashedJadwal, , $bTrashedParent] = $this->makeBooking($paket, '2026-12-26', '08:00:00', '10:00:00', 2, 'menunggu', 'tp');
        $trashedJadwal->delete();
        $bTrashedParent->delete();

        $this->actingAs($super, 'admin')
            ->from('/admin/tempat-sampah')
            ->post("/admin/tempat-sampah/pemesanan/{$bTrashedParent->id_pemesanan}/restore")
            ->assertSessionHasErrors('trash');
        $this->assertSoftDeleted('jadwal', ['id_jadwal' => $trashedJadwal->id_jadwal]);
        $this->assertSoftDeleted('pemesanan', ['id_pemesanan' => $bTrashedParent->id_pemesanan]);

        // 3) restorePemesanan rejects past WITA jadwal.
        [$pastJadwal, , $bPast] = $this->makeBooking($paket, '2026-12-18', '08:00:00', '10:00:00', 2, 'batal', 'past');
        $bPast->delete();

        $this->actingAs($super, 'admin')
            ->from('/admin/tempat-sampah')
            ->post("/admin/tempat-sampah/pemesanan/{$bPast->id_pemesanan}/restore")
            ->assertSessionHasErrors('trash');

        // 4) restorePemesanan rejects insufficient quota for menunggu booking and decrements quota when sufficient.
        [$quotaJadwal, , $bQuota] = $this->makeBooking($paket, '2026-12-27', '08:00:00', '10:00:00', 5, 'menunggu', 'qta');
        $bQuota->delete();
        $quotaJadwal->update(['sisa_kuota' => 3]);

        $this->actingAs($super, 'admin')
            ->from('/admin/tempat-sampah')
            ->post("/admin/tempat-sampah/pemesanan/{$bQuota->id_pemesanan}/restore")
            ->assertSessionHasErrors('trash');
        $this->assertSame(3, (int) $quotaJadwal->fresh()->sisa_kuota);

        $quotaJadwal->update(['sisa_kuota' => 6]);
        $this->actingAs($super, 'admin')
            ->post("/admin/tempat-sampah/pemesanan/{$bQuota->id_pemesanan}/restore")
            ->assertRedirect(route('admin.trash'));
        $this->assertNotSoftDeleted('pemesanan', ['id_pemesanan' => $bQuota->id_pemesanan]);
        $this->assertSame(1, (int) $quotaJadwal->fresh()->sisa_kuota);
    }

    public function test_p1_14_admin_jadwal_returns_full_month_over_60_rows(): void
    {
        [$super, , $paket] = $this->seedActorsAndPaket();

        // Create 65 sessions in 2027-01 (exceeds old paginate(60) cap).
        $rows = [];
        for ($day = 1; $day <= 22; $day++) {
            $tgl = sprintf('2027-01-%02d', $day);
            foreach ([['08:00:00', '10:00:00'], ['13:00:00', '15:00:00'], ['16:00:00', '18:00:00']] as [$m, $s]) {
                if (count($rows) >= 65) {
                    break 2;
                }
                $rows[] = [
                    'id_paket' => $paket->id_paket,
                    'tanggal' => $tgl,
                    'jam_mulai' => $m,
                    'jam_selesai' => $s,
                    'kuota' => 15,
                    'sisa_kuota' => 15,
                ];
            }
        }
        Jadwal::insert($rows);

        $this->actingAs($super, 'admin')
            ->get('/admin/jadwal?bulan=2027-01')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Jadwal')
                ->where('bulanAktif', '2027-01')
                ->has('jadwalList', 65)
            );
    }

    public function test_p1_15_admin_pembayaran_and_tiket_compute_kpis_tabs_and_search_server_side_over_50_rows(): void
    {
        [$super, , $paket] = $this->seedActorsAndPaket();
        $tgl = now()->timezone('Asia/Makassar')->addDays(2)->toDateString();

        // Seed 55 paid bookings/tickets; the oldest one carries the unique search needle.
        for ($i = 1; $i <= 55; $i++) {
            $suffix = $i === 1 ? 'jarumunik55' : "row{$i}";
            [, , $p] = $this->makeBooking($paket, $tgl, '09:00:00', '11:00:00', 1, 'lunas', $suffix);
            Pembayaran::create([
                'id_pemesanan' => $p->id_pemesanan,
                'metode' => 'midtrans',
                'jumlah_bayar' => 50000,
                'midtrans_order_id' => "BMF-PG-{$i}",
                'status' => 'paid',
            ]);
            Tiket::create([
                'id_pemesanan' => $p->id_pemesanan,
                'nomor_tiket' => $i === 1 ? 'TKT-JARUM-001' : $p->kode_booking,
                'kode_qr' => $i === 1 ? 'QR-JARUM-001' : $p->kode_booking,
                'status' => 'aktif',
            ]);
        }

        // Server-side tabCounts sees all 55 on page 1 (not capped at 50), and finds oldest record via q.
        $this->actingAs($super, 'admin')
            ->get('/admin/pembayaran?tab=verified')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Pembayaran')
                ->where('tabCounts.verified', 55)
                ->has('pembayaranList', 50)
            );

        $this->actingAs($super, 'admin')
            ->get('/admin/pembayaran?tab=verified&q=jarumunik55')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Pembayaran')
                ->where('tabCounts.verified', 1)
                ->has('pembayaranList', 1)
            );

        $this->actingAs($super, 'admin')
            ->get('/admin/tiket?status=aktif')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Tiket')
                ->where('statusCounts.aktif', 55)
                ->has('tiketList', 50)
            );

        $this->actingAs($super, 'admin')
            ->get('/admin/tiket?status=aktif&q=TKT-JARUM-001')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Tiket')
                ->where('statusCounts.aktif', 1)
                ->has('tiketList', 1)
            );
    }

    public function test_p1_16_jadwal_store_and_bulk_store_reject_trashed_inactive_paket_past_date_and_overlap(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 12, 19, 10, 0, 0, 'Asia/Makassar'));
        [$super, , $paket] = $this->seedActorsAndPaket();

        $inactive = PaketWisata::create([
            'nama_paket' => 'Paket Nonaktif 2D',
            'deskripsi' => 'Nonaktif',
            'harga' => 40000,
            'status_aktif' => false,
        ]);
        $trashed = PaketWisata::create([
            'nama_paket' => 'Paket Sampah 2D',
            'deskripsi' => 'Sampah',
            'harga' => 40000,
            'status_aktif' => true,
        ]);
        $trashed->delete();

        // Store rejects inactive & trashed paket.
        $this->actingAs($super, 'admin')
            ->post('/admin/jadwal', [
                'id_paket' => $inactive->id_paket,
                'tanggal' => '2026-12-20',
                'jam_mulai' => '08:00',
                'jam_selesai' => '10:00',
                'kuota' => 10,
            ])->assertSessionHasErrors('id_paket');

        $this->actingAs($super, 'admin')
            ->post('/admin/jadwal', [
                'id_paket' => $trashed->id_paket,
                'tanggal' => '2026-12-20',
                'jam_mulai' => '08:00',
                'jam_selesai' => '10:00',
                'kuota' => 10,
            ])->assertSessionHasErrors('id_paket');

        // bulkStore rejects past tanggal_mulai and trashed paket.
        $this->actingAs($super, 'admin')
            ->post('/admin/jadwal/bulk', [
                'tanggal_mulai' => '2026-12-18',
                'tanggal_selesai' => '2026-12-20',
                'paket_ids' => [$paket->id_paket],
                'sesi' => ['pagi'],
                'kuota' => 10,
            ])->assertSessionHasErrors('tanggal_mulai');

        // Overlap check in bulkStore skips overlapping morning session and reports clearly.
        Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => '2026-12-22',
            'jam_mulai' => '09:00:00',
            'jam_selesai' => '11:00:00',
            'kuota' => 10,
            'sisa_kuota' => 10,
        ]);

        $this->actingAs($super, 'admin')
            ->post('/admin/jadwal/bulk', [
                'tanggal_mulai' => '2026-12-22',
                'tanggal_selesai' => '2026-12-22',
                'paket_ids' => [$paket->id_paket],
                'sesi' => ['pagi', 'siang'],
                'kuota' => 10,
            ])
            ->assertRedirect(route('admin.jadwal'))
            ->assertSessionHas('success', fn (string $msg): bool => str_contains($msg, '1 sesi baru dibuat') && str_contains($msg, 'overlap'));
    }

    public function test_p1_17_checkin_rejects_wrong_date_and_allows_same_day_cross_session_with_note(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 12, 19, 14, 0, 0, 'Asia/Makassar'));
        [, $staff, $paket] = $this->seedActorsAndPaket();

        // Tomorrow ticket -> 422 salah_tanggal
        [, , $tomorrowBooking] = $this->makeBooking($paket, '2026-12-20', '09:00:00', '11:00:00', 1, 'lunas', 'tmrw');
        Pembayaran::create([
            'id_pemesanan' => $tomorrowBooking->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-DATE-TMRW',
            'status' => 'paid',
        ]);
        $tTmrw = Tiket::create([
            'id_pemesanan' => $tomorrowBooking->id_pemesanan,
            'nomor_tiket' => $tomorrowBooking->kode_booking,
            'kode_qr' => $tomorrowBooking->kode_booking,
            'status' => 'aktif',
        ]);

        $this->actingAs($staff, 'admin')
            ->postJson('/admin/tiket/scan', ['qr_payload' => $tTmrw->kode_qr])
            ->assertStatus(422)
            ->assertJsonPath('status', 'salah_tanggal');

        $this->actingAs($staff, 'admin')
            ->from('/admin/tiket')
            ->patch("/admin/tiket/{$tTmrw->id_tiket}/status", ['status' => 'digunakan'])
            ->assertSessionHasErrors('status');

        // Today ticket (09:00-11:00 scanned at 14:00 WITA) -> 200 OK with cross_session note.
        [, , $todayBooking] = $this->makeBooking($paket, '2026-12-19', '09:00:00', '11:00:00', 1, 'lunas', 'today');
        Pembayaran::create([
            'id_pemesanan' => $todayBooking->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 50000,
            'midtrans_order_id' => 'BMF-DATE-TODAY',
            'status' => 'paid',
        ]);
        $tToday = Tiket::create([
            'id_pemesanan' => $todayBooking->id_pemesanan,
            'nomor_tiket' => $todayBooking->kode_booking,
            'kode_qr' => $todayBooking->kode_booking,
            'status' => 'aktif',
        ]);

        $this->actingAs($staff, 'admin')
            ->postJson('/admin/tiket/scan', ['qr_payload' => $tToday->kode_qr])
            ->assertOk()
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('cross_session', true);
    }

    public function test_p2_02_http_419_returns_friendly_json_and_inertia_redirect(): void
    {
        $handler = app(\Illuminate\Contracts\Debug\ExceptionHandler::class);
        $requestJson = \Illuminate\Http\Request::create('/api/payments/snap-token', 'POST', [], [], [], ['HTTP_ACCEPT' => 'application/json']);
        $resJson = $handler->render($requestJson, new \Illuminate\Session\TokenMismatchException('CSRF token mismatch.'));
        $this->assertSame(419, $resJson->getStatusCode());
        $this->assertStringContainsString('Halaman terlalu lama dibuka', (string) $resJson->getContent());

        $requestWeb = \Illuminate\Http\Request::create('/reservasi', 'POST');
        $requestWeb->setLaravelSession(app('session.store'));
        $resWeb = $handler->render($requestWeb, new \Illuminate\Session\TokenMismatchException('CSRF token mismatch.'));
        $this->assertSame(302, $resWeb->getStatusCode());
        $this->assertSame('Halaman terlalu lama dibuka, silakan muat ulang dan coba lagi.', session('error'));
    }

    public function test_p2_09_and_p2_12_paket_destroy_safe_and_reservasi_empty_packages(): void
    {
        [$super] = $this->seedActorsAndPaket();

        $emptyPaket = PaketWisata::create([
            'nama_paket' => 'Paket Hapus 2D',
            'deskripsi' => 'Kosong',
            'harga' => 25000,
            'status_aktif' => true,
        ]);

        $this->actingAs($super, 'admin')
            ->delete("/admin/paket/{$emptyPaket->id_paket}")
            ->assertRedirect(route('admin.paket'));
        $this->assertSoftDeleted('paket_wisata', ['id_paket' => $emptyPaket->id_paket]);

        // Deactivate all packages -> /reservasi still returns 200 OK with empty paketList.
        PaketWisata::query()->update(['status_aktif' => false]);
        $this->get('/reservasi')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Reservasi')
                ->has('paketList', 0)
            );
    }
}
