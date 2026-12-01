<?php

namespace Tests\Feature;

use App\Models\Jadwal;
use App\Models\LogNotifikasi;
use App\Models\PaketWisata;
use App\Models\Pemesanan;
use App\Models\Pengunjung;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SeoAeoGeoTest extends TestCase
{
    use RefreshDatabase;

    private function extractJsonLd(string $html): array
    {
        $matched = preg_match(
            '/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s',
            $html,
            $matches
        );

        $this->assertSame(1, $matched, 'Expected exactly one JSON-LD script block in HTML.');

        $decoded = json_decode($matches[1], true);
        $this->assertIsArray($decoded, 'JSON-LD payload must be valid JSON.');

        return $decoded;
    }

    public function test_sitemap_xml_lists_public_routes_and_active_packages_only(): void
    {
        PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur kebun anggur impor.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        PaketWisata::create([
            'nama_paket' => 'Wisata Sayur',
            'deskripsi' => 'Sedang tidak aktif.',
            'harga' => 25000,
            'status_aktif' => false,
        ]);

        $response = $this->get('/sitemap.xml');

        $response->assertOk();
        $this->assertStringContainsString('application/xml', (string) $response->headers->get('Content-Type'));

        $xml = simplexml_load_string($response->getContent());
        $this->assertNotFalse($xml, 'sitemap.xml must be valid XML.');

        $locs = [];
        foreach ($xml->url as $urlNode) {
            $locs[] = (string) $urlNode->loc;
        }

        $joined = implode("\n", $locs);
        $this->assertStringContainsString('/paket/kebun-anggur', $joined);
        $this->assertStringNotContainsString('/paket/kebun-sayur', $joined);
        $this->assertStringContainsString('/reservasi', $joined);
        $this->assertStringContainsString('/cek', $joined);
        $this->assertStringContainsString('/kebijakan-privasi', $joined);
        $this->assertStringContainsString('/syarat-ketentuan', $joined);
        $this->assertStringNotContainsString('/admin', $joined);
        $this->assertStringNotContainsString('/pembayaran', $joined);
        $this->assertStringNotContainsString('/tiket', $joined);
        $this->assertStringNotContainsString('/ulasan', $joined);
    }

    public function test_robots_txt_allows_search_and_ai_crawlers_and_disallows_private_routes(): void
    {
        $response = $this->get('/robots.txt');

        $response->assertOk();
        $this->assertStringContainsString('text/plain', (string) $response->headers->get('Content-Type'));

        $body = $response->getContent();
        foreach (['Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Claude-SearchBot', 'Google-Extended'] as $bot) {
            $this->assertStringContainsString("User-agent: {$bot}", $body);
        }

        $this->assertStringContainsString('Disallow: /admin', $body);
        $this->assertStringContainsString('Disallow: /pembayaran/', $body);
        $this->assertStringContainsString('Disallow: /tiket/', $body);
        $this->assertStringContainsString('Disallow: /ulasan', $body);
        $this->assertStringContainsString('Sitemap: ', $body);
        $this->assertStringContainsString('/sitemap.xml', $body);
    }

    public function test_llms_txt_returns_live_markdown_with_real_prices_and_no_placeholders(): void
    {
        config([
            'bmf.whatsapp' => '[ISI]',
            'bmf.email' => 'halo@balimesarifarm.id',
            'bmf.jam_buka' => 'Setiap hari 08:00-16:00 WITA',
        ]);

        PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur lorong anggur impor.',
            'harga' => 45000,
            'status_aktif' => true,
        ]);

        PaketWisata::create([
            'nama_paket' => 'Wisata Lele',
            'deskripsi' => 'Nonaktif.',
            'harga' => 20000,
            'status_aktif' => false,
        ]);

        $response = $this->get('/llms.txt');

        $response->assertOk();
        $this->assertStringContainsString('text/markdown', (string) $response->headers->get('Content-Type'));

        $body = $response->getContent();
        $this->assertStringContainsString('# Bali Mesari Farm', $body);
        $this->assertStringContainsString('Wisata Anggur', $body);
        $this->assertStringContainsString('Rp45.000/orang', $body);
        $this->assertStringContainsString('/paket/kebun-anggur', $body);
        $this->assertStringNotContainsString('Wisata Lele', $body);
        $this->assertStringNotContainsString('[ISI]', $body);
        $this->assertStringNotContainsString('[CONTOH]', $body);
        $this->assertStringContainsString('halo@balimesarifarm.id', $body);
        $this->assertStringContainsString('Setiap hari 08:00-16:00 WITA', $body);
        $this->assertStringNotContainsString('WhatsApp Resmi', $body);
    }

    public function test_home_html_has_single_meta_tags_lcp_preload_and_valid_json_ld_without_fake_rating(): void
    {
        config([
            'bmf.whatsapp' => '',
            'bmf.email' => '[ISI]',
            'bmf.jam_buka' => null,
            'bmf.kode_pos' => null,
        ]);

        PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur kebun anggur.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $response = $this->get('/');
        $response->assertOk();

        $html = $response->getContent();
        $this->assertSame(1, preg_match_all('/<title\b/i', $html));
        $this->assertSame(1, preg_match_all('/<meta[^>]+name="description"/i', $html));
        $this->assertSame(1, preg_match_all('/<link[^>]+rel="canonical"/i', $html));
        $this->assertSame(1, preg_match_all('/<meta[^>]+name="robots"/i', $html));
        $this->assertStringContainsString('content="index, follow"', $html);
        $this->assertStringContainsString('rel="preload" as="image" href="/images/hero/pintu-masuk.webp"', $html);

        $jsonLd = $this->extractJsonLd($html);
        $this->assertSame('https://schema.org', $jsonLd['@context'] ?? null);
        $graph = collect($jsonLd['@graph'] ?? []);

        $org = $graph->first(fn (array $node): bool => is_array($node['@type'] ?? null) && in_array('TouristAttraction', $node['@type'], true));
        $this->assertNotNull($org);
        $this->assertSame('Bali Mesari Farm', $org['name']);
        $this->assertSame('Rp35.000', $org['priceRange'] ?? null);
        $this->assertArrayNotHasKey('aggregateRating', $org);
        $this->assertArrayNotHasKey('telephone', $org);
        $this->assertArrayNotHasKey('email', $org);
        $this->assertArrayNotHasKey('openingHours', $org);

        $faq = $graph->firstWhere('@type', 'FAQPage');
        $this->assertNotNull($faq);
        $this->assertCount(6, $faq['mainEntity'] ?? []);

        $itemList = $graph->firstWhere('@type', 'ItemList');
        $this->assertNotNull($itemList);
        $this->assertSame(1, $itemList['numberOfItems'] ?? 0);
    }

    public function test_home_json_ld_emits_aggregate_rating_only_when_verified_reviews_exist(): void
    {
        $paket = PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur kebun anggur.',
            'harga' => 35000,
            'status_aktif' => true,
        ]);

        $jadwal = Jadwal::create([
            'id_paket' => $paket->id_paket,
            'tanggal' => now()->addDay()->toDateString(),
            'jam_mulai' => '08:00:00',
            'jam_selesai' => '10:00:00',
            'kuota' => 15,
            'sisa_kuota' => 13,
        ]);

        $pengunjung = Pengunjung::create([
            'nama' => 'Putu Sari',
            'email' => 'putu@example.com',
            'no_hp' => '08123456789',
        ]);

        $pemesanan = Pemesanan::create([
            'id_pengunjung' => $pengunjung->id_pengunjung,
            'id_jadwal' => $jadwal->id_jadwal,
            'tanggal_pemesanan' => now(),
            'jumlah_pengunjung' => 2,
            'total_biaya' => 70000,
            'status' => 'lunas',
        ]);

        LogNotifikasi::create([
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'id_admin' => null,
            'jenis' => 'ulasan_pengunjung',
            'isi_pesan' => json_encode([
                'nama' => 'Putu Sari',
                'paket' => 'Wisata Anggur',
                'rating' => 5,
                'komentar' => 'Kebun bersih dan pemandu sangat ramah.',
            ], JSON_THROW_ON_ERROR),
            'waktu_kirim' => now(),
        ]);

        $html = $this->get('/')->assertOk()->getContent();
        $jsonLd = $this->extractJsonLd($html);
        $org = collect($jsonLd['@graph'] ?? [])->first(
            fn (array $node): bool => is_array($node['@type'] ?? null) && in_array('TouristAttraction', $node['@type'], true)
        );

        $this->assertNotNull($org);
        $this->assertSame(5, (int) ($org['aggregateRating']['ratingValue'] ?? 0));
        $this->assertSame(1, $org['aggregateRating']['reviewCount'] ?? 0);
    }

    public function test_paket_detail_has_breadcrumb_and_offer_json_ld_and_clean_canonical(): void
    {
        PaketWisata::create([
            'nama_paket' => 'Wisata Anggur',
            'deskripsi' => 'Tur lorong anggur impor bersama pemandu.',
            'harga' => 40000,
            'status_aktif' => true,
        ]);

        $response = $this->get('/paket/kebun-anggur?utm_source=ig');
        $response->assertOk();

        $html = $response->getContent();
        preg_match('/<head\b[^>]*>(.*?)<\/head>/is', $html, $headMatch);
        $headHtml = $headMatch[1] ?? '';

        $this->assertSame(1, preg_match_all('/<link[^>]+rel="canonical"/i', $headHtml));
        $this->assertStringContainsString('rel="canonical" href="http://localhost/paket/kebun-anggur"', $headHtml);
        $this->assertStringNotContainsString('utm_source', $headHtml);

        $jsonLd = $this->extractJsonLd($html);
        $graph = collect($jsonLd['@graph'] ?? []);

        $breadcrumb = $graph->firstWhere('@type', 'BreadcrumbList');
        $this->assertNotNull($breadcrumb);
        $this->assertCount(3, $breadcrumb['itemListElement'] ?? []);

        $product = $graph->first(
            fn (array $node): bool => is_array($node['@type'] ?? null) && in_array('Product', $node['@type'], true)
        );
        $this->assertNotNull($product);
        $this->assertSame('IDR', $product['offers']['priceCurrency'] ?? null);
        $this->assertSame(40000, $product['offers']['price'] ?? null);
        $this->assertSame('https://schema.org/InStock', $product['offers']['availability'] ?? null);
    }

    public function test_reservasi_and_cek_strip_query_params_in_canonical(): void
    {
        $rsvHtml = $this->get('/reservasi?paket=kebun-anggur&jadwal=99')->assertOk()->getContent();
        $this->assertStringContainsString('rel="canonical" href="http://localhost/reservasi"', $rsvHtml);

        $cekHtml = $this->get('/cek?kode=BMF-001')->assertOk()->getContent();
        $this->assertStringContainsString('rel="canonical" href="http://localhost/cek"', $cekHtml);
    }

    public function test_private_and_admin_routes_emit_noindex_nofollow(): void
    {
        foreach (['/admin/login', '/pembayaran', '/tiket', '/ulasan'] as $route) {
            $html = $this->get($route)->assertOk()->getContent();
            $this->assertStringContainsString('content="noindex, nofollow"', $html, "Route {$route} must be noindex, nofollow.");
            $this->assertStringNotContainsString('application/ld+json', $html, "Route {$route} should not emit JSON-LD.");
        }
    }

    public function test_unknown_route_returns_custom_inertia_404_page_with_noindex(): void
    {
        $response = $this->get('/halaman-tidak-ditemukan-xyz');

        $response->assertNotFound();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Errors/NotFound')
            ->where('status', 404)
            ->where('seo.robots', 'noindex, nofollow')
        );

        $this->assertStringContainsString('content="noindex, nofollow"', $response->getContent());
    }
}
