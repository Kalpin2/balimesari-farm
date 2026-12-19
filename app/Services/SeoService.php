<?php

namespace App\Services;

use App\Models\LogNotifikasi;
use App\Models\PaketWisata;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

class SeoService
{
    public const SITE_NAME = 'Bali Mesari Farm';

    public const DEFAULT_OG_IMAGE = '/images/og-bmf.jpg';

    public const HERO_PRELOAD_WEBP = '/images/hero/pintu-masuk.webp';

    public function absoluteUrl(Request $request, string $path = '/'): string
    {
        $configured = trim((string) config('app.url', ''));
        $origin = rtrim($configured !== '' ? $configured : $request->getSchemeAndHttpHost(), '/');
        $cleanPath = '/'.ltrim($path, '/');

        return $cleanPath === '/' ? $origin.'/' : $origin.$cleanPath;
    }

    public function cleanConfig(string $key): ?string
    {
        $value = config("bmf.{$key}");
        if (! is_string($value)) {
            return null;
        }

        $trimmed = trim($value);
        if ($trimmed === '') {
            return null;
        }

        $upper = strtoupper($trimmed);
        foreach (['[ISI]', '[CONTOH]', 'TODO', 'TBD', 'PLACEHOLDER'] as $marker) {
            if (str_contains($upper, $marker)) {
                return null;
            }
        }

        return $trimmed;
    }

    public function formatIdr(float $price): string
    {
        return 'Rp'.number_format((int) round($price), 0, ',', '.');
    }

    /**
     * @return array<int, array{q: string, a: string}>
     */
    public function faqItems(): array
    {
        $batasKuota = $this->cleanConfig('batas_kuota')
            ?? 'Batas kuota per sesi tertera langsung pada daftar jadwal.';
        $kebijakanBatal = $this->cleanConfig('kebijakan_batal')
            ?? 'Untuk pengajuan pembatalan atau jadwal ulang, hubungi pengelola Bali Mesari Farm.';
        $tanpaReservasi = $this->cleanConfig('ketentuan_tanpa_reservasi')
            ?? 'Disarankan melakukan reservasi terlebih dahulu melalui web agar ketersediaan kuota sesi terjamin.';

        return [
            [
                'q' => 'Bagaimana cara reservasi kunjungan?',
                'a' => 'Pilih paket wisata, pilih jadwal kunjungan, isi data pengunjung, lakukan pembayaran, lalu terima e-tiket. Lima langkah itu berurutan.',
            ],
            [
                'q' => 'Bagaimana cara membayar?',
                'a' => 'Setelah data reservasi dikirim, selesaikan pembayaran secara online melalui Midtrans (QRIS, virtual account, atau e-wallet). Setelah pembayaran diterima, e-tiket kode QR langsung terbit otomatis.',
            ],
            [
                'q' => 'Apa itu e-tiket dan kapan saya terima?',
                'a' => 'E-tiket berisi nomor tiket dan kode QR. Tiket terbit setelah pembayaran diverifikasi, dan ditunjukkan saat kunjungan. Status tiket: aktif, sudah digunakan, atau batal.',
            ],
            [
                'q' => 'Bagaimana kuota kunjungan dihitung?',
                'a' => 'Setiap jadwal kunjungan memiliki kuota sesi. Sisa kuota berkurang otomatis sesuai jumlah pengunjung yang didaftarkan. '.$batasKuota,
            ],
            [
                'q' => 'Bisakah reservasi dibatalkan?',
                'a' => 'Status reservasi dapat dibatalkan oleh pengelola (kuota sesi otomatis dikembalikan). '.$kebijakanBatal,
            ],
            [
                'q' => 'Apakah bisa datang tanpa reservasi?',
                'a' => $tanpaReservasi,
            ],
        ];
    }

    public const REVIEW_STATS_CACHE_KEY = 'seo:verified_review_stats:v1';

    public static function clearReviewStatsCache(): void
    {
        Cache::forget(self::REVIEW_STATS_CACHE_KEY);
    }

