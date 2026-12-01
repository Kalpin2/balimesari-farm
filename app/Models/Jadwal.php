<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Jadwal extends Model
{
    protected $table = 'jadwal';

    protected $primaryKey = 'id_jadwal';

    public $timestamps = false;

    protected $fillable = ['id_paket', 'tanggal', 'jam_mulai', 'jam_selesai', 'kuota', 'sisa_kuota'];

    protected function casts(): array
    {
        return [
            'kuota' => 'integer',
            'sisa_kuota' => 'integer',
        ];
    }

    public function paketWisata()
    {
        return $this->belongsTo(PaketWisata::class, 'id_paket', 'id_paket');
    }

    public function pemesanan()
    {
        return $this->hasMany(Pemesanan::class, 'id_jadwal', 'id_jadwal');
    }

    public function scopeMendatang(Builder $query): Builder
    {
        return $query->whereDate('tanggal', '>=', now()->toDateString());
    }

    public function formattedJamMulai(): string
    {
        return substr((string) $this->jam_mulai, 0, 5);
    }

    public function formattedJamSelesai(): string
    {
        return substr((string) $this->jam_selesai, 0, 5);
    }
}
