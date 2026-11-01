<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('log_notifikasi', function (Blueprint $table) {
            $table->increments('id_log');
            $table->unsignedInteger('id_pemesanan');
            $table->unsignedInteger('id_admin')->nullable();
            $table->string('jenis', 50);
            $table->text('isi_pesan');
            $table->dateTime('waktu_kirim');

            $table->foreign('id_pemesanan')->references('id_pemesanan')->on('pemesanan')->restrictOnDelete();
            $table->foreign('id_admin')->references('id_admin')->on('admin')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('log_notifikasi');
    }
};
