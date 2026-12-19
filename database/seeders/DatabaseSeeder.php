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
        $superadminUsername = (string) env('SEED_SUPERADMIN_USERNAME', '');
        $superadminPassword = (string) env('SEED_SUPERADMIN_PASSWORD', '');
        $adminUsername = (string) env('SEED_ADMIN_USERNAME', '');
        $adminPassword = (string) env('SEED_ADMIN_PASSWORD', '');

        if ($superadminUsername === '' || $superadminPassword === '') {
            throw new \RuntimeException(
                'SEED_SUPERADMIN_USERNAME dan SEED_SUPERADMIN_PASSWORD wajib diisi di .env sebelum menjalankan seeder.'
            );
        }

        Admin::updateOrCreate(
            ['username' => $superadminUsername],
            [
                'nama' => 'Superadmin',
                'password' => $superadminPassword,
                'role' => 'superadmin',
            ]
        );

        if ($adminUsername === '' || $adminPassword === '') {
            throw new \RuntimeException(
                'SEED_ADMIN_USERNAME dan SEED_ADMIN_PASSWORD wajib diisi di .env sebelum menjalankan seeder.'
            );
        }

        if ($adminUsername === $superadminUsername) {
            throw new \RuntimeException(
                'SEED_ADMIN_USERNAME dan SEED_SUPERADMIN_USERNAME harus berbeda agar peran superadmin dan admin tidak saling menimpa.'
            );
        }

        Admin::updateOrCreate(
            ['username' => $adminUsername],
            [
                'nama' => 'Admin',
                'password' => $adminPassword,
                'role' => 'admin',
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
