# Changelog — Bali Mesari Farm

Seluruh perubahan penting aplikasi web reservasi dan operasional **Bali Mesari Farm** dicatat secara kronologis dan dikelompokkan berdasarkan area kerja.

---

## [Belum Dirilis] — Persiapan Pra-Rilis, Audit Keandalan, Keamanan & Penyelarasan Panel Admin (Desember 2026)

### Pengalaman Pengguna & Antarmuka Admin
- Menyeragamkan bahasa visual seluruh 9 halaman panel **Admin & Superadmin** (`Login`, `Dashboard`, `Paket`, `Jadwal`, `Pembayaran`, `Tiket` + `QrCheckinModal`, `Laporan`, `TempatSampah`, `Pengunjung`) dengan grammar desain flat berbasis token OKLCH Bali Mesari Farm.
- Merancang ulang **Admin Dashboard (`Ringkasan`)** dengan header operasional ringkas, hierarki asimetris (hero `Pendapatan Bulan Ini` + sparkline SVG 14 hari WITA + 3 metrik operasional bertumpuk), bar distribusi paket flat, daftar kuota sesi terdekat, tabel reservasi terbaru, dan strip `Status Sistem Operasional`. Warna peringatan hanya menyala bila ada item yang membutuhkan tindakan.
- Memindahkan tombol `Pindahkan ke Tempat Sampah` di panel kanan `Admin/Pembayaran` ke area akses cepat tepat di bawah kode booking (saat `can_trash !== false`) agar langsung terlihat tanpa perlu scroll internal (`P3-02`).
- Menyelaraskan grafik SVG `Admin/Laporan` menjadi batang solid flat (tanpa `<linearGradient>`), ringkasan asimetris, dan format nominal `Rp` yang seragam tanpa `,00`.
- Mengganti istilah teknis mentah di antarmuka pengunjung dan admin (seperti `Order ID`, `webhook`, `scheduler`, `heartbeat`, `job`, `HTTP`, `database`, `[ISI]`) dengan Bahasa Indonesia yang ramah bagi pengunjung wisata dan staf pengelola non-IT.
- Menyelaraskan 4 copy lama yang masih merujuk transfer manual di `Faq.jsx`, `SyaratKetentuan.jsx`, `SeoService.php`, dan `SeoController.php` agar sesuai dengan pembayaran otomatis Midtrans (`P3-03`).
- Memperbaiki halaman **Reservasi & Pembayaran** agar kolom pencarian lebar penuh, rata kiri, dan sejajar tanpa celah vertikal kosong; menambahkan empty state ramah saat seluruh paket nonaktif (`P2-12`).
- Melewatkan preload script `snap.js` pada halaman pembayaran yang sudah final (`paid`/`closed`) untuk menghilangkan log console yang tidak perlu.
- Memperbaiki penyesuaian layar publik & katalog: pengelompokan jadwal per tanggal/sesi, lengkungan gelap `TENTANG KUNJUNGAN` yang lebih landai, sinkronisasi alur reservasi, dan pembaruan foto-foto autentik kebun.

### Keandalan & Integritas Data
- **Migrasi `2026_12_19_000001_add_kode_booking_and_soft_deletes.php`:** menyatukan kode reservasi dan e-tiket ke satu kode acak unik tanpa strip (`BMF` + 8–9 digit angka acak dari `random_int()`), serta menambahkan `softDeletes()` pada `paket_wisata`, `jadwal`, `pemesanan`, `pembayaran`, dan `tiket`.
- **Migrasi `2026_12_19_000002_cluster_2a_integrity_and_snapshots.php`:** memasang constraint unik `uq_tiket_id_pemesanan` dan `uq_paket_wisata_nama_paket`, menambah 9 kolom *snapshot* historis pada `pemesanan`, menambah `expired_at` & `refund_amount` pada `pembayaran`, serta melakukan *backfill* aman untuk baris `kode_booking IS NULL`.
- Memastikan paket yang di-soft-delete tidak pernah tampil maupun dapat dipesan (`P0-01`), serta menyaring sesi hari ini yang `jam_mulai`-nya sudah lewat waktu WITA (`Asia/Makassar`) secara konsisten di backend dan frontend (`P1-01`).
- Menangani stale quota & perubahan harga (`expected_total`) di tengah checkout tanpa menghapus isian form pengguna (`P1-02`), serta menangani `LockTimeoutException` dengan pesan ramah dan mereset `submissionToken` pesanan batal/expired (`P1-04`).
- Memperketat `Pemesanan::findByAnyCode()` agar fallback kode lama (`BMF-###` / `TKT-####`) hanya cocok pada baris `kode_booking IS NULL` (`P2-04`).
- Menormalisasi input `no_hp` (spasi, strip, titik, tanda kurung) dan menolak nomor palsu di `StoreReservasiRequest` (`P2-03`), serta memastikan `AdminJadwalController::bulkStore()` melaporkan sesi yang dilewati akibat bentrok aktif, overlap jam, atau berada di Tempat Sampah (`P2-05`, `P1-16`).
- Mengubah `AdminJadwalController::index()` agar mengembalikan seluruh jadwal dalam bulan terpilih (`?bulan=YYYY-MM`, tidak lagi terpotong `paginate(60)`) (`P1-14`), dan memindahkan perhitungan KPI, tab count, serta pencarian di `AdminPembayaranController` & `AdminTiketController` ke sisi server (`P1-15`).
- Membungkus `restoreJadwal()`, `restorePemesanan()`, `AdminPaketController::destroy()`, dan `forceDeletePemesanan()` dengan `DB::transaction` + `lockForUpdate()`, melarang auto-restore induk, serta menghapus berkas `bukti_bayar` lama/yatim hanya setelah DB commit (`P0-08`, `P1-13`, `P2-09`, `P2-10`).
- Menambahkan validasi tanggal kunjungan hari-H (`Asia/Makassar` / WITA) pada check-in QR dan manual (`P1-17`).
- Menambahkan handler ramah untuk `HTTP 419`, `AbortController` timeout 20 detik, serta deteksi offline di `midtransSnap.js` dan `QrCheckinModal.jsx` (`P2-02`).

