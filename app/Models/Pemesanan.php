<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pemesanan extends Model
{
    protected $table = 'pemesanan';
    protected $primaryKey = 'id_pemesanan';
    public $timestamps = false;

    protected $fillable = [
        'id_pengunjung', 'id_jadwal', 'tanggal_pemesanan',
        'jumlah_pengunjung', 'total_biaya', 'status',
    ];

    protected function casts(): array
    {
        return ['total_biaya' => 'decimal:2', 'tanggal_pemesanan' => 'datetime'];
    }

    public function pengunjung()
    {
        return $this->belongsTo(Pengunjung::class, 'id_pengunjung', 'id_pengunjung');
    }

    public function jadwal()
    {
        return $this->belongsTo(Jadwal::class, 'id_jadwal', 'id_jadwal');
    }

    public function pembayaran()
    {
        return $this->hasOne(Pembayaran::class, 'id_pemesanan', 'id_pemesanan');
    }

    public function tiket()
    {
        return $this->hasMany(Tiket::class, 'id_pemesanan', 'id_pemesanan');
    }

    public function logNotifikasi()
    {
        return $this->hasMany(LogNotifikasi::class, 'id_pemesanan', 'id_pemesanan');
    }
}
