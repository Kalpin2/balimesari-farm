<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminPaketJadwalTest extends TestCase
{
    use RefreshDatabase;

    private function adminUser(): Admin
    {
        return Admin::create([
            'nama' => 'Admin Uji',
            'username' => 'admin_uji',
            'password' => 'rahasia123',
            'role' => 'admin',
        ]);
    }

    public function test_guest_cannot_access_admin_paket_or_jadwal_routes(): void
    {
        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur kebun anggur.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDay()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 15,
            'sisa_kuota' => 15,
        ]);

        $this->get('/admin/paket')->assertRedirect('/admin/login');
        $this->post('/admin/paket', [])->assertRedirect('/admin/login');
        $this->put("/admin/paket/{$paket->id_paket}", [])->assertRedirect('/admin/login');
        $this->delete("/admin/paket/{$paket->id_paket}")->assertRedirect('/admin/login');

        $this->get('/admin/jadwal')->assertRedirect('/admin/login');
        $this->post('/admin/jadwal', [])->assertRedirect('/admin/login');
        $this->put("/admin/jadwal/{$jadwal->id_jadwal}", [])->assertRedirect('/admin/login');
        $this->delete("/admin/jadwal/{$jadwal->id_jadwal}")->assertRedirect('/admin/login');
    }

    public function test_admin_can_crud_paket_and_rejects_negative_price(): void
    {
        $admin = $this->adminUser();

        $this->actingAs($admin, 'admin')
            ->post('/admin/paket', [
                'nama_paket' => 'Wisata Hidroponik',
                'deskripsi' => 'Belajar menanam hidroponik.',
                'harga' => 40000,
                'status_aktif' => true,
            ])
            ->assertRedirect('/admin/paket');

        $paket = PaketWisata::where('nama_paket', 'Wisata Hidroponik')->firstOrFail();
        $this->assertSame('40000.00', (string) $paket->harga);
        $this->assertTrue($paket->status_aktif);

        $this->actingAs($admin, 'admin')
            ->from('/admin/paket')
            ->post('/admin/paket', [
                'nama_paket' => 'Paket Harga Negatif',
                'harga' => -5000,
                'status_aktif' => true,
            ])
            ->assertRedirect('/admin/paket')
            ->assertSessionHasErrors('harga');

        $this->actingAs($admin, 'admin')
            ->put("/admin/paket/{$paket->id_paket}", [
                'nama_paket' => 'Wisata Hidroponik Plus',
                'deskripsi' => 'Diperbarui.',
                'harga' => 45000,
                'status_aktif' => false,
            ])
            ->assertRedirect('/admin/paket');

        $paket->refresh();
        $this->assertSame('Wisata Hidroponik Plus', $paket->nama_paket);
        $this->assertSame('45000.00', (string) $paket->harga);
        $this->assertFalse($paket->status_aktif);

        $this->actingAs($admin, 'admin')
            ->get('/admin/paket')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Paket')
                ->has('paketList', 1)
                ->where('paketList.0.nama_paket', 'Wisata Hidroponik Plus')
            );

        $this->actingAs($admin, 'admin')
            ->delete("/admin/paket/{$paket->id_paket}")
            ->assertRedirect('/admin/paket');

        $this->assertSame(0, PaketWisata::count());
    }

    public function test_admin_jadwal_rejects_overlapping_times_on_same_paket_and_date(): void
    {
        $admin = $this->adminUser();
        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Aktif.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $besok = now()->addDay()->toDateString();

        $this->actingAs($admin, 'admin')
            ->post('/admin/jadwal', [
                'id_paket' => $paket->id_paket,
                'tanggal' => $besok,
                'jam_mulai' => '08:00',
                'jam_selesai' => '10:00',
                'kuota' => 20,
            ])
            ->assertRedirect('/admin/jadwal');

        $this->actingAs($admin, 'admin')
            ->from('/admin/jadwal')
            ->post('/admin/jadwal', [
                'id_paket' => $paket->id_paket,
                'tanggal' => $besok,
                'jam_mulai' => '09:30',
                'jam_selesai' => '11:30',
                'kuota' => 15,
            ])
            ->assertRedirect('/admin/jadwal')
            ->assertSessionHasErrors('jam_mulai');

        $this->assertSame(1, Jadwal::count());

        $this->actingAs($admin, 'admin')
            ->post('/admin/jadwal', [
                'id_paket' => $paket->id_paket,
                'tanggal' => $besok,
                'jam_mulai' => '10:00',
                'jam_selesai' => '12:00',
                'kuota' => 15,
            ])
            ->assertRedirect('/admin/jadwal');

        $this->assertSame(2, Jadwal::count());
    }

    public function test_admin_jadwal_update_preserves_booked_count_and_blocks_underflow_or_booked_delete(): void
    {
        $admin = $this->adminUser();
        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Aktif.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $besok = now()->addDay()->toDateString();
        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => $besok,
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 20,
            'sisa_kuota' => 14, // 6 sudah terisi
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Adi Putra',
            'no_hp' => '081234567890',
            'email' => 'adi@contoh.id',
            'instansi' => null,
        ]);

        Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 6,
            'total_biaya' => 210000,
            'status' => 'menunggu',
        ]);

        $this->actingAs($admin, 'admin')
            ->from('/admin/jadwal')
            ->put("/admin/jadwal/{$jadwal->id_jadwal}", [
                'id_paket' => $paket->id_paket,
                'tanggal' => $besok,
                'jam_mulai' => '08:00',
                'jam_selesai' => '10:00',
                'kuota' => 5,
            ])
            ->assertRedirect('/admin/jadwal')
            ->assertSessionHasErrors('kuota');

        $this->actingAs($admin, 'admin')
            ->put("/admin/jadwal/{$jadwal->id_jadwal}", [
                'id_paket' => $paket->id_paket,
                'tanggal' => $besok,
                'jam_mulai' => '08:00',
                'jam_selesai' => '10:00',
                'kuota' => 25,
            ])
            ->assertRedirect('/admin/jadwal');

        $jadwal->refresh();
        $this->assertSame(25, (int) $jadwal->kuota);
        $this->assertSame(19, (int) $jadwal->sisa_kuota);

        $this->actingAs($admin, 'admin')
            ->from('/admin/jadwal')
            ->delete("/admin/jadwal/{$jadwal->id_jadwal}")
            ->assertRedirect('/admin/jadwal')
            ->assertSessionHasErrors('jadwal');

        $this->assertDatabaseHas('jadwal', ['id_jadwal' => $jadwal->id_jadwal]);
    }
}
