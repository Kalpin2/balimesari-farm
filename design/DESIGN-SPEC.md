1|# Bali Mesari Farm — Spec Desain (serah-terima)
2|
Sumber: `design/bali-mesari-farm.figcraft` (30 frame = 15 layar x 2 tema).
Tata letak: **grup ADMIN di kiri** (x 0–3000), **grup PUBLIK di kanan** (x 3400–6400).
Di dalam tiap grup, tiap layar tampil berdampingan: **dark x+0**, **light x+1560** (jarak 120).
5|
6|## 1. Palet
7|
8|| Token | Publik dark | Publik light | Admin dark | Admin light |
9||---|---|---|---|---|
10|| bg | `#0B0D0B` | `#F7FAF6` | `#0B0D0B` | `#F7FAF6` |
11|| ink (teks utama) | `#F2EFE6` | `#14521A` | `#F2EFE6` | `#14521A` |
12|| mute (teks kedua) | `#9AA396` | `#46564A` | `#A8B0A4` | `#46564A` |
13|| line (garis/border) | `#2A332C` | `#DBE6DA` | `#5F7263` | `#CFDECF` |
14|| aksen emas (publik) | `#D8B36A` | `#8A6A1E` | — | — |
15|| hijau aksi (admin) | — | — | `#7FAE6B` | `#1A7A24` |
16|| card | `#141A15` | `#FFFFFF` | `#141A15` | `#FFFFFF` |
17|| head tabel | — | — | `#1A211C` | `#EEF5EC` |
18|| garis baris | — | — | `#2A352C` | `#EDF2EB` |
19|| field input | — | — | `#2A352C` | `#FFFFFF` |
20|
21|Badge status: `menunggu` `#FDF6D8`/`#7A5C00` (dark: `#3A2F12`/`#E4C878`) ·
22|`lunas` `#E7F5E8`/`#14521A` (dark: `#16301A`/`#9DC48A`) ·
23|`batal` `#FBE9E7`/`#A02B1B` (dark: `#3A1B18`/`#E59E92`).
24|
25|## 2. Tipografi
26|
27|- Judul besar / nama paket: **Georgia** (serif), 24–64 px, line-height 99–130%.
28|- Semua teks lain: **Arial** (sans), 9–15 px.
29|- Label kecil / eyebrow: 9–11 px, uppercase, letter-spacing 10–18%.
30|- Body deskripsi: 11–15 px, line-height 150–175%.
31|
32|## 3. Grid & spasi
33|
34|- Margin halaman: publik `96 px`, admin `112 px`.
35|- Lebar konten: publik `1248 px`, admin `1216 px`.
36|- Jarak antar blok: 24 / 32 / 48 / 64 px. Radius kartu 14–20 px, tombol pill 22–27 px.
37|- Tinggi baris tabel: admin 62 px; header tabel 44 px.
38|
39|## 4. Komponen
40|
41|- **Nav publik**: hairline 88 px, wordmark kiri, 4 link + pill CTA; link aktif bergaris bawah.
42|- **Top bar admin**: wordmark + "Panel Pengelola", 4 stat card, strip 7 pill tab (badge `(3)` di Pembayaran).
43|- **Tabel**: card radius 14, header uppercase 9 px, hairline antar baris, kolom angka rata kanan.
44|- **Chip pilihan** (form reservasi): 176x46, border `ink` = terpilih, label 12 px + sub 9 px.
45|- **Field**: label uppercase 10 px di atas, box radius 10, tinggi 52 (textarea 72).
46|- **Kartu ringkasan/harga**: radius 18, harga serif, CTA pill penuh lebar.
47|- **E-tiket**: kartu 760x620, strip atas `ink`, kode serif 34 px, QR 21x21 modul (200 px) di atas latar putih.
48|
49|## 5. Indeks frame
50|
51|| No | Layar | Frame | Tinggi |
52||---|---|---|---|
53|| 00 | Landing publik | 2 | 4260 |
54|| 01 | Admin login | 2 | 900 |
55|| 02 | Admin dashboard — Reservasi | 2 | 1024 |
56|| 03 | Admin pembayaran | 2 | 1024 |
57|| 04 | Admin jadwal & kuota | 2 | 1024 |
58|| 05 | Admin paket wisata | 2 | 1000 |
59|| 06 | Admin pengunjung | 2 | 1000 |
60|| 07 | Admin laporan | 2 | 1000 |
61|| 08 | Admin notifikasi | 2 | 1000 |
62|| 09 | Publik paket wisata | 2 | 1180 |
63|| 10 | Publik detail paket | 2 | 1256 |
64|| 11 | Publik cara reservasi | 2 | 1316 |
65|| 12 | Publik form reservasi | 2 | 1180 |
66|| 13 | Publik cek status & bukti | 2 | 1000 |
67|| 14 | Publik e-tiket | 2 | 1000 |
68|
69|## 6. Aset
70|
71|- `design/grape_matang.png` — render 3D fase matang, dipakai hero landing, header detail paket.
72|- `design/logo-mark.png` — logo.
73|- `design/*.png` — ekspor 1x tiap frame, nama = nama frame.
74|
75|## 7. Catatan implementasi
76|
77|- Data contoh konsisten antar layar: 12 reservasi, 47 pengunjung, Rp 845.000 pendapatan,
78|  3 pembayaran menunggu, kode pemesanan `BMF-1024`, tiket `TKT-BMF-1024-01`.
79|- Harga per orang: Kebun Anggur 25.000 · Kebun Sayur 15.000 · Budi Daya Lele 15.000 ·
80|  Peternakan Kambing 20.000. Kuota 15 orang/sesi, 4 sesi (09:00 · 11:00 · 13:00 · 15:00).
81|- Admin pakai top bar + pill tab (bukan sidebar), sesuai aplikasi aslinya.
82|- QR e-tiket bersifat dekoratif (pola, bukan QR terenkode). Untuk produksi pakai library QR asli.