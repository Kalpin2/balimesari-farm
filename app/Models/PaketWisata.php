<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class PaketWisata extends Model
{
    use SoftDeletes;
    public const SLUG_MAP = [
        'Wisata Anggur' => 'kebun-anggur',
        'Wisata Sayur' => 'kebun-sayur',
        'Wisata Lele' => 'kolam-lele',
        'Wisata Kambing' => 'kandang-kambing',
    ];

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

    public function scopeAktif(Builder $query): Builder
    {
        return $query->where('status_aktif', true);
    }

    public function getSlugAttribute(): string
    {
        if (isset(self::SLUG_MAP[$this->nama_paket])) {
            return self::SLUG_MAP[$this->nama_paket];
        }

        return Str::slug((string) $this->nama_paket);
    }

    public static function findActiveBySlug(string $slug): ?self
    {
        $normalized = strtolower(trim($slug));
        if ($normalized === '') {
            return null;
        }

        return static::aktif()
            ->orderBy('id_paket')
            ->get()
            ->first(fn (self $paket) => $paket->slug === $normalized);
    }

    public function publicMeta(): array
    {
        $catalog = [
            'kebun-anggur' => [
                'breadcrumb' => 'KEBUN ANGGUR',
                'foto' => 'Foto: Kebun Anggur',
                'gambar' => '/images/paket/kebun-anggur.jpg',
                'alt' => 'Lorong para-para kebun anggur hijau yang rimbun di Bali Mesari Farm',
                'gambarCap' => 'FASE MATANG · TANDAN ANGGUR IMPOR',
                'durasi' => '60 menit',
                'kuota' => '15 orang/sesi',
                'meta' => '60 menit · kuota 15 orang per sesi · Kelurahan Kesiman, Denpasar Timur',
                'deskripsiDetail' => [
                    'Kebun anggur impor seluas empat belas are dengan sekitar tiga puluh varietas. Pemandu menjelaskan fase tumbuh dan cara panen.',
                    'Tiket berlaku untuk satu sesi 60 menit. Datang 10 menit sebelum sesi dimulai untuk verifikasi.',
                ],
                'aktivitas' => [
                    ['nomor' => '01', 'teks' => 'Tur lorong kebun & pengenalan varietas impor'],
                    ['nomor' => '02', 'teks' => 'Penjelasan fase tumbuh: benih, berbunga, mekar, matang'],
                    ['nomor' => '03', 'teks' => 'Mencicipi anggur hasil panen musim ini'],
                    ['nomor' => '04', 'teks' => 'Sesi foto di lorong anggur'],
                ],
                'aktivitasCatatan' => null,
                'batasMaks' => 15,
            ],
            'kebun-sayur' => [
                'breadcrumb' => 'KEBUN SAYUR',
                'foto' => 'Foto: Kebun Sayur',
                'gambar' => '/images/paket/kebun-sayur.jpg',
                'alt' => 'Bedeng tanaman sayuran hijau segar di area kebun sayur Bali Mesari Farm',
                'gambarCap' => 'BEDENG ORGANIK · PANEN SAYUR HARIAN',
                'durasi' => '60 menit',
                'kuota' => '15 orang/sesi',
                'meta' => '60 menit · kuota 15 orang per sesi · Kelurahan Kesiman, Denpasar Timur',
                'deskripsiDetail' => [
                    'Berjalan di bedeng kebun sayur Bali Mesari Farm bersama pemandu, mengenal siklus tanam hingga pemeliharaan harian.',
                    'Peserta diajak melihat langsung tanaman sayur yang siap panen sesuai musim tanam.',
                ],
                'aktivitas' => [
                    ['nomor' => '01', 'teks' => 'Pengenalan bedeng sayuran dan media tanam'],
                    ['nomor' => '02', 'teks' => 'Penjelasan perawatan harian dan penyiraman'],
                    ['nomor' => '03', 'teks' => 'Praktik memanen sayur bersama pemandu'],
                    ['nomor' => '04', 'teks' => 'Sesi foto di area kebun sayur'],
                ],
                'aktivitasCatatan' => null,
                'batasMaks' => 15,
            ],
            'kolam-lele' => [
                'breadcrumb' => 'KOLAM LELE',
                'foto' => 'Foto: Kolam Lele',
                'gambar' => '/images/paket/kolam-lele.jpg',
                'alt' => 'Kolam budi daya ikan lele dengan pengamatan air dan pakan di Bali Mesari Farm',
                'gambarCap' => 'KOLAM BUDI DAYA · EDUKASI PAKAN & AIR',
                'durasi' => '45 menit',
                'kuota' => '15 orang/sesi',
                'meta' => '45 menit · kuota 15 orang per sesi · Kelurahan Kesiman, Denpasar Timur',
                'deskripsiDetail' => [
                    'Mengamati sistem kolam budi daya ikan lele di Bali Mesari Farm mulai dari pembibitan hingga pengelolaan kualitas air.',
                    'Cocok untuk kunjungan keluarga maupun rombongan pelajar dengan pendampingan langsung petugas kebun.',
                ],
                'aktivitas' => [
                    ['nomor' => '01', 'teks' => 'Tur area kolam budi daya lele'],
                    ['nomor' => '02', 'teks' => 'Pengenalan tata cara pemberian pakan terjadwal'],
                    ['nomor' => '03', 'teks' => 'Penjelasan penjagaan kualitas air kolam'],
                    ['nomor' => '04', 'teks' => 'Tanya jawab budi daya bersama petugas'],
                ],
                'aktivitasCatatan' => null,
                'batasMaks' => 15,
            ],
            'kandang-kambing' => [
                'breadcrumb' => 'KANDANG KAMBING',
                'foto' => 'Foto: Kandang Kambing',
                'gambar' => '/images/paket/kandang-kambing.jpg',
                'alt' => 'Kandang kayu dan kambing ternak di area peternakan Bali Mesari Farm',
                'gambarCap' => 'PETERNAKAN TERPADU · PAKAN HIJAUAN',
                'durasi' => '45 menit',
                'kuota' => '15 orang/sesi',
                'meta' => '45 menit · kuota 15 orang per sesi · Kelurahan Kesiman, Denpasar Timur',
                'deskripsiDetail' => [
                    'Berkunjung ke area kandang kayu peternakan kambing Bali Mesari Farm untuk mengenal perawatan ternak secara langsung.',
                    'Peserta berkesempatan memberi pakan hijauan dengan pendampingan aman dari petugas.',
                ],
                'aktivitas' => [
                    ['nomor' => '01', 'teks' => 'Pengenalan area kandang dan kebersihan ternak'],
                    ['nomor' => '02', 'teks' => 'Edukasi jenis pakan hijauan dan nutrisi'],
                    ['nomor' => '03', 'teks' => 'Interaksi memberi pakan didampingi petugas'],
                    ['nomor' => '04', 'teks' => 'Sesi foto bersama di area peternakan'],
                ],
                'aktivitasCatatan' => null,
                'batasMaks' => 15,
            ],
        ];

        $fallbackDeskripsi = $this->deskripsi ?: 'Kunjungan edukasi terpandu di kawasan agrowisata Bali Mesari Farm.';

        return $catalog[$this->slug] ?? [
            'breadcrumb' => strtoupper((string) $this->nama_paket),
            'foto' => 'Foto: '.$this->nama_paket,
            'gambar' => '/images/paket/kebun-anggur.jpg',
            'alt' => $this->nama_paket.' di Bali Mesari Farm',
            'gambarCap' => strtoupper((string) $this->nama_paket).' · BALI MESARI FARM',
            'durasi' => '60 menit',
            'kuota' => '15 orang/sesi',
            'meta' => '60 menit · kuota 15 orang per sesi · Kelurahan Kesiman, Denpasar Timur',
            'deskripsiDetail' => [$fallbackDeskripsi],
            'aktivitas' => [
                ['nomor' => '01', 'teks' => 'Tur area kunjungan bersama pemandu Bali Mesari Farm'],
                ['nomor' => '02', 'teks' => 'Sesi edukasi lapangan dan tanya jawab'],
            ],
            'aktivitasCatatan' => null,
            'batasMaks' => 15,
        ];
    }
}
