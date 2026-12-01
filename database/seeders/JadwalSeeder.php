<?php

namespace Database\Seeders;

use App\Models\Jadwal;
use App\Models\PaketWisata;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class JadwalSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $paketByName = PaketWisata::query()
            ->whereIn('nama_paket', ['Wisata Anggur', 'Wisata Sayur', 'Wisata Lele', 'Wisata Kambing'])
            ->get()
            ->keyBy('nama_paket');

        $template = [
            [
                'nama_paket' => 'Wisata Anggur',
                'offset_days' => 1,
                'jam_mulai' => '08:00:00',
                'jam_selesai' => '10:00:00',
                'kuota' => 15,
                'sisa_kuota' => 12,
            ],
            [
                'nama_paket' => 'Wisata Anggur',
                'offset_days' => 1,
                'jam_mulai' => '13:00:00',
                'jam_selesai' => '15:00:00',
                'kuota' => 15,
                'sisa_kuota' => 0,
            ],
            [
                'nama_paket' => 'Wisata Sayur',
                'offset_days' => 2,
                'jam_mulai' => '08:00:00',
                'jam_selesai' => '10:00:00',
                'kuota' => 15,
                'sisa_kuota' => 9,
            ],
            [
                'nama_paket' => 'Wisata Lele',
                'offset_days' => 2,
                'jam_mulai' => '13:00:00',
                'jam_selesai' => '15:00:00',
                'kuota' => 15,
                'sisa_kuota' => 15,
            ],
            [
                'nama_paket' => 'Wisata Kambing',
                'offset_days' => 3,
                'jam_mulai' => '08:00:00',
                'jam_selesai' => '10:00:00',
                'kuota' => 15,
                'sisa_kuota' => 6,
            ],
            [
                'nama_paket' => 'Wisata Anggur',
                'offset_days' => 5,
                'jam_mulai' => '08:00:00',
                'jam_selesai' => '10:00:00',
                'kuota' => 20,
                'sisa_kuota' => 14,
            ],
        ];

        $baseDate = now()->startOfDay();

        foreach ($template as $row) {
            $paket = $paketByName->get($row['nama_paket']);
            if (! $paket) {
                continue;
            }

            $tanggal = $baseDate->copy()->addDays($row['offset_days'])->toDateString();

            Jadwal::updateOrCreate(
                [
                    'id_paket' => $paket->id_paket,
                    'tanggal' => $tanggal,
                    'jam_mulai' => $row['jam_mulai'],
                ],
                [
                    'jam_selesai' => $row['jam_selesai'],
                    'kuota' => $row['kuota'],
                    'sisa_kuota' => $row['sisa_kuota'],
                ]
            );
        }
    }
}
