<?php

namespace Tests\Feature;

use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ReservasiTest extends TestCase
{
    use RefreshDatabase;

    private function seedPaketAndJadwal(int $harga = 35000, int $kuota = 15, int $sisa = 10): array
    {
        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur kebun anggur aktif.',
            'harga' => $harga,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDay()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => $kuota,
            'sisa_kuota' => $sisa,
        ]);

        return [$paket, $jadwal];
    }

    public function test_reservasi_page_renders_only_active_paket_and_upcoming_jadwal(): void
    {
        [$paketAktif, $jadwalBesok] = $this->seedPaketAndJadwal();

        $paketNonaktif = PaketWisata::create([
            'nama_paket' => 'Wisata Sayur',
            'deskripsi' => 'Nonaktif.',
            'harga' => 25000,
            'status_aktif' => false,
        ]);

        Jadwal::create([
            'id_paket' => $paketAktif->id_paket,
            'tanggal' => now()->subDay()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 15,
            'sisa_kuota' => 5,
        ]);

        Jadwal::create([
            'id_paket' => $paketNonaktif->id_paket,
            'tanggal' => now()->addDay()->toDateString(),
            'jam_mulai' => '13:00:00',
            'jam_selesai' => '15:00:00',
            'kuota' => 15,
            'sisa_kuota' => 8,
        ]);

        $this->get('/reservasi?paket=kebun-anggur&jadwal='.$jadwalBesok->id_jadwal.'&jumlah=3')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Reservasi')
                ->has('paketList', 1)
                ->where('paketList.0.id_paket', $paketAktif->id_paket)
                ->has('jadwalList', 1)
                ->where('jadwalList.0.id_jadwal', $jadwalBesok->id_jadwal)
                ->where('prefill.id_paket', $paketAktif->id_paket)
                ->where('prefill.id_jadwal', $jadwalBesok->id_jadwal)
                ->where('prefill.jumlah', 3)
                ->has('submissionToken')
            );
    }

    public function test_store_reservasi_creates_pengunjung_pemesanan_and_decrements_kuota_atomically(): void
    {
        [, $jadwal] = $this->seedPaketAndJadwal(harga: 35000, kuota: 15, sisa: 10);

        $response = $this->post('/reservasi', [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 4,
            'nama' => 'Budi Santoso',
            'no_hp' => '0812-3456-7890',
            'email' => 'Budi@Contoh.ID',
            'instansi' => 'SD Negeri 1 Denpasar',
            'setuju' => true,
            'idempotency_key' => (string) Str::uuid(),
        ]);

        $pemesanan = Pemesanan::first();
        $this->assertNotNull($pemesanan);

        $response->assertRedirect('/pembayaran/'.$pemesanan->kode_booking);
        $this->assertSame('menunggu', $pemesanan->status);
        $this->assertSame(4, (int) $pemesanan->jumlah_pengunjung);
        $this->assertSame('140000.00', (string) $pemesanan->total_biaya);

        $this->assertDatabaseHas('pengunjung', [
            'email' => 'budi@contoh.id',
            'nama' => 'Budi Santoso',
            'no_hp' => '081234567890',
            'instansi' => 'SD Negeri 1 Denpasar',
        ]);

        $jadwal->refresh();
        $this->assertSame(6, (int) $jadwal->sisa_kuota);

        // Integrasi sesi B03 -> B04: pengunjung yang baru membuat reservasi langsung
        // dapat membuka /pembayaran/{kode} di sesi yang sama tanpa verifikasi ulang.
        $this->get('/pembayaran/'.$pemesanan->kode_booking)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Reservasi/Pembayaran')
                ->where('needsVerification', false)
                ->where('pesanan.kode', $pemesanan->kode_booking)
                ->where('pesanan.total_biaya', 140000)
            );
    }

    public function test_store_reservasi_ignores_client_manipulated_price_and_status(): void
    {
        [, $jadwal] = $this->seedPaketAndJadwal(harga: 35000, kuota: 15, sisa: 10);

        $this->post('/reservasi', [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 2,
            'nama' => 'Siti Aminah',
            'no_hp' => '081299998888',
            'email' => 'siti@contoh.id',
            'setuju' => true,
            'total_biaya' => 1,
            'harga' => 1,
            'status' => 'lunas',
            'id_pengunjung' => 999,
            'idempotency_key' => (string) Str::uuid(),
        ])->assertRedirect();

        $pemesanan = Pemesanan::firstOrFail();
        $this->assertSame('70000.00', (string) $pemesanan->total_biaya);
        $this->assertSame('menunggu', $pemesanan->status);
        $this->assertNotSame(999, (int) $pemesanan->id_pengunjung);
    }

    public function test_store_reservasi_prevents_double_submit_with_same_idempotency_key(): void
    {
        [, $jadwal] = $this->seedPaketAndJadwal(harga: 35000, kuota: 15, sisa: 10);
        $token = (string) Str::uuid();

        $payload = [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 3,
            'nama' => 'Made Wijaya',
            'no_hp' => '081311112222',
            'email' => 'made@contoh.id',
            'setuju' => true,
            'idempotency_key' => $token,
        ];

        $first = $this->post('/reservasi', $payload);
        $second = $this->post('/reservasi', $payload);

        $this->assertSame(1, Pemesanan::count());
        $pemesanan = Pemesanan::firstOrFail();

        $first->assertRedirect('/pembayaran/'.$pemesanan->kode_booking);
        $second->assertRedirect('/pembayaran/'.$pemesanan->kode_booking);

        $jadwal->refresh();
        $this->assertSame(7, (int) $jadwal->sisa_kuota);
    }

    public function test_store_reservasi_rejects_overbooking_when_quota_insufficient(): void
    {
        [, $jadwal] = $this->seedPaketAndJadwal(harga: 35000, kuota: 15, sisa: 2);

        $response = $this->from('/reservasi')->post('/reservasi', [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 5,
            'nama' => 'Nyoman Adi',
            'no_hp' => '081522223333',
            'email' => 'nyoman@contoh.id',
            'setuju' => true,
            'idempotency_key' => (string) Str::uuid(),
        ]);

        $response->assertRedirect('/reservasi');
        $response->assertSessionHasErrors('jumlah_pengunjung');
        $this->assertSame(0, Pemesanan::count());

        $jadwal->refresh();
        $this->assertSame(2, (int) $jadwal->sisa_kuota);
    }

    public function test_store_reservasi_rejects_inactive_paket_and_past_jadwal(): void
    {
        $paketNonaktif = PaketWisata::create([
            'nama_paket' => 'Wisata Sayur',
            'deskripsi' => 'Nonaktif.',
            'harga' => 25000,
            'status_aktif' => false,
        ]);

        $jadwalNonaktif = Jadwal::create([
            'id_paket' => $paketNonaktif->id_paket,
            'tanggal' => now()->addDay()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 15,
            'sisa_kuota' => 10,
        ]);

        $paketAktif = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Aktif.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $jadwalKemarin = Jadwal::create([
            'id_paket' => $paketAktif->id_paket,
            'tanggal' => now()->subDay()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 15,
            'sisa_kuota' => 10,
        ]);

        $basePayload = [
            'jumlah_pengunjung' => 2,
            'nama' => 'Ketut Rina',
            'no_hp' => '081744445555',
            'email' => 'ketut@contoh.id',
            'setuju' => true,
        ];

        $this->from('/reservasi')
            ->post('/reservasi', [...$basePayload, 'id_jadwal' => $jadwalNonaktif->id_jadwal, 'idempotency_key' => (string) Str::uuid()])
            ->assertRedirect('/reservasi')
            ->assertSessionHasErrors('id_jadwal');

        $this->from('/reservasi')
            ->post('/reservasi', [...$basePayload, 'id_jadwal' => $jadwalKemarin->id_jadwal, 'idempotency_key' => (string) Str::uuid()])
            ->assertRedirect('/reservasi')
            ->assertSessionHasErrors('id_jadwal');

        $this->assertSame(0, Pemesanan::count());
    }

    public function test_store_reservasi_reuses_existing_pengunjung_by_email_without_duplicate_error(): void
    {
        [, $jadwal] = $this->seedPaketAndJadwal(harga: 30000, kuota: 15, sisa: 10);

        $existing = Pengunjung::create([
            'nama' => 'Nama Lama',
            'no_hp' => '081100001111',
            'email' => 'sama@contoh.id',
            'instansi' => null,
        ]);

        $this->post('/reservasi', [
            'id_jadwal' => $jadwal->id_jadwal,
            'jumlah_pengunjung' => 2,
            'nama' => 'Nama Terbaru',
            'no_hp' => '081199990000',
            'email' => 'SAMA@CONTOH.ID',
            'instansi' => 'Komunitas Bali',
            'setuju' => true,
            'idempotency_key' => (string) Str::uuid(),
        ])->assertRedirect();

        $this->assertSame(1, Pengunjung::count());
        $existing->refresh();
        // S10: Unauthenticated reservation must NOT overwrite existing visitor profile data.
        $this->assertSame('Nama Lama', $existing->nama);
        $this->assertSame('081100001111', $existing->no_hp);
        $this->assertNull($existing->instansi);
        $this->assertSame(1, Pemesanan::where('id_pengunjung', $existing->id_pengunjung)->count());
    }

    public function test_store_reservasi_validates_required_fields_and_consent(): void
    {
        [, $jadwal] = $this->seedPaketAndJadwal();

        $this->from('/reservasi')
            ->post('/reservasi', [
                'id_jadwal' => $jadwal->id_jadwal,
                'jumlah_pengunjung' => 0,
                'nama' => 'A',
                'no_hp' => '123',
                'email' => 'bukan-email',
                'setuju' => false,
            ])
            ->assertRedirect('/reservasi')
            ->assertSessionHasErrors(['jumlah_pengunjung', 'nama', 'no_hp', 'email', 'setuju']);

        $this->assertSame(0, Pemesanan::count());
    }
}
