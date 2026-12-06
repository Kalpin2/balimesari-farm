<?php

namespace Database\Seeders;

use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\Pembayaran;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use App\Models\Tiket;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

/*
 * Seeder data demo interaktif (hanya dijalankan saat APP_DEMO_MODE=true):
 * - Idempotent: aman dipanggil berulang tanpa duplikasi data.
 * - Menyiapkan 4 skenario siap pakai:
 *   1) BMF-001 (budi.demo@balimesarifarm.test): lunas + e-tiket AKTIF (siap cek status & QR).
 *   2) BMF-002 (sari.demo@balimesarifarm.test): menunggu pembayaran (siap coba halaman pembayaran).
 *   3) BMF-003 (putu.demo@balimesarifarm.test): lunas + e-tiket DIGUNAKAN (siap kirim ulasan).
 *   4) BMF-004 (ayu.demo@balimesarifarm.test): lunas + e-tiket DIGUNAKAN + 1 ulasan terbit di beranda.
 */
class DemoSeeder extends Seeder
{
    public function run(): void
    {
        if (Pemesanan::query()->exists()) {
            return;
        }

        $jadwals = Jadwal::query()->with('paketWisata')->orderBy('tanggal')->orderBy('jam_mulai')->get();
        if ($jadwals->isEmpty()) {
            return;
        }

        // Buat gambar bukti transfer contoh (PNG 1x1 hijau valid) di disk lokal privat
        $buktiPath = 'bukti-bayar/demo-struk.png';
        if (! Storage::disk('local')->exists($buktiPath)) {
            $png = base64_decode(
                'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
            );
            Storage::disk('local')->put($buktiPath, $png);
        }

        $skenario = [
            [
                'nama' => 'Budi Santoso (Demo)',
                'no_hp' => '081234560001',
                'email' => 'budi.demo@balimesarifarm.test',
                'instansi' => 'Keluarga Denpasar',
                'jumlah' => 2,
                'catatan' => 'Kunjungan keluarga akhir pekan.',
                'status' => 'lunas',
                'metode' => 'transfer',
                'status_bayar' => 'verified',
                'tiket_status' => 'aktif',
                'ulasan' => null,
            ],
            [
                'nama' => 'Sari Lestari (Demo)',
                'no_hp' => '081234560002',
                'email' => 'sari.demo@balimesarifarm.test',
                'instansi' => 'SDN 1 Kesiman',
                'jumlah' => 4,
                'catatan' => 'Rombongan edukasi anak kelas 3.',
                'status' => 'menunggu',
                'metode' => null,
                'status_bayar' => null,
                'tiket_status' => null,
                'ulasan' => null,
            ],
            [
                'nama' => 'Putu Mahendra (Demo)',
                'no_hp' => '081234560003',
                'email' => 'putu.demo@balimesarifarm.test',
                'instansi' => 'Komunitas Berkebun Bali',
                'jumlah' => 2,
                'catatan' => 'Ingin melihat varietas anggur impor.',
                'status' => 'lunas',
                'metode' => 'qris',
                'status_bayar' => 'verified',
                'tiket_status' => 'digunakan',
                'ulasan' => null,
            ],
            [
                'nama' => 'Ayu Pratiwi (Demo)',
                'no_hp' => '081234560004',
                'email' => 'ayu.demo@balimesarifarm.test',
                'instansi' => 'Keluarga Sanur',
                'jumlah' => 3,
                'catatan' => 'Wisata keluarga hari Minggu.',
                'status' => 'lunas',
                'metode' => 'transfer',
                'status_bayar' => 'verified',
                'tiket_status' => 'digunakan',
                'ulasan' => [
                    'rating' => 5,
                    'komentar' => 'Suasana kebun sangat teduh dan tertata. Anak-anak betah panen sayur segar dan memberi makan kambing didampingi pemandu.',
                ],
            ],
        ];

        foreach ($skenario as $idx => $item) {
            $jadwal = $jadwals[$idx % $jadwals->count()];
            $harga = (float) ($jadwal->paketWisata?->harga ?? 30000);
            $jumlah = min($item['jumlah'], max(1, (int) $jadwal->sisa_kuota));

            $pengunjung = Pengunjung::updateOrCreate(
                ['email' => $item['email']],
                [
                    'nama' => $item['nama'],
                    'no_hp' => $item['no_hp'],
                    'instansi' => $item['instansi'],
                ]
            );

            $pemesanan = Pemesanan::create([
                'id_pengunjung' => $pengunjung->id_pengunjung,
                'id_jadwal' => $jadwal->id_jadwal,
                'tanggal_pemesanan' => now()->subDays(max(0, 3 - $idx)),
                'jumlah_pengunjung' => $jumlah,
                'total_biaya' => $harga * $jumlah,
                'catatan' => $item['catatan'],
                'status' => $item['status'],
            ]);

            if ($jadwal->sisa_kuota >= $jumlah) {
                $jadwal->decrement('sisa_kuota', $jumlah);
            }

            if ($item['metode'] !== null) {
                Pembayaran::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'metode' => $item['metode'],
                    'jumlah_bayar' => $pemesanan->total_biaya,
                    'waktu_bayar' => now()->subDays(max(0, 3 - $idx)),
                    'bukti_bayar' => $buktiPath,
                    'status' => $item['status_bayar'],
                ]);
            }

            if ($item['tiket_status'] !== null) {
                $nomorTiket = sprintf('TKT-%04d', $pemesanan->id_pemesanan);
                Tiket::create([
                    'id_pemesanan' => $pemesanan->id_pemesanan,
                    'nomor_tiket' => $nomorTiket,
                    'kode_qr' => hash('sha256', 'BMF-DEMO-'.$nomorTiket),
                    'status' => $item['tiket_status'],
                ]);

                if ($item['ulasan'] !== null) {
                    LogNotifikasi::create([
                        'id_pemesanan' => $pemesanan->id_pemesanan,
                        'id_admin' => null,
                        'jenis' => 'ulasan_pengunjung',
                        'isi_pesan' => json_encode([
                            'nomor_tiket' => $nomorTiket,
                            'nama' => $pengunjung->nama,
                            'paket' => $jadwal->paketWisata?->nama_paket ?? 'Wisata Kebun',
                            'rating' => $item['ulasan']['rating'],
                            'komentar' => $item['ulasan']['komentar'],
                        ], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
                        'waktu_kirim' => now()->subDay(),
                    ]);
                }
            }
        }
    }
}
