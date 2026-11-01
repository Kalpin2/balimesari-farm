<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pemesanan', function (Blueprint $table) {
            $table->increments('id_pemesanan');
            $table->unsignedInteger('id_pengunjung');
            $table->unsignedInteger('id_jadwal');
            $table->dateTime('tanggal_pemesanan');
            $table->unsignedInteger('jumlah_pengunjung');
            $table->decimal('total_biaya', 12, 2);
            $table->enum('status', ['menunggu', 'lunas', 'batal'])->default('menunggu');

            $table->foreign('id_pengunjung')->references('id_pengunjung')->on('pengunjung')->restrictOnDelete();
            $table->foreign('id_jadwal')->references('id_jadwal')->on('jadwal')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pemesanan');
    }
};
