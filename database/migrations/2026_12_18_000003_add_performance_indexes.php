<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('jadwal', function (Blueprint $table): void {
            $table->index('tanggal', 'idx_jadwal_tanggal');
            $table->unique(['id_paket', 'tanggal', 'jam_mulai'], 'uq_jadwal_paket_tanggal_jam');
        });

        Schema::table('pemesanan', function (Blueprint $table): void {
            $table->index('tanggal_pemesanan', 'idx_pemesanan_tanggal');
            $table->index('status', 'idx_pemesanan_status');
            $table->index(['status', 'tanggal_pemesanan'], 'idx_pemesanan_status_tanggal');
        });

        Schema::table('pembayaran', function (Blueprint $table): void {
            $table->index('status', 'idx_pembayaran_status');
        });

        Schema::table('tiket', function (Blueprint $table): void {
            $table->index('kode_qr', 'idx_tiket_kode_qr');
        });

        Schema::table('log_notifikasi', function (Blueprint $table): void {
            $table->index(['jenis', 'waktu_kirim'], 'idx_log_jenis_waktu');
            $table->index(['id_pemesanan', 'jenis'], 'idx_log_pemesanan_jenis');
        });
    }

    public function down(): void
    {
        Schema::table('jadwal', function (Blueprint $table): void {
            $table->dropIndex('idx_jadwal_tanggal');
            $table->dropUnique('uq_jadwal_paket_tanggal_jam');
        });

        Schema::table('pemesanan', function (Blueprint $table): void {
            $table->dropIndex('idx_pemesanan_tanggal');
            $table->dropIndex('idx_pemesanan_status');
            $table->dropIndex('idx_pemesanan_status_tanggal');
        });

        Schema::table('pembayaran', function (Blueprint $table): void {
            $table->dropIndex('idx_pembayaran_status');
        });

        Schema::table('tiket', function (Blueprint $table): void {
            $table->dropIndex('idx_tiket_kode_qr');
        });

        Schema::table('log_notifikasi', function (Blueprint $table): void {
            $table->dropIndex('idx_log_jenis_waktu');
            $table->dropIndex('idx_log_pemesanan_jenis');
        });
    }
};
