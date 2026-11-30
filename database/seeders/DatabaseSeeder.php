<?php

namespace Database\Seeders;

use App\Models\Admin;
use App\Models\PaketWisata;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $username = (string) env('SEED_ADMIN_USERNAME', '');
        $password = (string) env('SEED_ADMIN_PASSWORD', '');

        if ($username === '' || $password === '') {
            throw new \RuntimeException(
                'SEED_ADMIN_USERNAME dan SEED_ADMIN_PASSWORD wajib diisi di .env sebelum menjalankan seeder.'
            );
        }

        Admin::updateOrCreate(
            ['username' => $username],
            [
                'nama' => 'Superadmin',
                'password' => $password,
                'role' => 'superadmin',
            ]
        );

        $paketSeed = [
            [
                'nama_paket' => 'Wisata Anggur',
                'deskripsi' => 'Menyusuri kebun anggur ±30 varietas yang tumbuh di para-para, melihat perawatan buah, dan memetik sesuai musim.',
                'harga' => 35000,
                'status_aktif' => true,
            ],
            [
                'nama_paket' => 'Wisata Sayur',
                'deskripsi' => 'Berjalan di bedeng kebun sayur, mengenal tanaman yang sedang ditanam, dan ikut memanen sayur bersama pemandu.',
                'harga' => 25000,
                'status_aktif' => true,
            ],
            [
                'nama_paket' => 'Wisata Lele',
                'deskripsi' => 'Melihat kolam budi daya lele, cara pemberian pakan, dan bagaimana air kolam dijaga.',
                'harga' => 25000,
                'status_aktif' => true,
            ],
            [
                'nama_paket' => 'Wisata Kambing',
                'deskripsi' => 'Berkunjung ke peternakan kambing, melihat kandang, dan ikut memberi pakan dengan pendampingan petugas.',
                'harga' => 30000,
                'status_aktif' => true,
            ],
        ];

        foreach ($paketSeed as $paket) {
            PaketWisata::updateOrCreate(
                ['nama_paket' => $paket['nama_paket']],
                [
                    'deskripsi' => $paket['deskripsi'],
                    'harga' => $paket['harga'],
                    'status_aktif' => $paket['status_aktif'],
                ]
            );
        }

        $this->call(JadwalSeeder::class);
    }
}
