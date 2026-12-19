<?php

namespace Tests\Feature;

use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Models\Pemesanan;
use Database\Seeders\JadwalSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PublicPagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_home_displays_only_active_paket_and_upcoming_jadwal(): void
    {
        $aktifPaket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur kebun anggur aktif.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $nonaktifPaket = PaketWisata::create([
            'nama_paket' => 'Wisata Sayur',
            'deskripsi' => 'Paket nonaktif tidak boleh tampil.',
            'harga' => 25000,
            'status_aktif' => false,
        ]);

        $besok = now()->addDay()->toDateString();
        $kemarin = now()->subDay()->toDateString();

        $jadwalBesok = Jadwal::create([
            'id_paket' => $aktifPaket->id_paket,
            'tanggal' => $besok,
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 15,
            'sisa_kuota' => 11,
        ]);

        Jadwal::create([
            'id_paket' => $aktifPaket->id_paket,
            'tanggal' => $kemarin,
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 15,
            'sisa_kuota' => 10,
        ]);

        Jadwal::create([
            'id_paket' => $nonaktifPaket->id_paket,
            'tanggal' => $besok,
            'jam_mulai' => '13:00:00',
            'jam_selesai' => '15:00:00',
            'kuota' => 15,
            'sisa_kuota' => 15,
        ]);

        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Home')
                ->has('paketList', 1)
                ->where('paketList.0.id_paket', $aktifPaket->id_paket)
                ->where('paketList.0.slug', 'kebun-anggur')
                ->where('paketList.0.nama_paket', 'Wisata Anggur')
                ->has('jadwalList', 1)
                ->where('jadwalList.0.id_jadwal', $jadwalBesok->id_jadwal)
                ->where('jadwalList.0.sisa_kuota', 11)
                ->where('jadwalList.0.jam_mulai', '08:00')
            );
    }

    public function test_home_and_paket_detail_do_not_leak_sensitive_or_internal_props(): void
    {
        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur kebun anggur.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDay()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 15,
            'sisa_kuota' => 12,
        ]);

        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Home')
                ->missing('app')
                ->where('auth.admin', null)
                ->missing('paketList.0.status_aktif')
                ->missing('paketList.0.password')
            );

        $this->get('/paket/kebun-anggur')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PaketDetail')
                ->missing('app')
                ->where('auth.admin', null)
                ->missing('paket.status_aktif')
                ->missing('paket.password')
            );
    }

    public function test_paket_detail_shows_active_paket_and_realtime_sisa_kuota(): void
    {
        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Lele',
            'deskripsi' => 'Melihat kolam budi daya lele.',
            'harga' => 25000,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDays(2)->toDateString(),
            'jam_mulai' => '13:00:00',
            'jam_selesai' => '15:00:00',
            'kuota' => 15,
            'sisa_kuota' => 8,
        ]);

        $this->get('/paket/kolam-lele')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('PaketDetail')
                ->where('slug', 'kolam-lele')
                ->where('paket.nama_paket', 'Wisata Lele')
                ->has('jadwalList', 1)
                ->where('jadwalList.0.sisa_kuota', 8)
                ->where('jadwalList.0.penuh', false)
            );

        $jadwal->update(['sisa_kuota' => 0]);

        $this->get('/paket/kolam-lele')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('jadwalList.0.sisa_kuota', 0)
                ->where('jadwalList.0.penuh', true)
            );

        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('jadwalList.0.sisa_kuota', 0)
            );
    }

    public function test_paket_detail_excludes_past_jadwal(): void
    {
        \Carbon\Carbon::setTestNow(\Carbon\Carbon::create(2026, 12, 19, 10, 0, 0, 'Asia/Makassar'));
        try {
            $paket = PaketWisata::create([
                'nama_paket' => 'Wisata Kambing',
                'deskripsi' => 'Berkunjung ke peternakan kambing.',
                'harga' => 30000,
                'status_aktif' => true,
            ]);

            Jadwal::create([
                'id_paket' => $paket->id_paket,
                'tanggal' => now()->subDay()->toDateString(),
                'jam_mulai' => '08:00:00',
                'jam_selesai' => '10:00:00',
                'kuota' => 15,
                'sisa_kuota' => 5,
            ]);

            $hariIni = Jadwal::create([
                'id_paket' => $paket->id_paket,
                'tanggal' => now()->toDateString(),
                'jam_mulai' => '13:00:00',
                'jam_selesai' => '15:00:00',
                'kuota' => 15,
                'sisa_kuota' => 4,
            ]);

            $this->get('/paket/kandang-kambing')
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->has('jadwalList', 1)
                    ->where('jadwalList.0.id_jadwal', $hariIni->id_jadwal)
                );
        } finally {
            \Carbon\Carbon::setTestNow();
        }
    }

    public function test_paket_detail_returns_404_for_inactive_paket(): void
    {
        PaketWisata::create([
            'nama_paket' => 'Wisata Sayur',
            'deskripsi' => 'Paket sementara ditutup.',
            'harga' => 25000,
            'status_aktif' => false,
        ]);

        $this->get('/paket/kebun-sayur')->assertNotFound();
    }

    public function test_paket_detail_returns_404_for_unknown_slug(): void
    {
        PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Paket aktif.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $this->get('/paket/paket-tidak-ada')->assertNotFound();
    }

    public function test_pemesanan_kode_booking_helper(): void
    {
        $this->assertSame('BMF-001', Pemesanan::formatKodeBooking(1));
        $this->assertSame('BMF-042', Pemesanan::formatKodeBooking(42));
        $this->assertSame('BMF-1200', Pemesanan::formatKodeBooking(1200));
        $this->assertSame(1, Pemesanan::parseKodeBooking('BMF-001'));
        $this->assertSame(42, Pemesanan::parseKodeBooking(' bmf-042 '));
        $this->assertNull(Pemesanan::parseKodeBooking('BMF-000'));
        $this->assertNull(Pemesanan::parseKodeBooking('INVALID-1'));
    }

    public function test_jadwal_seeder_is_idempotent_and_upcoming(): void
    {
        foreach (['Wisata Anggur', 'Wisata Sayur', 'Wisata Lele', 'Wisata Kambing'] as $nama) {
            PaketWisata::create([
                'nama_paket' => $nama,
                'deskripsi' => 'Seeder uji.',
                'harga' => 25000,
                'status_aktif' => true,
            ]);
        }

        $this->seed(JadwalSeeder::class);
        $countFirst = Jadwal::count();

        $this->seed(JadwalSeeder::class);
        $countSecond = Jadwal::count();

        $this->assertSame(4 * 14 * 2, $countFirst);
        $this->assertSame($countFirst, $countSecond);
        $this->assertSame(0, Jadwal::whereDate('tanggal', '<', now()->toDateString())->count());
        $this->assertSame($countFirst, Jadwal::where('sisa_kuota', '>', 0)->count());
    }

    public function test_home_jadwal_returns_up_to_seven_complete_dates_ordered_by_paket_id(): void
    {
        $pakets = [];
        foreach (['Wisata Anggur', 'Wisata Sayur', 'Wisata Lele', 'Wisata Kambing'] as $nama) {
            $pakets[] = PaketWisata::create([
                'nama_paket' => $nama,
                'deskripsi' => 'Uji.',
                'harga' => 25000,
                'status_aktif' => true,
            ]);
        }
        $expectedIds = array_map(fn (PaketWisata $p) => (int) $p->id_paket, $pakets);

        // Seed 9 days in scrambled package order (2 sessions/day * 4 packages = 8 rows/day).
        for ($d = 1; $d <= 9; $d++) {
            $tgl = now()->addDays($d)->toDateString();
            foreach (['13:00:00', '08:00:00'] as $jam) {
                $selesai = $jam === '08:00:00' ? '10:00:00' : '15:00:00';
                foreach (array_reverse($pakets) as $paket) {
                    Jadwal::create([
                        'id_paket' => $paket->id_paket,
                        'tanggal' => $tgl,
                        'jam_mulai' => $jam,
                        'jam_selesai' => $selesai,
                        'kuota' => 15,
                        'sisa_kuota' => 10,
                    ]);
                }
            }
        }

        $res = $this->get('/')->assertOk();
        $jadwal = collect($res->viewData('page')['props']['jadwalList'] ?? []);

        // 7 complete dates * 8 rows = 56 rows (no truncated day-2 afternoon!).
        $this->assertCount(7, $jadwal->pluck('tanggal')->unique());
        $this->assertCount(56, $jadwal);

        // Every (tanggal, jam_mulai) group has identical id_paket ordering.
        foreach ($jadwal->groupBy(fn ($r) => $r['tanggal'].'|'.$r['jam_mulai']) as $group) {
            $this->assertSame($expectedIds, $group->pluck('id_paket')->all());
        }
    }
}
