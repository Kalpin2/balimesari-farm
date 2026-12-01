<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pembayaran extends Model
{
    protected $table = 'pembayaran';

    protected $primaryKey = 'id_pembayaran';

    public $timestamps = false;

    protected $fillable = [
        'id_pemesanan', 'metode', 'jumlah_bayar', 'waktu_bayar', 'bukti_bayar', 'status',
    ];

    protected function casts(): array
    {
        return ['jumlah_bayar' => 'decimal:2', 'waktu_bayar' => 'datetime'];
    }

    public function pemesanan()
    {
        return $this->belongsTo(Pemesanan::class, 'id_pemesanan', 'id_pemesanan');
    }
}