### Pembayaran & State Machine
- **Migrasi `2026_12_19_000003_create_payment_attempts_table.php`:** menyimpan riwayat seluruh `midtrans_order_id` per pembayaran agar webhook untuk `order_id` lama atau pesanan di Tempat Sampah tetap tercatat sebagai anomali `webhook_anomali_pembayaran` (`Perlu Refund Manual`) alih-alih HTTP 404 (`P0-05`).
- Membuat **`BookingStateMachine`** sebagai satu sumber aturan transisi status terpusat untuk `Pemesanan`, `Pembayaran`, dan `Tiket`, aturan visibilitas QR seragam di `/cek` & `/tiket/{kode}`, serta guard hapus/force-delete transaksi finansial (`P1-05`, `P1-06`, `P0-08`).
- Memblokir pembatalan manual tiket lunas Midtrans melalui `PATCH /admin/tiket/{tiket}/status` (`P0-02`) dan memblokir pembatalan reservasi yang sedang/sudah masuk siklus refund (`P0-03`).
- Membatasi aksi Refund Admin hanya untuk **Full Refund** pada MVP, sambil tetap mencatat dan menampilkan `partially_refunded` secara aman bila datang dari webhook Midtrans tanpa membatalkan tiket/kuota (`P0-04`).
- Mempertahankan status `refund_processing` saat terjadi timeout/5xx jaringan pada panggilan refund Midtrans hingga terkonfirmasi melalui rekonsiliasi (`P0-07`).
- Menambahkan timeout HTTP eksplisit di `MidtransClient`, melepas `Cache::lock` sebelum panggilan jaringan, menangani kegagalan transient `getStatus()` secara aman, dan mewajibkan `getStatus()` live pada `reservasi:expire-unpaid` sebelum menghanguskan pesanan (`P1-09`, `P1-10`).
- Menambahkan sinkronisasi otomatis status pembayaran saat pengguna kembali dari popup/tab Midtrans dan mengunci pembayaran ulang bila sudah lunas.
- Menambahkan validasi ketat `gross_amount` numeric pada webhook (`P2-07`).

