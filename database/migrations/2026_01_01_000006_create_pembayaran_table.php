<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pembayaran', function (Blueprint $table) {
            $table->increments('id_pembayaran');
            $table->unsignedInteger('id_pemesanan')->unique();
            $table->string('metode', 50);
            $table->decimal('jumlah_bayar', 12, 2);
            $table->dateTime('waktu_bayar')->nullable();
            $table->string('bukti_bayar')->nullable();
            $table->enum('status', ['menunggu', 'verified', 'ditolak'])->default('menunggu');

            $table->foreign('id_pemesanan')->references('id_pemesanan')->on('pemesanan')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pembayaran');
    }
};
