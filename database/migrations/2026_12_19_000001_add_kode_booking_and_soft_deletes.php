<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('paket_wisata', 'deleted_at')) {
            Schema::table('paket_wisata', function (Blueprint $table): void {
                $table->softDeletes();
            });
        }

        if (! Schema::hasColumn('jadwal', 'deleted_at')) {
            Schema::table('jadwal', function (Blueprint $table): void {
                $table->softDeletes();
            });
        }

        Schema::table('pemesanan', function (Blueprint $table): void {
            if (! Schema::hasColumn('pemesanan', 'kode_booking')) {
                $table->string('kode_booking', 20)->nullable()->unique('uq_pemesanan_kode_booking')->after('id_pemesanan');
            }
            if (! Schema::hasColumn('pemesanan', 'deleted_at')) {
                $table->softDeletes();
            }
        });

        if (! Schema::hasColumn('pembayaran', 'deleted_at')) {
            Schema::table('pembayaran', function (Blueprint $table): void {
                $table->softDeletes();
            });
        }

        if (! Schema::hasColumn('tiket', 'deleted_at')) {
            Schema::table('tiket', function (Blueprint $table): void {
                $table->softDeletes();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('tiket', 'deleted_at')) {
            Schema::table('tiket', function (Blueprint $table): void {
                $table->dropSoftDeletes();
            });
        }

        if (Schema::hasColumn('pembayaran', 'deleted_at')) {
            Schema::table('pembayaran', function (Blueprint $table): void {
                $table->dropSoftDeletes();
            });
        }

        Schema::table('pemesanan', function (Blueprint $table): void {
            if (Schema::hasColumn('pemesanan', 'kode_booking')) {
                $table->dropUnique('uq_pemesanan_kode_booking');
                $table->dropColumn('kode_booking');
            }
            if (Schema::hasColumn('pemesanan', 'deleted_at')) {
                $table->dropSoftDeletes();
            }
        });

        if (Schema::hasColumn('jadwal', 'deleted_at')) {
            Schema::table('jadwal', function (Blueprint $table): void {
                $table->dropSoftDeletes();
            });
        }

        if (Schema::hasColumn('paket_wisata', 'deleted_at')) {
            Schema::table('paket_wisata', function (Blueprint $table): void {
                $table->dropSoftDeletes();
            });
        }
    }
};
