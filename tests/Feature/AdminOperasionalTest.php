<?php

namespace Tests\Feature;

use App\Http\Controllers\Admin\AdminLaporanController;
use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\PaketWisata;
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
}
