<?php

namespace Database\Seeders;

use App\Models\Jadwal;
use App\Models\PaketWisata;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class JadwalSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Isi jadwal sesi mendatang selama 14 hari ke depan (pagi & siang)
     * untuk seluruh PaketWisata yang aktif secara idempoten.
     */
    public function run(): void
    {
        $paketAktif = PaketWisata::aktif()
            ->orderBy('id_paket')
            ->get();

        if ($paketAktif->isEmpty()) {
            return;
        }

        $sesiHarian = [
            [
                'jam_mulai' => '08:00:00',
                'jam_selesai' => '10:00:00',
                'kuota' => 15,
            ],
            [
                'jam_mulai' => '13:00:00',
                'jam_selesai' => '15:00:00',
                'kuota' => 15,
            ],
        ];

        $baseDate = now()->startOfDay();

        foreach ($paketAktif as $paket) {
            for ($offsetDays = 1; $offsetDays <= 14; $offsetDays++) {
                $tanggal = $baseDate->copy()->addDays($offsetDays)->toDateString();

                foreach ($sesiHarian as $sesi) {
                    Jadwal::firstOrCreate(
                        [
                            'id_paket' => $paket->id_paket,
                            'tanggal' => $tanggal,
                            'jam_mulai' => $sesi['jam_mulai'],
                        ],
                        [
                            'jam_selesai' => $sesi['jam_selesai'],
                            'kuota' => $sesi['kuota'],
                            'sisa_kuota' => $sesi['kuota'],
                        ]
                    );
                }
            }
        }
    }
}