### Keamanan & Hak Akses
- **`SEC-01` (Kritis):** menutup rantai kebocoran PII/QR lintas reservasi dengan menghapus query `$riwayat` berbasis kecocokan email di `CekTiketController::cekLookup()` dan mengikat sesi akses per reservasi.
- **`SEC-02` & `SEC-03` & `SEC-18`:** memperbarui 39 paket PHP (`laravel/framework v12.77.0`, `symfony/* v7.4.27`, `guzzlehttp/guzzle 7.19.1`, dll.) dan paket dev JS (`vite 7.3.8`, `semver 6.3.2`) hingga **`composer audit` = 0** dan **`npm audit` = 0**.
- **`SEC-04`:** menambahkan middleware global `SecurityHeaders` (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, CSP ketat kompatibel Midtrans Snap & Vite lokal, HSTS di HTTPS/produksi, penyembunyian `X-Powered-By` dan header devtools non-debug) serta `expose_php=Off` di `Dockerfile`.
- **`SEC-05`:** menambahkan `throttle:120,1,midtrans-webhook` dan validasi tipe skalar seluruh field payload webhook sebelum casting string (tolak payload array dengan HTTP `422`).
- **`SEC-06`:** menghapus eksposur plaintext password admin di props `/admin/login` pada seluruh environment, termasuk saat `APP_DEMO_MODE=true`.
- **`SEC-07`:** menambahkan cooldown 30 detik & batas 10 `payment_attempts` untuk `force_new=true` pada `POST /api/payments/snap-token`.
- **`SEC-08` & `SEC-09`:** menggunakan `hash_equals()` untuk pencocokan email, menyeragamkan error `POST /pembayaran/{kode}`, mengabaikan parameter `?email=` di `GET /ulasan`, serta mengalihkan panggilan API di UI ke `kode_booking`.
- **`SEC-10`:** menambahkan guard `DB::transaction` + `lockForUpdate()` + `canDeleteOrForceDelete()` pada `AdminTrashController::forceDeleteTiket()`.
- **`SEC-11` (lokal):** mengikat port dev `vite` (`5173`), `db` (`3307`), dan `phpmyadmin` (`8080`) di `docker-compose.yml` ke `127.0.0.1`.
- **`SEC-13`, `SEC-15`, `SEC-16`, `SEC-17`:** memperketat validasi bulan `01..12`, melakukan escape wildcard `LIKE` portabel (`ESCAPE '!'`) dan pesan generik 502/503 Midtrans, memperkuat sanitasi CSV Formula Injection (`/u` + `|` + `nosniff`), dan menyamarkan email pada log kegagalan antrean email.
- Memisahkan hak akses `Admin` vs `Superadmin` secara ketat di backend (`EnsureSuperadmin` → HTTP `403`) dan menyembunyikan tombol/menu khusus `Superadmin` di antarmuka `Admin` biasa.

### Infrastruktur & Pengujian
- Menambahkan service `queue` (`bmf-queue`) dan `scheduler` (`bmf-scheduler`) di `docker-compose.yml` (`restart: unless-stopped`), mengaktifkan `after_commit => true` pada queue `database`, menambahkan heartbeat scheduler tiap menit, dan menambahkan opsi `--dry-run` pada `reservasi:expire-unpaid` (`P1-11`, `P2-08`).
- Memperkuat 4 Mailable antrean dengan `$tries = 3`, `$backoff = [10, 60, 180]`, `$timeout = 30`, guard soft-delete, dan hook `failed()` (`P1-12`).
- Menambahkan Artisan command `midtrans:reconcile` (`--dry-run`), *structured logging* dengan `correlation_id`, audit trail aksi admin (paket, jadwal, Tempat Sampah), tombol rekonsiliasi `Cek Status Refund` (Superadmin), dan `Kirim Ulang E-Tiket` ber-cooldown (`P1-18`, `P2-13`).
- Menyesuaikan `DatabaseSeeder.php` agar wajib membaca `SEED_SUPERADMIN_*` dan `SEED_ADMIN_*` dari `.env` tanpa kredensial default.
- Membersihkan file yatim (`public/favicon.ico` 0 byte dan 13 file uji yatim di `storage/app/private/bukti-bayar/`) serta menambahkan file audit/scratch lokal ke `.gitignore`.
- Memperluas suite pengujian PHPUnit dari baseline 99 tes menjadi **146 tests / 2.254 assertions** (`Cluster2AReliabilityTest`, `Cluster2BMidtransStateMachineTest`, `Cluster2CQueueObservabilityTest`, `Cluster2DTrashAdminUxTest`, `SecurityPatchTest`, `ClientDemoFixesTest`).

---

## Riwayat Rilis Sebelumnya (Ringkasan `git log`)

- **Hardening & Performa (`21cdf81`):** pengerasan awal pembayaran, autentikasi, index performa (`2026_12_18_000003`), dan pemecahan bundle frontend (`admin.css` terpisah dari `app.css`).
- **Penyempurnaan UI/UX (`2c3b816`, `76a6740`, `76dfd5a`, `c925cca`):** perbaikan kontras WCAG AA, penyempurnaan checkout, pengelompokan jadwal publik, dan penggantian 25 slot foto dengan foto autentik kebun.
- **Notifikasi Email & QR Check-in (`b63b460`, `b49d1f3`, `514f344`):** penambahan `TiketDigunakanMail`, modal pemindai kamera QR + input manual, serta email otomatis dengan gambar QR PNG *inline*.
- **Integrasi Midtrans & Refund (`07c9ad8`, `0724384`):** integrasi Midtrans Snap & Webhook, alur pengajuan refund pengunjung, pemilih jadwal kalender bulanan, generator jadwal massal admin, dan grafik laporan interaktif.
- **Fondasi Laravel 12 + Inertia (`eb128f1`–`1aaa72e`):** migrasi dari prototipe TypeScript/Vite awal ke Laravel 12 + Inertia React + MySQL 8.4 dengan 8 tabel inti, sistem design token OKLCH, dan seluruh halaman publik & admin.
