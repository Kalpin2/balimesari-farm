# Graph Report - balimesarifarm  (2026-12-12)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1109 nodes · 2483 edges · 78 communities (45 shown, 33 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 33 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1b48f001`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Illuminate\Database\Schema\Blueprint
- react
- composer.json
- Home.jsx
- env
- package.json
- Button
- Icon
- Inertia\Response
- Inertia\Testing\AssertableInertia
- Reservasi.jsx
- SeoService
- code.js
- Cek.jsx
- AdminPembayaranController.php
- Illuminate\Http\RedirectResponse
- TestCase
- Pengunjung
- _audit.cjs
- Tiket.jsx
- Pemesanan
- Admin/Pembayaran.jsx
- Show.jsx
- Laporan.jsx
- Dashboard.jsx
- Illuminate\Http\Request
- PaketWisata
- Admin/Jadwal.jsx
- SeoAeoGeoTest.php
- SecurityAuditTest
- PaketDetail.jsx
- Reservasi/Pembayaran.jsx
- ReservasiController.php
- services
- AdminJadwalController.php
- Jadwal
- Admin
- bootstrap/app.php
- environment
- HandleInertiaRequests.php
- phpmyadmin
- AppServiceProvider.php
- app
- vite
- ReservasiTest
- Illuminate\Foundation\Http\FormRequest
- SeoService.php
- environment
- options
- Illuminate\Database\Seeder
- healthcheck
- db
- PublicPagesTest
- StoreUlasanRequest
- services
- environment
- StoreJadwalRequest
- UpdateJadwalRequest
- StorePembayaranRequest
- StoreReservasiRequest
- manifest.json
- PembayaranTest
- UlasanController
- UpdatePaketRequest
- CekTiketTest
- ExampleTest
- entrypoint.sh
- prod-entrypoint.sh

## God Nodes (most connected - your core abstractions)
1. `Button()` - 53 edges
2. `react` - 42 edges
3. `Pemesanan` - 39 edges
4. `Icon()` - 39 edges
5. `PaketWisata` - 33 edges
6. `Jadwal` - 32 edges
7. `SeoService` - 31 edges
8. `env` - 29 edges
9. `Navigation()` - 27 edges
10. `@inertiajs/react` - 27 edges

## Surprising Connections (you probably didn't know these)
- `{closure#1}()` --references--> `Pemesanan`  [EXTRACTED]
  app/Http/Controllers/Admin/AdminDashboardController.php → app/Models/Pemesanan.php
- `{closure#7}()` --references--> `Pemesanan`  [EXTRACTED]
  app/Http/Controllers/ReservasiController.php → app/Models/Pemesanan.php
- `{closure#1}()` --references--> `PaketWisata`  [EXTRACTED]
  app/Http/Controllers/Admin/AdminJadwalController.php → app/Models/PaketWisata.php
- `{closure#1}()` --references--> `PaketWisata`  [EXTRACTED]
  app/Http/Controllers/ReservasiController.php → app/Models/PaketWisata.php
- `SeoController` --inherits--> `Controller`  [EXTRACTED]
  app/Http/Controllers/SeoController.php → app/Http/Controllers/Controller.php

## Import Cycles
- None detected.

## Communities (78 total, 33 thin omitted)

