<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Jadwal extends Model
{
    use SoftDeletes;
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

    public function paketWisataWithTrashed()
    {
        return $this->belongsTo(PaketWisata::class, 'id_paket', 'id_paket')->withTrashed();
    }

    public function pemesanan()
    {
        return $this->hasMany(Pemesanan::class, 'id_jadwal', 'id_jadwal');
    }

    public function scopeMendatang(Builder $query): Builder
    {
        $nowWita = now()->timezone('Asia/Makassar');
        $today = $nowWita->toDateString();
        $nowTime = $nowWita->format('H:i:s');

        return $query->where(function (Builder $q) use ($today, $nowTime): void {
            $q->where('tanggal', '>', $today)
                ->orWhere(function (Builder $todayQuery) use ($today, $nowTime): void {
                    $todayQuery->where('tanggal', $today)
                        ->where('jam_mulai', '>', $nowTime);
                });
        });
    }

    public function isSudahLewat(): bool
    {
        $nowWita = now()->timezone('Asia/Makassar');
        $tanggal = substr((string) $this->tanggal, 0, 10);
        $today = $nowWita->toDateString();

        if ($tanggal < $today) {
            return true;
        }

        if ($tanggal === $today) {
            $jamMulai = strlen((string) $this->jam_mulai) === 5
                ? ((string) $this->jam_mulai).':00'
                : (string) $this->jam_mulai;

            return $jamMulai <= $nowWita->format('H:i:s');
        }

        return false;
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
