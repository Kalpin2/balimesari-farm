<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LogNotifikasi extends Model
{
    protected $table = 'log_notifikasi';

    protected $primaryKey = 'id_log';

    public $timestamps = false;

    protected $fillable = ['id_pemesanan', 'id_admin', 'jenis', 'isi_pesan', 'waktu_kirim'];

    protected function casts(): array
    {
        return ['waktu_kirim' => 'datetime'];
    }

    public function pemesanan()
    {
        return $this->belongsTo(Pemesanan::class, 'id_pemesanan', 'id_pemesanan');
    }

    public function admin()
    {
        return $this->belongsTo(Admin::class, 'id_admin', 'id_admin');
    }
}
