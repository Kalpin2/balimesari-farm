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

        foreach (['Wisata Anggur', 'Wisata Sayur', 'Wisata Lele', 'Wisata Kambing'] as $namaPaket) {
            PaketWisata::updateOrCreate(
                ['nama_paket' => $namaPaket],
                [
                    'deskripsi' => null,
                    'harga' => 0,
                    'status_aktif' => true,
                ]
            );
        }
    }
}
