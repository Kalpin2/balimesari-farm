<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Tiket extends Model
{
    use SoftDeletes;
    protected $table = 'tiket';

    protected $primaryKey = 'id_tiket';

    public $timestamps = false;

    protected $fillable = ['id_pemesanan', 'nomor_tiket', 'kode_qr', 'status'];

    public function pemesanan()
    {
        return $this->belongsTo(Pemesanan::class, 'id_pemesanan', 'id_pemesanan')->withTrashed();
    }
}
