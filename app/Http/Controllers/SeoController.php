<?php

namespace App\Http\Controllers;

use App\Models\PaketWisata;
use App\Services\SeoService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class SeoController extends Controller
{
    public function __construct(private readonly SeoService $seo) {}

    public function sitemap(Request $request): Response
    {
        $today = now()->toDateString();

        $entries = [
            [
                'loc' => $this->seo->absoluteUrl($request, '/'),
                'lastmod' => $today,
                'changefreq' => 'daily',
                'priority' => '1.0',
            ],
        ];

        $paketList = PaketWisata::aktif()
            ->orderBy('id_paket')
            ->get();

        foreach ($paketList as $paket) {
            $lastmod = isset($paket->updated_at) && $paket->updated_at
                ? $paket->updated_at->toDateString()
                : $today;

            $entries[] = [
                'loc' => $this->seo->absoluteUrl($request, '/paket/'.$paket->slug),
                'lastmod' => $lastmod,
                'changefreq' => 'weekly',
                'priority' => '0.9',
            ];
        }

        $staticPages = [
            ['/reservasi', 'weekly', '0.8'],
            ['/cek', 'monthly', '0.6'],
            ['/kebijakan-privasi', 'yearly', '0.3'],
            ['/syarat-ketentuan', 'yearly', '0.3'],
        ];

        foreach ($staticPages as [$path, $changefreq, $priority]) {
            $entries[] = [
                'loc' => $this->seo->absoluteUrl($request, $path),
                'lastmod' => $today,
                'changefreq' => $changefreq,
                'priority' => $priority,
            ];
        }

        $lines = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ];

        foreach ($entries as $entry) {
            $loc = htmlspecialchars($entry['loc'], ENT_XML1 | ENT_QUOTES, 'UTF-8');
            $lastmod = htmlspecialchars($entry['lastmod'], ENT_XML1 | ENT_QUOTES, 'UTF-8');
            $changefreq = htmlspecialchars($entry['changefreq'], ENT_XML1 | ENT_QUOTES, 'UTF-8');
            $priority = htmlspecialchars($entry['priority'], ENT_XML1 | ENT_QUOTES, 'UTF-8');

            $lines[] = '  <url>';
            $lines[] = "    <loc>{$loc}</loc>";
            $lines[] = "    <lastmod>{$lastmod}</lastmod>";
            $lines[] = "    <changefreq>{$changefreq}</changefreq>";
            $lines[] = "    <priority>{$priority}</priority>";
            $lines[] = '  </url>';
        }

        $lines[] = '</urlset>';

        return response(implode("\n", $lines)."\n", 200, [
            'Content-Type' => 'application/xml; charset=utf-8',
            'Cache-Control' => 'public, max-age=300',
        ]);
    }

    public function robots(Request $request): Response
    {
        $sitemapUrl = $this->seo->absoluteUrl($request, '/sitemap.xml');

        $disallowBlock = [
            'Allow: /',
            'Disallow: /admin',
            'Disallow: /admin/',
            'Disallow: /pembayaran',
            'Disallow: /pembayaran/',
            'Disallow: /tiket',
            'Disallow: /tiket/',
            'Disallow: /ulasan',
            'Disallow: /ulasan/',
        ];

        $agents = [
            'Googlebot',
            'Bingbot',
            'OAI-SearchBot',
            'ChatGPT-User',
            'PerplexityBot',
            'Claude-SearchBot',
            'Google-Extended',
            '*',
        ];

        $blocks = [];
        foreach ($agents as $agent) {
            $blocks[] = implode("\n", ["User-agent: {$agent}", ...$disallowBlock]);
        }

        $body = implode("\n\n", $blocks)."\n\nSitemap: {$sitemapUrl}\n";

        return response($body, 200, [
            'Content-Type' => 'text/plain; charset=utf-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }

    public function llms(Request $request): Response
    {
        $homeUrl = $this->seo->absoluteUrl($request, '/');
        $reservasiUrl = $this->seo->absoluteUrl($request, '/reservasi');
        $cekUrl = $this->seo->absoluteUrl($request, '/cek');
        $privasiUrl = $this->seo->absoluteUrl($request, '/kebijakan-privasi');
        $syaratUrl = $this->seo->absoluteUrl($request, '/syarat-ketentuan');

        $paketList = PaketWisata::aktif()
            ->orderBy('id_paket')
            ->get();

        $lines = [
            '# Bali Mesari Farm',
            '',
            '> Destinasi agrowisata keluarga, pelajar, dan rombongan edukasi di Kelurahan Kesiman, Denpasar Timur, Bali — menawarkan wisata terpandu kebun anggur, kebun sayur, kolam budi daya lele, dan peternakan kambing dengan reservasi sesi real-time dan e-tiket kode QR.',
            '',
            '## Ringkasan Fakta',
            '- Lokasi: Kelurahan Kesiman, Denpasar Timur, Bali, Indonesia.',
            '- Jenis kunjungan: Perorangan, keluarga, rombongan sekolah, komunitas, dan instansi.',
            '- Sistem kunjungan: Berbasis jadwal sesi dengan sisa kuota real-time yang berkurang otomatis saat reservasi dikirim.',
            '- Pembayaran & tiket: Pembayaran online otomatis melalui Midtrans (QRIS, virtual account, e-wallet) dengan e-tiket kode QR yang terbit otomatis setelah lunas.',
            '',
            '## Paket Wisata Aktif',
        ];

        if ($paketList->isEmpty()) {
            $lines[] = '- Daftar paket wisata sedang diperbarui oleh pengelola.';
        } else {
            foreach ($paketList as $paket) {
                $meta = $paket->publicMeta();
                $url = $this->seo->absoluteUrl($request, '/paket/'.$paket->slug);
                $harga = (float) $paket->harga > 0
                    ? $this->seo->formatIdr((float) $paket->harga).'/orang'
                    : 'Hubungi pengelola';
                $durasi = (string) ($meta['durasi'] ?? '60 menit');
                $kuota = (string) ($meta['kuota'] ?? '15 orang/sesi');
                $aktivitas = collect($meta['aktivitas'] ?? [])
                    ->pluck('teks')
                    ->filter()
                    ->implode('; ');

                $detail = sprintf(
                    '- [%s](%s): %s | Durasi: %s | Kuota: %s.',
                    $paket->nama_paket,
                    $url,
                    $harga,
                    $durasi,
                    $kuota
                );

                if ($aktivitas !== '') {
                    $detail .= ' Kegiatan: '.$aktivitas.'.';
                }

                $lines[] = $detail;
            }
        }

        $lines = array_merge($lines, [
            '',
            '## Halaman & Layanan Utama',
            "- [Beranda Bali Mesari Farm]({$homeUrl}): Gambaran umum kebun, daftar paket wisata aktif, jadwal sesi, galeri, jarak lokasi, dan FAQ.",
            "- [Reservasi Kunjungan]({$reservasiUrl}): Formulir pemesanan online 3 langkah (pilih paket, pilih jadwal sesi & jumlah pengunjung, isi data pemesan).",
            "- [Cek Status Reservasi & E-Tiket]({$cekUrl}): Pemeriksaan status pembayaran dan akses e-tiket kode QR menggunakan kode booking dan email pemesan.",
            "- [Kebijakan Privasi]({$privasiUrl}): Ketentuan pengelolaan dan keamanan data pribadi pengunjung.",
            "- [Syarat & Ketentuan]({$syaratUrl}): Aturan pemesanan, kuota sesi, verifikasi pembayaran, check-in, dan pembatalan.",
            '',
            '## Pertanyaan Umum',
        ]);

        foreach ($this->seo->faqItems() as $faq) {
            $lines[] = "- **{$faq['q']}** {$faq['a']}";
        }

        $contactLines = [
            '- Alamat: Kelurahan Kesiman, Denpasar Timur, Bali, Indonesia.',
        ];
        if ($kodePos = $this->seo->cleanConfig('kode_pos')) {
            $contactLines[] = "- Kode Pos: {$kodePos}";
        }
        if ($jamBuka = $this->seo->cleanConfig('jam_buka')) {
            $contactLines[] = "- Jam Operasional: {$jamBuka}";
        }
        if ($whatsapp = $this->seo->cleanConfig('whatsapp')) {
            $contactLines[] = "- WhatsApp Resmi: {$whatsapp}";
        }
        if ($email = $this->seo->cleanConfig('email')) {
            $contactLines[] = "- Email Resmi: {$email}";
        }

        $lines = array_merge($lines, [
            '',
            '## Lokasi & Kontak Resmi',
            ...$contactLines,
            '',
        ]);

        return response(implode("\n", $lines), 200, [
            'Content-Type' => 'text/markdown; charset=utf-8',
            'Cache-Control' => 'public, max-age=300',
        ]);
    }
}
