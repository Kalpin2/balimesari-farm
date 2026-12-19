<p align="center">
  <img src="public/images/logo/bmf.png" width="88" alt="Bali Mesari Farm">
</p>

<h1 align="center">Bali Mesari Farm</h1>

<p align="center">
  Sistem reservasi, pembayaran online, penerbitan e-tiket QR, dan panel operasional agrowisata Bali Mesari Farm berbasis Laravel 12, Inertia React, MySQL 8.4, dan Midtrans.
</p>

---

## Ringkasan Proyek

Aplikasi web ini melayani dua sisi operasional Bali Mesari Farm dalam satu basis kode:

- **Sisi Pengunjung:** melihat profil kebun, katalog paket wisata, jadwal sesi per tanggal (`Asia/Makassar` / WITA), melakukan reservasi 5 langkah dengan penguncian kuota otomatis, membayar melalui Midtrans Snap, memeriksa status pesanan dan mengunduh/menampilkan e-tiket berkode QR, mengajukan pengembalian dana (*refund*), serta menulis ulasan setelah kunjungan.
- **Sisi Pengelola (`Admin` & `Superadmin`):** memantau ringkasan operasional dan kesehatan sistem, mengelola paket dan jadwal (satuan maupun massal / tutup tanggal), memantau transaksi dan sinkronisasi Midtrans, memproses *full refund*, melakukan check-in QR maupun manual khusus hari-H kunjungan, mengekspor laporan, serta mengelola **Tempat Sampah** (pemulihan atau hapus permanen) khusus `Superadmin`.

---

## Fitur Utama

### Pengunjung
- Beranda dan halaman detail setiap paket wisata (`/`, `/paket/{slug}`) lengkap dengan metadata SEO/AEO/GEO (`sitemap.xml`, `robots.txt`, `llms.txt`, JSON-LD).
- Alur reservasi interaktif (`/reservasi`) dengan kalender bulanan, pengelompokan sesi per tanggal (WITA), validasi kuota & harga server-side, dan pencegahan *double submit*.
- Pembayaran online otomatis melalui Midtrans Snap (`/pembayaran/{kode}`) beserta sinkronisasi otomatis status transaksi pasca pembayaran dan dukungan jalur pembayaran manual terpisah bila digunakan.
- Cek status & e-tiket QR (`/cek`, `/tiket/{kode}`) menggunakan satu kode booking acak unik tanpa tanda strip (`BMF` + 8–9 digit angka acak dari generator kriptografis), terlindungi verifikasi email per reservasi.
- Pengajuan *refund* oleh pengunjung serta formulir ulasan (`/ulasan`) pasca tiket digunakan.
- Notifikasi email otomatis berbasis antrean (`database` queue) dengan gambar QR PNG *inline*.

### Pengelola (`Admin` vs `Superadmin`)
- **Dashboard Ringkasan (`/admin/dashboard`):** hierarki metrik operasional flat (`Pendapatan Bulan Ini` + tren 14 hari, kunjungan, tiket siap check-in, tindak lanjut refund, distribusi paket, kuota sesi terdekat, reservasi terbaru, dan strip status sistem operasional).
- **Reservasi & Pembayaran (`/admin/pembayaran`):** filter tab & pencarian server-side, KPI server-side, detail referensi Midtrans, aksi `Kirim Ulang E-Tiket` (dengan cooldown), `Cek Status Refund`, serta alur `Full Refund` / tolak refund (khusus `Superadmin`).
- **E-Tiket & Check-in (`/admin/tiket`):** pemindaian kamera QR langsung di browser (`html5-qrcode`), unggah gambar QR cadangan (validasi tipe & maks 5 MB), dan input manual kode booking dengan validasi tegas tanggal kunjungan hari-H (WITA).
- **Jadwal & Kuota (`/admin/jadwal`):** kalender bulanan penuh tanpa pemotongan pagination, tambah/ubah sesi satuan, generator jadwal massal anti-overlap, dan tutup tanggal (khusus `Superadmin`).
- **Paket Wisata (`/admin/paket`):** manajemen katalog & tarif (lihat saja untuk `Admin`, tambah/ubah/hapus untuk `Superadmin`).
- **Laporan & Analitik (`/admin/laporan`):** rekap mingguan, bulanan, dan tahunan, grafik batang interaktif, rekap per paket, dan ekspor CSV (khusus `Superadmin`).
- **Data Pengunjung (`/admin/pengunjung`):** daftar pengunjung dan jumlah reservasi.
- **Tempat Sampah (`/admin/tempat-sampah`):** *soft-delete* dan pemulihan data (`paket`, `jadwal`, `pemesanan`, `tiket`) atau hapus permanen khusus `Superadmin`, dengan proteksi penuh terhadap transaksi finansial aktif.

