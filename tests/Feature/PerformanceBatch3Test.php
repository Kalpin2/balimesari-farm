<?php

namespace Tests\Feature;

use App\Mail\PembayaranLunasEtiketMail;
use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\PaketWisata;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use App\Services\SeoService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PerformanceBatch3Test extends TestCase
{
    use RefreshDatabase;

    private function makeSuperadmin(): Admin
    {
        return Admin::create([
            'nama' => 'Super',
            'username' => 'super_perf_'.uniqid(),
            'password' => 'rahasia123',
            'role' => 'superadmin',
        ]);
    }

    public function test_p1_etiket_mailable_is_queued_and_does_not_serialize_png_binary(): void
    {
        $paket = PaketWisata::create(['nama_paket' => 'Wisata Anggur', 'harga' => 35000, 'status_aktif' => true]);
        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDay()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 10,
            'sisa_kuota' => 8,
        ]);
        $pengunjung = Pengunjung::create(['nama' => 'Ayu', 'no_hp' => '081211112222', 'email' => 'ayu@contoh.id']);
        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 2,
            'total_biaya' => 70000,
            'status' => 'lunas',
        ]);
        $tiket = Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => 'TKT-7001',
            'kode_qr' => 'qr-token-perf-7001',
            'status' => 'aktif',
        ]);

        $mail = new PembayaranLunasEtiketMail($pemesanan, $tiket);
        $this->assertInstanceOf(ShouldQueue::class, $mail);

        // Serialized payload must NOT contain raw PNG bytes.
        $serialized = serialize($mail);
        $this->assertStringNotContainsString("\x89PNG\r\n\x1a\n", $serialized);

        // Calling content() generates a valid PNG on demand.
        $qrPng = (string) ($mail->content()->with['qrPngBinary'] ?? '');
        $this->assertTrue(str_starts_with($qrPng, "\x89PNG\r\n\x1a\n"));
        $this->assertGreaterThan(100, strlen($qrPng));
    }

    public function test_p2_dashboard_and_laporan_sql_aggregations_match_expected_totals_and_csv_streams(): void
    {
        $admin = $this->makeSuperadmin();
        $paket = PaketWisata::create(['nama_paket' => 'Wisata Sayur', 'harga' => 25000, 'status_aktif' => true]);
        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->toDateString(),
            'jam_mulai' => '09:00:00',
            'jam_selesai' => '11:00:00',
            'kuota' => 20,
            'sisa_kuota' => 12,
        ]);
        $pengunjung = Pengunjung::create(['nama' => 'Budi', 'no_hp' => '081233334444', 'email' => 'budi@contoh.id']);

        $thisMonth = now()->startOfMonth()->addDays(2);
        $lastMonth = now()->subMonthNoOverflow()->startOfMonth()->addDays(5);

        // 1. This month, lunas (2 * 25k = 50k) -> counted
        Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => $thisMonth,
            'jumlah_pengunjung' => 2,
            'total_biaya' => 50000,
            'status' => 'lunas',
        ]);

        // 2. This month, lunas BUT refunded payment -> revenue excluded
        $pRefund = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => $thisMonth,
            'jumlah_pengunjung' => 4,
            'total_biaya' => 100000,
            'status' => 'lunas',
        ]);
        Pembayaran::create([
            'id_pemesanan' => $pRefund->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'status' => 'refunded',
        ]);

        // 3. Last month, lunas (2 * 25k = 50k)
        Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => $lastMonth,
            'jumlah_pengunjung' => 2,
            'total_biaya' => 50000,
            'status' => 'lunas',
        ]);

        $this->actingAs($admin, 'admin')
            ->get('/admin/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('stats.pendapatanBulanIni', 50000)
                ->where('stats.pendapatanBulanLalu', 50000)
                ->where('stats.pemesananBulanIni', 2)
                ->where('stats.sisaKuotaHariIni', 12)
                ->where('stats.totalKuotaHariIni', 20)
            );

        $ym = $thisMonth->format('Y-m');
        $this->actingAs($admin, 'admin')
            ->get("/admin/laporan?mode=mingguan&periode={$ym}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('laporan.summary.reservasi', 2)
                ->where('laporan.summary.pendapatan', 50000)
                ->where('laporan.rekapPaket.0.nama_paket', 'Wisata Sayur')
                ->where('laporan.rekapPaket.0.pendapatan', 50000)
            );

        $csvRes = $this->actingAs($admin, 'admin')
            ->get("/admin/laporan/export?periode={$ym}")
            ->assertOk();
        $csv = $csvRes->streamedContent();
        $this->assertStringContainsString('Kode Booking', $csv);
        $this->assertSame(3, count(array_filter(explode("\n", trim($csv))))); // header + 2 rows in this month
    }

    public function test_p2_admin_lists_expose_pagination_metadata(): void
    {
        $admin = $this->makeSuperadmin();

        foreach (['/admin/tiket', '/admin/pembayaran', '/admin/jadwal', '/admin/pengunjung'] as $url) {
            $this->actingAs($admin, 'admin')
                ->get($url)
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->has('pagination.current_page')
                    ->has('pagination.last_page')
                    ->has('pagination.total')
                );
        }
    }

    public function test_p3_bulk_store_uses_batch_insert_instead_of_n_plus_1_queries(): void
    {
        $admin = $this->makeSuperadmin();
        $p1 = PaketWisata::create(['nama_paket' => 'Paket A', 'harga' => 10000, 'status_aktif' => true]);
        $p2 = PaketWisata::create(['nama_paket' => 'Paket B', 'harga' => 20000, 'status_aktif' => true]);

        $start = now()->addDay()->toDateString();
        $end = now()->addDays(30)->toDateString(); // 30 days * 2 paket * 3 sesi = 180 rows

        DB::flushQueryLog();
        DB::enableQueryLog();

        $this->actingAs($admin, 'admin')
            ->post('/admin/jadwal/bulk', [
                'tanggal_mulai' => $start,
                'tanggal_selesai' => $end,
                'paket_ids' => [$p1->id_paket, $p2->id_paket],
                'sesi' => ['pagi', 'siang', 'sore'],
                'kuota' => 15,
            ])
            ->assertRedirect('/admin/jadwal');

        $queries = DB::getQueryLog();
        DB::disableQueryLog();

        $this->assertSame(180, Jadwal::count());
        // Previously 180 * 2 = 360+ queries; with batch insertOrIgnore it should be tiny (< 10).
        $this->assertLessThan(10, count($queries), 'bulkStore executed too many queries: '.count($queries));
    }

    public function test_p6_review_stats_are_cached_and_invalidated_when_new_review_is_posted(): void
    {
        Cache::forget(SeoService::REVIEW_STATS_CACHE_KEY);
        $paket = PaketWisata::create(['nama_paket' => 'Wisata Anggur', 'harga' => 35000, 'status_aktif' => true]);
        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 10,
            'sisa_kuota' => 9,
        ]);
        $pengunjung = Pengunjung::create(['nama' => 'Putu', 'no_hp' => '081255556666', 'email' => 'putu@contoh.id']);
        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 1,
            'total_biaya' => 35000,
            'status' => 'lunas',
        ]);
        $tiket = Tiket::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'nomor_tiket' => 'TKT-7006',
            'kode_qr' => 'qr-rev-7006',
            'status' => 'digunakan',
        ]);

        $seo = app(SeoService::class);
        $this->assertNull($seo->verifiedReviewStats());
        $this->assertTrue(Cache::has(SeoService::REVIEW_STATS_CACHE_KEY));

        // Submitting a new review must invalidate the cached stats.
        $this->post('/ulasan', [
            'kode' => $tiket->nomor_tiket,
            'email' => $pengunjung->email,
            'rating' => 5,
            'komentar' => 'Sangat seru dan edukatif untuk anak-anak!',
        ])->assertRedirect('/ulasan');

        $this->assertFalse(Cache::has(SeoService::REVIEW_STATS_CACHE_KEY));
        $stats = $seo->verifiedReviewStats();
        $this->assertSame(5.0, (float) ($stats['ratingValue'] ?? 0));
        $this->assertSame(1, (int) ($stats['reviewCount'] ?? 0));
    }

    public function test_p7_reservasi_limits_upcoming_schedule_window_to_90_days(): void
    {
        $paket = PaketWisata::create(['nama_paket' => 'Wisata Anggur', 'harga' => 35000, 'status_aktif' => true]);
        $near = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDays(10)->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 10,
            'sisa_kuota' => 10,
        ]);
        Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDays(120)->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 10,
            'sisa_kuota' => 10,
        ]);

        $this->get('/reservasi')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('jadwalList', 1)
                ->where('jadwalList.0.id_jadwal', $near->id_jadwal)
            );
    }
}
