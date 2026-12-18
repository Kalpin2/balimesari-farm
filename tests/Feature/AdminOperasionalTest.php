<?php

namespace Tests\Feature;

use App\Http\Controllers\Admin\AdminLaporanController;
use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminOperasionalTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): Admin
    {
        return Admin::create([
            'nama' => 'Manajer Kebun',
            'username' => 'manajer',
            'password' => 'rahasia123',
            'role' => 'superadmin',
        ]);
    }

    public function test_guest_is_redirected_from_operational_admin_routes(): void
    {
        $this->get('/admin')->assertRedirect('/admin/dashboard');
        $this->get('/admin/dashboard')->assertRedirect('/admin/login');
        $this->get('/admin/pengunjung')->assertRedirect('/admin/login');
        $this->get('/admin/laporan')->assertRedirect('/admin/login');
        $this->get('/admin/laporan/export')->assertRedirect('/admin/login');
    }

    public function test_dashboard_pengunjung_and_laporan_display_realtime_aggregates(): void
    {
        $admin = $this->admin();

        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur kebun anggur.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 20,
            'sisa_kuota' => 14,
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Wayan Sukma',
            'no_hp' => '081255556666',
            'email' => 'wayan@contoh.id',
            'instansi' => 'SMA 1 Denpasar',
        ]);

        Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 4,
            'total_biaya' => 140000,
            'status' => 'lunas',
        ]);

        Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 2,
            'total_biaya' => 70000,
            'status' => 'menunggu',
        ]);

        $this->actingAs($admin, 'admin')
            ->get('/admin/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Dashboard')
                ->where('stats.pemesananHariIni', 2)
                ->where('stats.sisaKuotaHariIni', 14)
                ->where('stats.totalKuotaHariIni', 20)
                ->where('stats.menungguVerifikasi', 1)
                ->has('pemesananTerbaru', 2)
            );

        $this->actingAs($admin, 'admin')
            ->get('/admin/pengunjung')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Pengunjung')
                ->has('pengunjungList', 1)
                ->where('pengunjungList.0.nama', 'Wayan Sukma')
                ->where('pengunjungList.0.pemesanan_count', 2)
            );

        $this->actingAs($admin, 'admin')
            ->get('/admin/laporan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Laporan')
                ->where('laporan.summary.reservasi', 2)
                ->where('laporan.summary.pengunjung', 6)
                ->where('laporan.summary.pendapatan', 140000)
            );
    }

    public function test_csv_export_neutralizes_spreadsheet_formula_injection(): void
    {
        $admin = $this->admin();

        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Aktif.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDay()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 20,
            'sisa_kuota' => 18,
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => '=CMD|"/C calc"!A0',
            'no_hp' => '081200009999',
            'email' => 'evil@contoh.id',
            'instansi' => '+SUM(A1:A2)',
        ]);

        Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 2,
            'total_biaya' => 70000,
            'status' => 'lunas',
        ]);

        $this->assertSame("'=CMD|x", AdminLaporanController::sanitizeCsvCell('=CMD|x'));
        $this->assertSame("'+SUM(1)", AdminLaporanController::sanitizeCsvCell('+SUM(1)'));
        $this->assertSame("'-1+1", AdminLaporanController::sanitizeCsvCell('-1+1'));
        $this->assertSame("'@SUM(1)", AdminLaporanController::sanitizeCsvCell('@SUM(1)'));

        $response = $this->actingAs($admin, 'admin')
            ->get('/admin/laporan/export');

        $response->assertOk();
        $csv = $response->streamedContent();
        $this->assertStringContainsString("'=CMD|", $csv);
    }

    public function test_laporan_supports_mingguan_bulanan_and_tahunan_aggregations(): void
    {
        $admin = $this->admin();

        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur anggur.',
            'harga' => 50000,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => '2026-12-20',
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 20,
            'sisa_kuota' => 10,
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Made Analitik',
            'no_hp' => '081277778888',
            'email' => 'made@contoh.id',
            'instansi' => 'BMF QA',
        ]);

        // 2025 booking (lunas)
        Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => '2025-11-10 09:00:00',
            'jumlah_pengunjung' => 2,
            'total_biaya' => 100000,
            'status' => 'lunas',
        ]);

        // 2026-06 booking (lunas)
        Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => '2026-06-15 09:00:00',
            'jumlah_pengunjung' => 3,
            'total_biaya' => 150000,
            'status' => 'lunas',
        ]);

        // 2026-12 booking (lunas)
        Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => '2026-12-05 10:00:00',
            'jumlah_pengunjung' => 4,
            'total_biaya' => 200000,
            'status' => 'lunas',
        ]);

        // 2026-12 refunded booking (must NOT count in revenue)
        $refunded = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => '2026-12-12 11:00:00',
            'jumlah_pengunjung' => 2,
            'total_biaya' => 100000,
            'status' => 'batal',
        ]);
        Pembayaran::create([
            'id_pemesanan' => $refunded->id_pemesanan,
            'metode' => 'midtrans',
            'jumlah_bayar' => 100000,
            'midtrans_order_id' => 'BMF-LPR-REFUND-1',
            'status' => 'refunded',
        ]);

        // 1. Mode Mingguan (2026-12): 2 orders, 6 visitors, 200000 net revenue, 4 week buckets
        $this->actingAs($admin, 'admin')
            ->get('/admin/laporan?mode=mingguan&periode=2026-12')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Laporan')
                ->where('laporan.mode', 'mingguan')
                ->where('laporan.summary.reservasi', 2)
                ->where('laporan.summary.pengunjung', 6)
                ->where('laporan.summary.pendapatan', 200000)
                ->has('laporan.chartSeries', 4)
            );

        // 2. Mode Bulanan (2026): 3 orders in 2026, 9 visitors, 350000 net revenue, 12 month buckets
        $this->actingAs($admin, 'admin')
            ->get('/admin/laporan?mode=bulanan&tahun=2026')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Laporan')
                ->where('laporan.mode', 'bulanan')
                ->where('laporan.tahunAktif', '2026')
                ->where('laporan.summary.reservasi', 3)
                ->where('laporan.summary.pengunjung', 9)
                ->where('laporan.summary.pendapatan', 350000)
                ->has('laporan.chartSeries', 12)
                ->where('laporan.chartSeries.5.n', 1) // Jun
                ->where('laporan.chartSeries.11.n', 2) // Des
            );

        // 3. Mode Tahunan (All years): 4 orders, 11 visitors, 450000 net revenue, 2 year buckets (2025 & 2026)
        $this->actingAs($admin, 'admin')
            ->get('/admin/laporan?mode=tahunan')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Laporan')
                ->where('laporan.mode', 'tahunan')
                ->where('laporan.summary.reservasi', 4)
                ->where('laporan.summary.pengunjung', 11)
                ->where('laporan.summary.pendapatan', 450000)
                ->has('laporan.chartSeries', 2)
                ->where('laporan.chartSeries.0.label', '2025')
                ->where('laporan.chartSeries.0.pendapatan', 100000)
                ->where('laporan.chartSeries.1.label', '2026')
                ->where('laporan.chartSeries.1.pendapatan', 350000)
            );
    }
}
