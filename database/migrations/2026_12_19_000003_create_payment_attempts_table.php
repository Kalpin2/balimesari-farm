<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('payment_attempts')) {
            Schema::create('payment_attempts', function (Blueprint $table): void {
                $table->increments('id');
                $table->unsignedInteger('id_pembayaran');
                $table->unsignedInteger('id_pemesanan');
                $table->string('midtrans_order_id', 100)->unique('uq_payment_attempts_order_id');
                $table->string('snap_token', 255)->nullable();
                $table->string('status', 30)->default('pending');
                $table->timestamps();

                $table->index('id_pembayaran', 'idx_payment_attempts_pembayaran');
                $table->index('id_pemesanan', 'idx_payment_attempts_pemesanan');
                $table->foreign('id_pembayaran')
                    ->references('id_pembayaran')
                    ->on('pembayaran')
                    ->restrictOnDelete();
            });
        }

        // Backfill existing midtrans_order_id rows from pembayaran non-destructively.
        DB::table('pembayaran')
            ->whereNotNull('midtrans_order_id')
            ->where('midtrans_order_id', '!=', '')
            ->orderBy('id_pembayaran')
            ->chunkById(100, function ($rows): void {
                $now = now()->timezone('Asia/Makassar')->toDateTimeString();
                $batch = [];
                foreach ($rows as $row) {
                    $batch[] = [
                        'id_pembayaran' => (int) $row->id_pembayaran,
                        'id_pemesanan' => (int) $row->id_pemesanan,
                        'midtrans_order_id' => (string) $row->midtrans_order_id,
                        'snap_token' => $row->snap_token,
                        'status' => (string) ($row->status ?: 'pending'),
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
                if ($batch !== []) {
                    DB::table('payment_attempts')->insertOrIgnore($batch);
                }
            }, 'id_pembayaran');
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_attempts');
    }
};
