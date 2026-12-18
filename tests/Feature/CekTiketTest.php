<?php

namespace Tests\Feature;

use App\Models\Jadwal;
use App\Models\PaketWisata;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CekTiketTest extends TestCase
{
    use RefreshDatabase;

    private function seedBooking(string $status = 'lunas', bool $withTicket = true): array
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
            'sisa_kuota' => 12,
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Putu Mahendra',
            'no_hp' => '081277778888',
            'email' => 'putu@contoh.id',
            'instansi' => null,
        ]);

        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 3,
            'total_biaya' => 105000,
            'status' => $status,
        ]);

        $tiket = null;
        if ($withTicket) {
            $tiket = Tiket::create([
                'id_pemesanan' => $pemesanan->id_pemesanan,
                'nomor_tiket' => 'TKT-'.str_pad((string) $pemesanan->id_pemesanan, 4, '0', STR_PAD_LEFT),
                'kode_qr' => 'qr-secret-token-123',
                'status' => 'aktif',
            ]);
        }

        return [$pemesanan, $tiket];
    }

    public function test_cek_lookup_succeeds_with_matching_email_and_hides_when_wrong(): void
    {
        [$pemesanan, $tiket] = $this->seedBooking('lunas', true);
        $kode = $pemesanan->kode_booking;

        $this->post('/cek', [
            'kode' => $kode,
            'email' => 'salah@contoh.id',
        ])
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Cek')
                ->where('hasil.ok', false)
                ->where('hasil.tidakCocok', true)
            );

        $this->post('/cek', [
            'kode' => strtolower($kode),
            'email' => 'PUTU@CONTOH.ID',
        ])
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Cek')
                ->where('hasil.ok', true)
                ->where('hasil.pemesanan.kode', $kode)
                ->where('hasil.tiket.nomor_tiket', $tiket->nomor_tiket)
            );
    }

    public function test_tiket_show_blocks_unauthorized_stranger_and_allows_verified_owner(): void
    {
        [$pemesanan, $tiket] = $this->seedBooking('lunas', true);
        $kode = $pemesanan->kode_booking;

        // Strangers must NOT see QR token or customer PII.
        $this->get("/tiket/{$kode}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Tiket/Show')
                ->where('needsVerification', true)
                ->where('dataTiket', null)
            );

        // GET ?email= must NOT verify (S9).
        $this->get("/tiket/{$kode}?email=putu@contoh.id")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('needsVerification', true)
                ->where('dataTiket', null)
            );

        // Wrong email via POST fails verification.
        $this->from("/tiket/{$kode}")
            ->post("/tiket/{$kode}/verifikasi", ['email' => 'oranglain@contoh.id'])
            ->assertRedirect("/tiket/{$kode}")
            ->assertSessionHasErrors('email');

        // Matching email via POST grants access and remembers session.
        $this->post("/tiket/{$kode}/verifikasi", ['email' => 'putu@contoh.id'])
            ->assertRedirect("/tiket/{$kode}");

        $this->get("/tiket/{$kode}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('needsVerification', false)
                ->where('dataTiket.tiket.nomor_tiket', $tiket->nomor_tiket)
                ->where('dataTiket.tiket.kode_qr', 'qr-secret-token-123')
            );
    }

    public function test_tiket_show_reports_belum_lunas_when_not_paid_and_404_for_missing(): void
    {
        [$pemesanan] = $this->seedBooking('menunggu', false);
        $kode = $pemesanan->kode_booking;

        $this->post("/tiket/{$kode}/verifikasi", ['email' => 'putu@contoh.id'])
            ->assertRedirect("/tiket/{$kode}");

        $this->get("/tiket/{$kode}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('needsVerification', false)
                ->where('belumLunas', true)
                ->where('dataTiket', null)
            );

        // S9: Unauthenticated missing booking returns uniform verification screen (no 404 oracle).
        $this->get('/tiket/BMF-999')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('needsVerification', true)
                ->where('dataTiket', null)
            );
    }
}
