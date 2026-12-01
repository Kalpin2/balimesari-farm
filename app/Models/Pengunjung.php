<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pengunjung extends Model
{
    protected $table = 'pengunjung';

    protected $primaryKey = 'id_pengunjung';

    public $timestamps = false;

    protected $fillable = ['nama', 'no_hp', 'email', 'instansi'];

    public function pemesanan()
    {
        return $this->hasMany(Pemesanan::class, 'id_pengunjung', 'id_pengunjung');
    }
}