---

## Stack & Arsitektur

| Lapisan | Teknologi |
|---|---|
| Backend | PHP 8.2+, Laravel 12 |
| Frontend | React 19, Inertia.js (`@inertiajs/react`), Vite 7 |
| Styling | CSS kustom berbasis design token OKLCH (mode terang & gelap) |
| Database | MySQL 8.4 (produksi/lokal Docker), SQLite `:memory:` (PHPUnit) |
| Pembayaran | Midtrans Snap & Webhook (`midtrans/midtrans-php`, skema 3 Access Keys) |
| QR & Email | `chillerlan/php-qrcode` (PNG inline SMTP), `html5-qrcode`, `qrcode-generator` |
| Orkestrasi Lokal | Docker Compose (5 layanan utama: `app`, `db`, `vite`, `queue`, `scheduler` + profil opsional `phpmyadmin`) |

---

## Struktur Direktori Utama

```text
app/
  Console/Commands/     # reservasi:expire-unpaid, midtrans:reconcile
  Http/
    Controllers/        # Controller publik, pembayaran Midtrans, dan Admin/
    Middleware/         # EnsureSuperadmin, SecurityHeaders, HandleInertiaRequests
    Requests/           # Validasi input (publik & admin)
  Mail/                 # 4 mailable antrean (retry/backoff/failed hook)
  Models/               # 9 model Eloquent (termasuk PaymentAttempt & soft-deletes)
  Services/             # BookingStateMachine, MidtransService, MidtransClient, EmailNotificationService, SeoService
config/                 # Konfigurasi Laravel, queue (after_commit), midtrans, bmf
database/
  migrations/           # Skema inti, index performa, soft-delete, snapshot histori, payment_attempts
  seeders/              # DatabaseSeeder (baca .env) & DemoSeeder
docker/                 # Dockerfile & entrypoint PHP/produksi
public/images/          # Aset foto & logo (bmf.png)
resources/
  css/                  # app.css (token & publik) dan admin.css (grammar flat panel pengelola)
  js/
    Components/         # Komponen UI bersama & QrCheckinModal
    Layouts/            # AdminLayout & layout publik
    Pages/              # Halaman publik & 9 halaman Admin/Superadmin
    utils/              # Helper Midtrans Snap
  views/                # app.blade.php & template email HTML
routes/
  web.php               # Route publik, API internal, & panel admin
  api.php               # Webhook Midtrans (throttled & CSRF-exempt)
  console.php           # Heartbeat scheduler & jadwal otomatis
tests/Feature/          # Suite pengujian otomatis PHPUnit
```

---

## Menjalankan Secara Lokal (Docker)

### 1. Siapkan `.env`
Salin `.env.example` menjadi `.env`, lalu sesuaikan nilai lokalnya (jangan pernah commit `.env` ke Git):

```bash
cp .env.example .env
```

Variabel penting yang perlu diisi:
- **Akun pengelola awal (wajib untuk `DatabaseSeeder`):**
  - `SEED_SUPERADMIN_USERNAME`, `SEED_SUPERADMIN_PASSWORD`
  - `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD`