### Community 0 - "Illuminate\Database\Schema\Blueprint"
Cohesion: 0.06
Nodes (16): {closure#1}(), {closure#1}(), {closure#2}(), {closure#1}(), {closure#2}(), {closure#3}(), {closure#1}(), {closure#1}() (+8 more)

### Community 1 - "react"
Cohesion: 0.13
Nodes (38): react, JarakLokasi(), LOKASI, bindSharedListeners(), clamp01(), easeInOutQuad(), easeOutCubic(), easeOutQuad() (+30 more)

### Community 2 - "composer.json"
Cohesion: 0.04
Nodes (48): pestphp/pest-plugin, php-http/discovery, autoload, autoload-dev, psr-4, psr-4, config, allow-plugins (+40 more)

### Community 3 - "Home.jsx"
Cohesion: 0.12
Nodes (25): Alur(), LANGKAH_LIVE, LANGKAH_MOCK, CekStatus(), kirim(), periksaKode(), Faq(), ITEMS (+17 more)

### Community 4 - "env"
Cohesion: 0.05
Nodes (37): runtime, buildCommand, env, APP_CONFIG_CACHE, APP_DEBUG, APP_DEMO_MODE, APP_ENV, APP_EVENTS_CACHE (+29 more)

### Community 5 - "package.json"
Cohesion: 0.07
Nodes (30): dependencies, @inertiajs/react@^2.3.29, qrcode-generator@^2.0.4, react@^19.3.1, react-dom@^19.3.1, devDependencies, concurrently@^9.0.1, laravel-vite-plugin@^2.0.0 (+22 more)

### Community 6 - "Button"
Cohesion: 0.18
Nodes (23): @inertiajs/react, Button(), isInternal(), Card(), Footer(), year, Navigation(), SeoHead() (+15 more)

### Community 7 - "Icon"
Cohesion: 0.17
Nodes (18): FormField(), Icon(), PATHS, Logo(), LINKS, tutupMenu(), temaSekarang(), ThemeToggle() (+10 more)

### Community 8 - "Inertia\Response"
Cohesion: 0.12
Nodes (7): AdminDashboardController, {closure#1}(), AdminPembayaranController, AdminPengunjungController, AdminTiketController, Controller, PublicController

### Community 9 - "Inertia\Testing\AssertableInertia"
Cohesion: 0.14
Nodes (20): {closure#1}(), {closure#2}(), {closure#3}(), {closure#1}(), {closure#1}(), {closure#2}(), {closure#3}(), {closure#4}() (+12 more)

### Community 10 - "Reservasi.jsx"
Cohesion: 0.15
Nodes (22): BULAN, BULAN_PENDEK, formatJam(), formatRupiah(), HARI, INTRO_LANGKAH, jadwalPaket(), jamRapat() (+14 more)

### Community 12 - "code.js"
Cohesion: 0.34
Nodes (21): admin(), beranda(), C, card(), FONTS, frame(), inputBox(), loadFonts() (+13 more)

### Community 13 - "Cek.jsx"
Cohesion: 0.17
Nodes (21): BULAN, BULAN_PENDEK, cariPemesanan(), kirim(), formatJam(), formatTotalRp(), HARI, HARI_PENDEK (+13 more)

### Community 14 - "AdminPembayaranController.php"
Cohesion: 0.11
Nodes (5): {closure#1}(), Pembayaran, {closure#1}(), {closure#2}(), {closure#3}()

### Community 16 - "TestCase"
Cohesion: 0.17
Nodes (4): AdminVerifikasiTiketTest, ExampleTest, UlasanNotifikasiTest, TestCase

### Community 17 - "Pengunjung"
Cohesion: 0.13
Nodes (7): {closure#1}(), {closure#1}(), {closure#4}(), LogNotifikasi, Pengunjung, Tiket, DemoSeeder

### Community 18 - "_audit.cjs"
Cohesion: 0.12
Nodes (15): code, fs, makeNode(), makeText(), nodes, overlaps(), path, problems (+7 more)

### Community 19 - "Tiket.jsx"
Cohesion: 0.18
Nodes (16): TIKET, BULAN, detailTiket(), FILTER_STATUS, formatJam(), formatTotalBiaya(), hitungStatus(), IKON_STATUS (+8 more)

### Community 20 - "Pemesanan"
Cohesion: 0.14
Nodes (5): {closure#1}(), {closure#3}(), {closure#5}(), {closure#1}(), Pemesanan

### Community 21 - "Admin/Pembayaran.jsx"
Cohesion: 0.18
Nodes (14): PEMBAYARAN, BULAN, hitungStatus(), kodeBayarMock(), LABEL_STATUS, labelStatus(), Pembayaran(), pilihTab() (+6 more)

### Community 22 - "Show.jsx"
Cohesion: 0.20
Nodes (13): generateQrMatrix(), QrCode(), BULAN, cariTiket(), formatJam(), formatTotalBiaya(), HARI, IKON_STATUS (+5 more)

### Community 23 - "Laporan.jsx"
Cohesion: 0.20
Nodes (14): JADWAL, BULAN_PANJANG, BULAN_PENDEK, bulanLabel(), DAFTAR_PERIODE, formatPendapatan(), Laporan(), pemesananPeriode() (+6 more)

### Community 24 - "Dashboard.jsx"
Cohesion: 0.19
Nodes (15): PEMESANAN, PENGUNJUNG, BadgeStatus(), BULAN, Dashboard(), formatTotalRp(), idTampil(), jadwalHariIniMock (+7 more)

### Community 25 - "Illuminate\Http\Request"
Cohesion: 0.20
Nodes (3): CekTiketController, {closure#1}(), PembayaranController

### Community 26 - "PaketWisata"
Cohesion: 0.16
Nodes (4): {closure#1}(), {closure#1}(), {closure#1}(), PaketWisata

### Community 27 - "Admin/Jadwal.jsx"
Cohesion: 0.18
Nodes (11): BULAN, BULAN_PENDEK, hitungBulanAwal(), Jadwal(), bukaEdit(), labelBulan(), labelSesi(), namaPaketDari() (+3 more)

### Community 29 - "SecurityAuditTest"
Cohesion: 0.20
Nodes (3): AdminLaporanController, AdminOperasionalTest, SecurityAuditTest

### Community 30 - "PaketDetail.jsx"
Cohesion: 0.21
Nodes (13): PAKET, cariPaketBySlug(), CATATAN_KUOTA, formatHarga(), hitungTotal(), MAKS_JUMLAH, mapJadwalToSesi(), MIN_JUMLAH (+5 more)

### Community 31 - "Reservasi/Pembayaran.jsx"
Cohesion: 0.21
Nodes (11): BULAN, cariPesananBayar(), formatJam(), formatTotal(), HARI, kodeBooking(), METODE_BAYAR, Pembayaran() (+3 more)

### Community 32 - "ReservasiController.php"
Cohesion: 0.16
Nodes (4): {closure#1}(), {closure#6}(), {closure#7}(), ReservasiController

### Community 33 - "services"
Cohesion: 0.15
Nodes (12): generateValue, key, value, services, dockerfilePath, envVars, healthCheckPath, name (+4 more)

### Community 34 - "AdminJadwalController.php"
Cohesion: 0.21
Nodes (4): AdminJadwalController, {closure#1}(), {closure#3}(), {closure#4}()

### Community 35 - "Jadwal"
Cohesion: 0.32
Nodes (5): {closure#2}(), {closure#3}(), {closure#5}(), {closure#3}(), Jadwal

### Community 37 - "bootstrap/app.php"
Cohesion: 0.21
Nodes (3): {closure#1}(), {closure#4}(), {closure#5}()

### Community 38 - "environment"
Cohesion: 0.17
Nodes (12): environment, MYSQL_DATABASE, MYSQL_PASSWORD, MYSQL_ROOT_PASSWORD, MYSQL_USER, PMA_HOST, PMA_PASSWORD, PMA_PORT (+4 more)

### Community 40 - "phpmyadmin"
Cohesion: 0.18
Nodes (11): depends_on, condition, db, container_name, depends_on, image, mem_limit, ports (+3 more)

### Community 42 - "app"
Cohesion: 0.20
Nodes (10): build, container_name, mem_limit, ports, restart, volumes, working_dir, context (+2 more)

### Community 43 - "vite"
Cohesion: 0.20
Nodes (10): vite, command, container_name, image, init, mem_limit, ports, restart (+2 more)

### Community 47 - "environment"
Cohesion: 0.22
Nodes (9): environment, APP_URL, DB_CONNECTION, DB_DATABASE, DB_HOST, DB_PASSWORD, DB_PORT, DB_USERNAME (+1 more)

### Community 48 - "options"
Cohesion: 0.33
Nodes (9): logging, logging, driver, options, max-file, max-size, logging, logging (+1 more)

### Community 50 - "healthcheck"
Cohesion: 0.54
Nodes (8): healthcheck, healthcheck, interval, retries, start_period, test, timeout, healthcheck

### Community 51 - "db"
Cohesion: 0.25
Nodes (8): command, container_name, image, mem_limit, ports, restart, volumes, db

### Community 54 - "services"
Cohesion: 0.29
Nodes (6): services, volumes, bmf_mysql_data, bmf_node_modules, x-logging, driver

### Community 55 - "environment"
Cohesion: 0.29
Nodes (7): CHOKIDAR_USEPOLLING, NODE_OPTIONS, VITE_HMR_HOST, VITE_HMR_PORT, VITE_HOST, VITE_PORT, environment

### Community 60 - "manifest.json"
Cohesion: 0.33
Nodes (5): api, editorType, id, main, name

## Knowledge Gaps
- **33 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Jadwal` connect `Jadwal` to `ReservasiController.php`, `AdminJadwalController.php`, `Inertia\Response`, `Inertia\Testing\AssertableInertia`, `AdminPembayaranController.php`, `Illuminate\Http\RedirectResponse`, `TestCase`, `Pengunjung`, `Illuminate\Database\Seeder`, `PaketWisata`, `SeoAeoGeoTest.php`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `Illuminate\Database\Schema\Blueprint` be split into smaller, more focused modules?**
  _Cohesion score 0.061952861952861954 - nodes in this community are weakly interconnected._
- **Why does `PaketWisata` connect `PaketWisata` to `ReservasiController.php`, `AdminJadwalController.php`, `Jadwal`, `Inertia\Testing\AssertableInertia`, `SeoService`, `SeoService.php`, `Illuminate\Http\RedirectResponse`, `TestCase`, `Pengunjung`, `Illuminate\Database\Seeder`, `AdminPembayaranController.php`, `SeoAeoGeoTest.php`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.1269956458635704 - nodes in this community are weakly interconnected._
- **Why does `Pemesanan` connect `Pemesanan` to `ReservasiController.php`, `Inertia\Response`, `Inertia\Testing\AssertableInertia`, `AdminPembayaranController.php`, `Illuminate\Http\RedirectResponse`, `TestCase`, `Pengunjung`, `Illuminate\Http\Request`, `SeoAeoGeoTest.php`, `PembayaranTest`, `UlasanController`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `composer.json` be split into smaller, more focused modules?**
  _Cohesion score 0.04081632653061224 - nodes in this community are weakly interconnected._
- **Should `Home.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11948790896159317 - nodes in this community are weakly interconnected._