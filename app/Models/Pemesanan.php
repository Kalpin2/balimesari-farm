<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pemesanan extends Model
{
    public const KODE_PREFIX = 'BMF';

    protected $table = 'pemesanan';

    protected $primaryKey = 'id_pemesanan';

    public $timestamps = false;

    protected $fillable = [
        'id_pengunjung', 'id_jadwal', 'tanggal_pemesanan',
        'jumlah_pengunjung', 'total_biaya', 'catatan', 'status',
    ];

    protected function casts(): array
    {
        return ['total_biaya' => 'decimal:2', 'tanggal_pemesanan' => 'datetime'];
    }

    public static function formatKodeBooking(int $idPemesanan): string
    {
        return sprintf('%s-%03d', self::KODE_PREFIX, max(0, $idPemesanan));
    }

    public static function parseKodeBooking(string $kode): ?int
    {
        if (preg_match('/^BMF-(\d+)$/i', trim($kode), $matches) !== 1) {
            return null;
        }

        $id = (int) $matches[1];

        return $id > 0 ? $id : null;
    }

    public function getKodeBookingAttribute(): string
    {
        return $this->id_pemesanan ? self::formatKodeBooking((int) $this->id_pemesanan) : '';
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
