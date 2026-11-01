<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PaketWisata extends Model
{
    protected $table = 'paket_wisata';
    protected $primaryKey = 'id_paket';
    public $timestamps = false;

    protected $fillable = ['nama_paket', 'deskripsi', 'harga', 'status_aktif'];

    protected function casts(): array
    {
        return ['status_aktif' => 'boolean', 'harga' => 'decimal:2'];
    }

    public function jadwal()
    {
        return $this->hasMany(Jadwal::class, 'id_paket', 'id_paket');
    }
}
