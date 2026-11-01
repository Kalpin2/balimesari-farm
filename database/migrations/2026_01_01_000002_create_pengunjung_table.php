<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pengunjung', function (Blueprint $table) {
            $table->increments('id_pengunjung');
            $table->string('nama');
            $table->string('no_hp', 20);
            $table->string('email')->unique();
            $table->string('instansi')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pengunjung');
    }
};