- **Midtrans (3 Access Keys sesuai spesifikasi Midtrans terbaru):**
  - `MIDTRANS_CLIENT_KEY`
  - `MIDTRANS_SERVER_KEY`
  - `MIDTRANS_SIGNATURE_SECRET_KEY` *(kunci utama verifikasi signature SHA-512 webhook; terpisah dari Server Key)*
  - `MIDTRANS_IS_PRODUCTION=false` *(mode Sandbox untuk pengembangan)*
- **Email SMTP:** `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS`.
- **Zona waktu:** `APP_TIMEZONE=Asia/Makassar`.

### 2. Jalankan Container Docker
```bash
docker compose up -d --build
```

Lima layanan utama yang berjalan:
- `bmf-app` (`http://localhost:8000`) — aplikasi Laravel
- `bmf-db` (`127.0.0.1:3307`) — MySQL 8.4
- `bmf-vite` (`127.0.0.1:5173`) — Vite dev server (terikat lokal)
- `bmf-queue` — worker `queue:work` (`--tries=3 --timeout=60`)
- `bmf-scheduler` — runner `schedule:work` (heartbeat tiap menit, `reservasi:expire-unpaid` tiap 5 menit, `midtrans:reconcile` tiap 15 menit)

Opsional untuk membuka phpMyAdmin (`http://127.0.0.1:8080`):
```bash
docker compose --profile db-ui up -d phpmyadmin
```

### 3. Migrasi, Seeder, & Key Aplikasi
```bash
docker compose exec app php artisan key:generate
docker compose exec app php artisan migrate
docker compose exec app php artisan db:seed
```

### 4. Build Aset Produksi
```bash
npm run build
```

### 5. Menjalankan Pengujian Otomatis
Gunakan `APP_URL=http://localhost` agar pengecekan URL kanonis pada suite SEO selaras dengan lingkungan uji SQLite `:memory:`:

```bash
docker compose exec -e APP_URL=http://localhost app php vendor/bin/phpunit
```

Perintah simulasi operasional aman (*dry-run*):
```bash
docker compose exec app php artisan reservasi:expire-unpaid --dry-run
docker compose exec app php artisan midtrans:reconcile --dry-run
```

---

## Status Verifikasi Saat Ini

- **PHPUnit:** `146 tests, 2.254 assertions` lulus (DB uji SQLite `:memory:`, seluruh panggilan Midtrans di-mock).
- **Audit dependensi PHP (`composer audit`):** `0` advisory keamanan.
- **Audit dependensi JS (`npm audit`):** `0` kerentanan.
- **Antarmuka:** seluruh 9 halaman panel `Admin`/`Superadmin` terverifikasi di browser desktop (`1440×900`) dan mobile (`390×844`) tanpa horizontal overflow maupun error console.

---

## Catatan Ruang Lingkup & Rencana Lanjutan

- **Integrasi pembayaran:** saat ini masih berjalan pada mode **Midtrans Sandbox** untuk pengujian. Sebelum dibuka ke publik, perlu migrasi ke kunci produksi, HTTPS dengan `SESSION_SECURE_COOKIE=true`, `APP_DEBUG=false`, `APP_DEMO_MODE=false`, dan server produksi **Nginx/Caddy + PHP-FPM** non-root.
- **Validasi pra-rilis:** uji beban konkuren paralel langsung pada MySQL 8.4 InnoDB, uji webhook & SMTP live di *staging*, serta uji pemindaian kamera QR langsung pada perangkat ponsel fisik tetap perlu dijalankan sebelum *go-live*.
- **Fitur yang belum tersedia (rencana pengembangan berikutnya):** kode promo/kupon diskon, modul moderasi ulasan di panel admin, dan dukungan multi-bahasa (Inggris) untuk wisatawan mancanegara.
