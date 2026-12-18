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
            $table->timestamp('refund_requested_at')->nullable()->after('refund_reason');
            $table->text('refund_rejected_reason')->nullable()->after('refund_requested_at');
        });
    }

    public function down(): void
    {
        Schema::table('pembayaran', function (Blueprint $table) {
            $table->dropColumn([
                'refund_requested_at',
                'refund_rejected_reason',
            ]);
        });
    }
};
