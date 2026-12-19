<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Pemesanan extends Model
{
    use SoftDeletes;

    public const KODE_PREFIX = 'BMF';

    protected $table = 'pemesanan';

    protected $primaryKey = 'id_pemesanan';

    public $timestamps = false;

    protected $fillable = [
        'kode_booking', 'id_pengunjung', 'id_jadwal', 'tanggal_pemesanan',
        'jumlah_pengunjung', 'total_biaya', 'catatan', 'status',
        'nama_paket_snapshot', 'harga_satuan_snapshot',
        'tanggal_kunjungan_snapshot', 'jam_mulai_snapshot', 'jam_selesai_snapshot',
        'nama_pengunjung_snapshot', 'email_snapshot', 'no_hp_snapshot', 'instansi_snapshot',
    ];

    protected static function booted(): void
    {
        static::creating(function (self $pemesanan): void {
            if (empty($pemesanan->attributes['kode_booking'])) {
                $pemesanan->attributes['kode_booking'] = self::generateUniqueKodeBooking();
            } else {
                $pemesanan->attributes['kode_booking'] = strtoupper(trim((string) $pemesanan->attributes['kode_booking']));
            }
        });
    }

    protected function casts(): array
    {
        return [
            'total_biaya' => 'decimal:2',
            'harga_satuan_snapshot' => 'decimal:2',
            'tanggal_pemesanan' => 'datetime',
            'tanggal_kunjungan_snapshot' => 'date:Y-m-d',
        ];
    }

    public static function generateUniqueKodeBooking(int $digits = 8): string
    {
        $lengths = $digits === 9 ? [9] : [8, 9];

        foreach ($lengths as $len) {
            $min = 10 ** ($len - 1);
            $max = (10 ** $len) - 1;

            for ($attempt = 0; $attempt < 50; $attempt++) {
                $candidate = self::KODE_PREFIX.random_int($min, $max);
                $existsInBooking = static::withTrashed()->where('kode_booking', $candidate)->exists();
                $existsInTiket = Tiket::withTrashed()->where('nomor_tiket', $candidate)->exists();
                if (! $existsInBooking && ! $existsInTiket) {
                    return $candidate;
                }
            }
        }

        throw new \RuntimeException('Gagal menghasilkan kode booking unik.');
    }

    public static function normalizeKodeInput(string $kode): string
    {
        return strtoupper(trim($kode));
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

    public static function findByAnyCode(string $kode, bool $withTrashed = false, array $with = [], bool $lock = false): ?self
    {
        $normalized = self::normalizeKodeInput($kode);
        if ($normalized === '') {
            return null;
        }

        $baseQuery = function () use ($withTrashed, $with, $lock) {
            $q = $withTrashed ? static::withTrashed() : static::query();
            if ($with !== []) {
                $q->with($with);
            }
            if ($lock) {
                $q->lockForUpdate();
            }

            return $q;
        };

        // 1. Exact match on unified random kode_booking (e.g. BMF48291736, case-insensitive)
        $byKode = $baseQuery()->where('kode_booking', $normalized)->first();
        if ($byKode) {
            return $byKode;
        }

        // 2. Match via ticket nomor_tiket (supports unified BMF######## and legacy TKT-0032)
        $tiketQuery = $withTrashed ? Tiket::withTrashed() : Tiket::query();
        $tiket = $tiketQuery->where('nomor_tiket', $normalized)->first();
        if ($tiket) {
            return $baseQuery()->where('id_pemesanan', $tiket->id_pemesanan)->first();
        }

        // 3. Legacy BMF-032 fallback (strictly ONLY for rows where kode_booking IS NULL)
        $legacyId = self::parseKodeBooking($normalized);
        if ($legacyId !== null) {
            return $baseQuery()
                ->whereNull('kode_booking')
                ->where('id_pemesanan', $legacyId)
                ->first();
        }

        // 4. Legacy TKT-0032 fallback (strictly ONLY for rows where kode_booking IS NULL)
        if (preg_match('/^TKT-(\d+)$/i', $normalized, $matches) === 1) {
            $idFromTiket = (int) $matches[1];
            if ($idFromTiket > 0) {
                return $baseQuery()
                    ->whereNull('kode_booking')
                    ->where('id_pemesanan', $idFromTiket)
                    ->first();
            }
        }

        return null;
    }

    public function getKodeBookingAttribute(): string
    {
        $stored = $this->attributes['kode_booking'] ?? null;
        if (is_string($stored) && $stored !== '') {
            return strtoupper($stored);
        }

        return $this->id_pemesanan ? self::formatKodeBooking((int) $this->id_pemesanan) : '';
    }

    public function snapshotNamaPaket(): string
    {
        if (is_string($this->nama_paket_snapshot) && $this->nama_paket_snapshot !== '') {
            return $this->nama_paket_snapshot;
        }

        $paket = $this->jadwal?->paketWisataWithTrashed;

        return $paket ? (string) $paket->nama_paket : '';
    }

    public function snapshotHargaSatuan(): float
    {
        if ($this->harga_satuan_snapshot !== null) {
            return (float) $this->harga_satuan_snapshot;
        }

        $paket = $this->jadwal?->paketWisataWithTrashed;
        if ($paket) {
            return (float) $paket->harga;
        }

        return (int) $this->jumlah_pengunjung > 0
            ? round(((float) $this->total_biaya) / (int) $this->jumlah_pengunjung, 2)
            : 0.0;
    }

    public function snapshotTanggalKunjungan(): string
    {
        if (! empty($this->tanggal_kunjungan_snapshot)) {
            return substr((string) $this->tanggal_kunjungan_snapshot, 0, 10);
        }

        return $this->jadwal ? substr((string) $this->jadwal->tanggal, 0, 10) : '';
    }

    public function snapshotJamMulai(): string
    {
        if (is_string($this->jam_mulai_snapshot) && $this->jam_mulai_snapshot !== '') {
            return substr($this->jam_mulai_snapshot, 0, 5);
        }

        return $this->jadwal ? $this->jadwal->formattedJamMulai() : '';
    }

    public function snapshotJamSelesai(): string
    {
        if (is_string($this->jam_selesai_snapshot) && $this->jam_selesai_snapshot !== '') {
            return substr($this->jam_selesai_snapshot, 0, 5);
        }

        return $this->jadwal ? $this->jadwal->formattedJamSelesai() : '';
    }

    public function snapshotNamaPengunjung(): string
    {
        if (is_string($this->nama_pengunjung_snapshot) && $this->nama_pengunjung_snapshot !== '') {
            return $this->nama_pengunjung_snapshot;
        }

        return (string) ($this->pengunjung?->nama ?? '');
    }

    public function snapshotEmail(): string
    {
        if (is_string($this->email_snapshot) && $this->email_snapshot !== '') {
            return $this->email_snapshot;
        }

        return (string) ($this->pengunjung?->email ?? '');
    }

    public function snapshotNoHp(): string
    {
        if (is_string($this->no_hp_snapshot) && $this->no_hp_snapshot !== '') {
            return $this->no_hp_snapshot;
        }

        return (string) ($this->pengunjung?->no_hp ?? '');
    }

    public function snapshotInstansi(): ?string
    {
        if ($this->nama_pengunjung_snapshot !== null) {
            return $this->instansi_snapshot;
        }

        return $this->pengunjung?->instansi;
    }

    public function pengunjung()
    {
        return $this->belongsTo(Pengunjung::class, 'id_pengunjung', 'id_pengunjung');
    }

    public function jadwal()
    {
        return $this->belongsTo(Jadwal::class, 'id_jadwal', 'id_jadwal')->withTrashed();
    }

    public function pembayaran()
    {
        return $this->hasOne(Pembayaran::class, 'id_pemesanan', 'id_pemesanan')->withTrashed();
    }

    public function tiket()
    {
        return $this->hasMany(Tiket::class, 'id_pemesanan', 'id_pemesanan')->withTrashed();
    }

    public function logNotifikasi()
    {
        return $this->hasMany(LogNotifikasi::class, 'id_pemesanan', 'id_pemesanan');
    }
}