    /**
     * @return array{ratingValue: float, reviewCount: int, bestRating: int, worstRating: int}|null
     */
    public function verifiedReviewStats(?string $paketNama = null): ?array
    {
        // P6: Cache aggregated review stats across all packages and invalidate on new review.
        $grouped = Cache::remember(self::REVIEW_STATS_CACHE_KEY, now()->addMinutes(15), function (): array {
            $all = [];
            $byPaket = [];

            LogNotifikasi::query()
                ->where('jenis', 'ulasan_pengunjung')
                ->pluck('isi_pesan')
                ->each(function (?string $raw) use (&$all, &$byPaket): void {
                    if (! is_string($raw) || $raw === '') {
                        return;
                    }
                    $decoded = json_decode($raw, true);
                    if (! is_array($decoded) || empty($decoded['komentar'])) {
                        return;
                    }
                    $rating = (int) ($decoded['rating'] ?? 0);
                    if ($rating < 1 || $rating > 5) {
                        return;
                    }
                    $all[] = $rating;
                    $paket = is_string($decoded['paket'] ?? null) ? $decoded['paket'] : null;
                    if ($paket !== null) {
                        $byPaket[$paket][] = $rating;
                    }
                });

            $summarize = static function (array $values): ?array {
                $count = count($values);
                if ($count === 0) {
                    return null;
                }

                return [
                    'ratingValue' => round(array_sum($values) / $count, 1),
                    'reviewCount' => $count,
                    'bestRating' => 5,
                    'worstRating' => 1,
                ];
            };

            $paketStats = [];
            foreach ($byPaket as $nama => $values) {
                $paketStats[$nama] = $summarize($values);
            }

            return [
                '__all__' => $summarize($all),
                'paket' => $paketStats,
            ];
        });

        if ($paketNama === null) {
            return $grouped['__all__'] ?? null;
        }

        return $grouped['paket'][$paketNama] ?? null;
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $paketList
     * @return array<string, mixed>
     */
    public function forHome(Request $request, Collection $paketList): array
    {
        $homeUrl = $this->absoluteUrl($request, '/');
        $ogImage = $this->absoluteUrl($request, self::DEFAULT_OG_IMAGE);
        $logoUrl = $this->absoluteUrl($request, '/images/logo/bmf.png');
        $title = 'Bali Mesari Farm — Agrowisata & Reservasi Kunjungan Denpasar Timur';
        $description = 'Reservasi online kunjungan agrowisata Bali Mesari Farm di Kesiman, Denpasar Timur. Pilih paket wisata kebun anggur, sayur, kolam lele, dan kandang kambing dengan kuota sesi real-time.';

        $address = [
            '@type' => 'PostalAddress',
            'streetAddress' => 'Kelurahan Kesiman',
            'addressLocality' => 'Denpasar Timur',
            'addressRegion' => 'Bali',
            'addressCountry' => 'ID',
        ];
        if ($postalCode = $this->cleanConfig('kode_pos')) {
            $address['postalCode'] = $postalCode;
        }

        $organization = [
            '@type' => ['TouristAttraction', 'LocalBusiness'],
            '@id' => $homeUrl.'#organization',
            'name' => self::SITE_NAME,
            'url' => $homeUrl,
            'description' => $description,
            'image' => $ogImage,
            'logo' => $logoUrl,
            'address' => $address,
            'publicAccess' => true,
            'isAccessibleForFree' => false,
            'touristType' => ['Keluarga', 'Pelajar', 'Rombongan Sekolah', 'Instansi'],
        ];

        if ($whatsapp = $this->cleanConfig('whatsapp')) {
            $organization['telephone'] = $whatsapp;
        }
        if ($email = $this->cleanConfig('email')) {
            $organization['email'] = $email;
        }
        if ($hours = $this->cleanConfig('jam_buka')) {
            $organization['openingHours'] = $hours;
        }

        $prices = $paketList
            ->pluck('harga')
            ->map(fn ($value): float => (float) $value)
            ->filter(fn (float $price): bool => $price > 0)
            ->values();

        if ($prices->isNotEmpty()) {
            $min = (float) $prices->min();
            $max = (float) $prices->max();
            $organization['priceRange'] = $min === $max
                ? $this->formatIdr($min)
                : $this->formatIdr($min).' - '.$this->formatIdr($max);
        }

        if ($stats = $this->verifiedReviewStats()) {
            $organization['aggregateRating'] = [
                '@type' => 'AggregateRating',
                ...$stats,
            ];
        }

        $itemListElements = $paketList
            ->values()
            ->map(fn (array $paket, int $index): array => [
                '@type' => 'ListItem',
                'position' => $index + 1,
                'name' => (string) ($paket['nama_paket'] ?? ''),
                'url' => $this->absoluteUrl($request, '/paket/'.($paket['slug'] ?? '')),
            ])
            ->all();

        $graph = [
            [
                '@type' => 'WebSite',
                '@id' => $homeUrl.'#website',
                'url' => $homeUrl,
                'name' => self::SITE_NAME,
                'inLanguage' => 'id-ID',
                'publisher' => ['@id' => $homeUrl.'#organization'],
            ],
            $organization,
        ];

        if (! empty($itemListElements)) {
            $graph[] = [
                '@type' => 'ItemList',
                '@id' => $homeUrl.'#paket-list',
                'name' => 'Paket Wisata Bali Mesari Farm',
                'numberOfItems' => count($itemListElements),
                'itemListElement' => $itemListElements,
            ];
        }

        $graph[] = [
            '@type' => 'FAQPage',
            '@id' => $homeUrl.'#faq',
            'mainEntity' => array_map(
                fn (array $item): array => [
                    '@type' => 'Question',
                    'name' => $item['q'],
                    'acceptedAnswer' => [
                        '@type' => 'Answer',
                        'text' => $item['a'],
                    ],
                ],
                $this->faqItems()
            ),
        ];

        return $this->payload(
            title: $title,
            description: $description,
            canonical: $homeUrl,
            robots: 'index, follow',
            ogType: 'website',
            ogImage: $ogImage,
            preloadImage: self::HERO_PRELOAD_WEBP,
            preloadImageType: 'image/webp',
            jsonLd: [
                '@context' => 'https://schema.org',
                '@graph' => $graph,
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $meta
     * @return array<string, mixed>
     */
    public function forPaket(Request $request, PaketWisata $paket, array $meta): array
    {
        $homeUrl = $this->absoluteUrl($request, '/');
        $canonical = $this->absoluteUrl($request, '/paket/'.$paket->slug);
        $harga = (float) $paket->harga;
        $hargaLabel = $harga > 0 ? ' mulai '.$this->formatIdr($harga).'/orang' : '';
        $durasi = (string) ($meta['durasi'] ?? '60 menit');
        $baseDesc = trim((string) ($paket->deskripsi ?: ($meta['deskripsiDetail'][0] ?? 'Kunjungan edukasi terpandu di Bali Mesari Farm.')));

        $title = $paket->nama_paket.' — Paket Wisata Bali Mesari Farm';
        $description = sprintf(
            '%s Durasi %s%s di Bali Mesari Farm, Kesiman, Denpasar Timur. Cek kuota sesi dan reservasi online.',
            rtrim($baseDesc, '.').'.',
            $durasi,
            $hargaLabel
        );

        $gambarPath = (string) ($meta['gambar'] ?? self::DEFAULT_OG_IMAGE);
        $ogImage = $this->absoluteUrl($request, $gambarPath);
        $preloadImage = null;
        if (str_starts_with($gambarPath, '/images/') && str_ends_with($gambarPath, '.jpg')) {
            $webpCandidate = substr($gambarPath, 0, -4).'.webp';
            if (is_file(public_path(ltrim($webpCandidate, '/')))) {
                $preloadImage = $webpCandidate;
            }
        }

        $offer = [
            '@type' => 'Offer',
            'url' => $canonical,
            'priceCurrency' => 'IDR',
            'availability' => $paket->status_aktif
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
        ];
        if ($harga > 0) {
            $offer['price'] = (int) round($harga);
        }

        $productNode = [
            '@type' => ['Product', 'TouristTrip'],
            '@id' => $canonical.'#paket',
            'name' => $paket->nama_paket,
            'description' => $baseDesc,
            'url' => $canonical,
            'image' => $ogImage,
            'touristType' => ['Keluarga', 'Pelajar', 'Rombongan Edukasi'],
            'provider' => [
                '@type' => 'TouristAttraction',
                '@id' => $homeUrl.'#organization',
                'name' => self::SITE_NAME,
                'url' => $homeUrl,
            ],
            'offers' => $offer,
        ];

        if ($stats = $this->verifiedReviewStats($paket->nama_paket)) {
            $productNode['aggregateRating'] = [
                '@type' => 'AggregateRating',
                ...$stats,
            ];
        }

        $jsonLd = [
            '@context' => 'https://schema.org',
            '@graph' => [
                $this->breadcrumbNode($canonical, [
                    ['name' => 'Beranda', 'item' => $homeUrl],
                    ['name' => 'Paket Wisata', 'item' => $homeUrl.'#paket'],
                    ['name' => $paket->nama_paket, 'item' => $canonical],
                ]),
                $productNode,
            ],
        ];

        return $this->payload(
            title: $title,
            description: $description,
            canonical: $canonical,
            robots: 'index, follow',
            ogType: 'website',
            ogImage: $ogImage,
            preloadImage: $preloadImage,
            preloadImageType: $preloadImage ? 'image/webp' : null,
            jsonLd: $jsonLd,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function forReservasi(Request $request): array
    {
        $homeUrl = $this->absoluteUrl($request, '/');
        $canonical = $this->absoluteUrl($request, '/reservasi');
        $title = 'Reservasi Kunjungan — Bali Mesari Farm';
        $description = 'Formulir reservasi kunjungan agrowisata Bali Mesari Farm di Denpasar Timur. Pilih paket, jadwal sesi real-time, isi data pengunjung, dan terima e-tiket resmi.';

        return $this->payload(
            title: $title,
            description: $description,
            canonical: $canonical,
            robots: 'index, follow',
            ogType: 'website',
            ogImage: $this->absoluteUrl($request, self::DEFAULT_OG_IMAGE),
            jsonLd: [
                '@context' => 'https://schema.org',
                '@graph' => [
                    [
                        '@type' => 'WebPage',
                        '@id' => $canonical.'#webpage',
                        'url' => $canonical,
                        'name' => $title,
                        'description' => $description,
                        'inLanguage' => 'id-ID',
                        'isPartOf' => ['@id' => $homeUrl.'#website'],
                    ],
                    $this->breadcrumbNode($canonical, [
                        ['name' => 'Beranda', 'item' => $homeUrl],
                        ['name' => 'Reservasi', 'item' => $canonical],
                    ]),
                ],
            ],
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function forCek(Request $request): array
    {
        $homeUrl = $this->absoluteUrl($request, '/');
        $canonical = $this->absoluteUrl($request, '/cek');
        $title = 'Cek Status Reservasi & E-Tiket — Bali Mesari Farm';
        $description = 'Periksa status pembayaran dan akses e-tiket kode QR kunjungan Bali Mesari Farm dengan kode booking dan email pemesan.';

        return $this->payload(
            title: $title,
            description: $description,
            canonical: $canonical,
            robots: 'index, follow',
            ogType: 'website',
            ogImage: $this->absoluteUrl($request, self::DEFAULT_OG_IMAGE),
            jsonLd: [
                '@context' => 'https://schema.org',
                '@graph' => [
                    [
                        '@type' => 'WebPage',
                        '@id' => $canonical.'#webpage',
                        'url' => $canonical,
                        'name' => $title,
                        'description' => $description,
                        'inLanguage' => 'id-ID',
                        'isPartOf' => ['@id' => $homeUrl.'#website'],
                    ],
                    $this->breadcrumbNode($canonical, [
                        ['name' => 'Beranda', 'item' => $homeUrl],
                        ['name' => 'Cek Reservasi', 'item' => $canonical],
                    ]),
                ],
            ],
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function forLegal(Request $request, string $kind): array
    {
        $homeUrl = $this->absoluteUrl($request, '/');
        $isPrivasi = $kind === 'privasi';
        $path = $isPrivasi ? '/kebijakan-privasi' : '/syarat-ketentuan';
        $canonical = $this->absoluteUrl($request, $path);
        $label = $isPrivasi ? 'Kebijakan Privasi' : 'Syarat & Ketentuan';
        $title = $label.' — Bali Mesari Farm';
        $description = $isPrivasi
            ? 'Kebijakan privasi pengelolaan data pengunjung, bukti pembayaran, dan ulasan terverifikasi pada sistem reservasi Bali Mesari Farm.'
            : 'Syarat dan ketentuan pemesanan, kuota sesi, pembayaran online otomatis, e-tiket, dan pembatalan kunjungan Bali Mesari Farm.';

        return $this->payload(
            title: $title,
            description: $description,
            canonical: $canonical,
            robots: 'index, follow',
            ogType: 'website',
            ogImage: $this->absoluteUrl($request, self::DEFAULT_OG_IMAGE),
            jsonLd: [
                '@context' => 'https://schema.org',
                '@graph' => [
                    [
                        '@type' => 'WebPage',
                        '@id' => $canonical.'#webpage',
                        'url' => $canonical,
                        'name' => $title,
                        'description' => $description,
                        'inLanguage' => 'id-ID',
                        'isPartOf' => ['@id' => $homeUrl.'#website'],
                    ],
                    $this->breadcrumbNode($canonical, [
                        ['name' => 'Beranda', 'item' => $homeUrl],
                        ['name' => $label, 'item' => $canonical],
                    ]),
                ],
            ],
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function forNoIndex(Request $request, string $title, string $description, ?string $canonicalPath = null): array
    {
        $canonical = $this->absoluteUrl($request, $canonicalPath ?? '/'.ltrim($request->path(), '/'));

        return $this->payload(
            title: $title,
            description: $description,
            canonical: $canonical,
            robots: 'noindex, nofollow',
            ogType: 'website',
            ogImage: $this->absoluteUrl($request, self::DEFAULT_OG_IMAGE),
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function forDefault(Request $request): array
    {
        if ($request->is('admin', 'admin/*')) {
            return $this->forNoIndex(
                $request,
                'Panel Admin — Bali Mesari Farm',
                'Halaman administrasi internal operasional Bali Mesari Farm.'
            );
        }

        if ($request->is('pembayaran', 'pembayaran/*')) {
            return $this->forNoIndex(
                $request,
                'Pembayaran Reservasi — Bali Mesari Farm',
                'Halaman pembayaran online reservasi kunjungan Bali Mesari Farm.'
            );
        }

        if ($request->is('tiket', 'tiket/*')) {
            return $this->forNoIndex(
                $request,
                'E-Tiket Kunjungan — Bali Mesari Farm',
                'Halaman e-tiket digital dan kode QR kunjungan Bali Mesari Farm.'
            );
        }

        if ($request->is('ulasan', 'ulasan/*')) {
            return $this->forNoIndex(
                $request,
                'Beri Ulasan Kunjungan — Bali Mesari Farm',
                'Formulir ulasan terverifikasi bagi pengunjung yang telah menyelesaikan kunjungan di Bali Mesari Farm.'
            );
        }

        return $this->payload(
            title: 'Bali Mesari Farm — Agrowisata & Reservasi Kunjungan',
            description: 'Reservasi kunjungan agrowisata Bali Mesari Farm di Kesiman, Denpasar Timur — kebun anggur, sayur, kolam lele, dan peternakan kambing.',
            canonical: $this->absoluteUrl($request, '/'.ltrim($request->path(), '/')),
            robots: 'index, follow',
            ogType: 'website',
            ogImage: $this->absoluteUrl($request, self::DEFAULT_OG_IMAGE),
        );
    }

    /**
     * @param  array<int, array{name: string, item: string}>  $items
     * @return array<string, mixed>
     */
    private function breadcrumbNode(string $canonical, array $items): array
    {
        return [
            '@type' => 'BreadcrumbList',
            '@id' => $canonical.'#breadcrumb',
            'itemListElement' => array_map(
                fn (array $entry, int $index): array => [
                    '@type' => 'ListItem',
                    'position' => $index + 1,
                    'name' => $entry['name'],
                    'item' => $entry['item'],
                ],
                $items,
                array_keys($items)
            ),
        ];
    }

    /**
     * @param  array<string, mixed>|null  $jsonLd
     * @return array<string, mixed>
     */
    private function payload(
        string $title,
        string $description,
        string $canonical,
        string $robots,
        string $ogType,
        string $ogImage,
        ?string $preloadImage = null,
        ?string $preloadImageType = null,
        ?array $jsonLd = null,
    ): array {
        $jsonLdJson = null;
        if ($jsonLd !== null) {
            $encoded = json_encode(
                $jsonLd,
                JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
            );
            $jsonLdJson = is_string($encoded) ? $encoded : null;
        }

        return [
            'siteName' => self::SITE_NAME,
            'title' => $title,
            'description' => $description,
            'canonical' => $canonical,
            'robots' => $robots,
            'ogType' => $ogType,
            'ogTitle' => $title,
            'ogDescription' => $description,
            'ogUrl' => $canonical,
            'ogImage' => $ogImage,
            'twitterCard' => 'summary_large_image',
            'preloadImage' => $preloadImage,
            'preloadImageType' => $preloadImageType,
            'jsonLdJson' => $jsonLdJson,
        ];
    }
}
