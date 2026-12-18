<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pembayaran', function (Blueprint $table) {
            $table->string('status', 30)->default('menunggu')->change();
            $table->string('snap_token', 255)->nullable()->after('bukti_bayar');
            $table->string('midtrans_order_id', 100)->nullable()->unique()->after('snap_token');
            $table->string('midtrans_transaction_id', 100)->nullable()->index()->after('midtrans_order_id');
            $table->string('payment_type', 60)->nullable()->after('midtrans_transaction_id');
            $table->dateTime('paid_at')->nullable()->after('payment_type');
            $table->dateTime('refunded_at')->nullable()->after('paid_at');
            $table->text('refund_reason')->nullable()->after('refunded_at');
        });
    }

    public function down(): void
    {
        Schema::table('pembayaran', function (Blueprint $table) {
            $table->dropUnique(['midtrans_order_id']);
            $table->dropIndex(['midtrans_transaction_id']);
            $table->dropColumn([
                'snap_token',
                'midtrans_order_id',
                'midtrans_transaction_id',
                'payment_type',
                'paid_at',
                'refunded_at',
                'refund_reason',
            ]);
        });
    }
};
