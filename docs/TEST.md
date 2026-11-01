# TEST — Hasil uji prototipe Bali Mesari Farm

Diuji 26 Oktober 2026 pada dev server `http://127.0.0.1:5210` (Vite 7.3.7) dan
build produksi `dist/` di `http://127.0.0.1:5211`. Semua hasil di bawah berasal
dari pembacaan DOM dan `localStorage` sungguhan, bukan perkiraan.

Build: `tsc -b` bersih (0 error), `vite build` sukses
(`index.html` 0.77 kB · CSS 29.56 kB · JS 277.64 kB, gzip 83.65 kB).

---

## 1. Alur utama pengunjung

| # | Langkah | Hasil | Status |
|---|---|---|---|
| 1 | Buka `#/reservasi` | Judul "Isi data kunjungan, kuota dicek otomatis." | OK |
| 2 | Dropdown tanggal + sesi | 10 opsi tanggal, 4 opsi sesi per tanggal, label `09:00–10:00 · sisa 15` | OK |
| 3 | Isi nama/HP/email/instansi, submit | kode `BMF-001` dibuat | OK |
| 4 | Periksa `localStorage.bmf_db_v2` | `pemesanan 1, pengunjung 1, pembayaran 1, log 1` | OK |
| 5 | Buka `#/status/BMF-001` | heading `BMF-001`, tombol "Kirim bukti pembayaran" ada | OK |
| 6 | Kirim bukti bayar | pesan "Bukti pembayaran dikirim. Menunggu verifikasi admin." | OK |
| 7 | Cek baris pembayaran | `metode Transfer Bank BCA, jumlah_bayar 50000, status menunggu`, `bukti-BMF-001.jpg` | OK |
| 8 | Admin login + Verifikasi | `pemesanan → lunas`, `pembayaran → verified` | OK |
| 9 | E-tiket terbit otomatis | `TKT-BMF-001-01`, `kode_qr BMF\|BMF-001\|1`, status `aktif` | OK |
| 10 | Halaman status setelah verifikasi | menampilkan `lunas`, nomor tiket, kode QR, tombol cetak | OK |
| 11 | Kirim ulasan 5 bintang | tersimpan di `ulasan` (`rating 5`, teks masuk) | OK |
| 12 | Kembali ke form reservasi | sesi 09:00 jadi `sisa 13` (2 orang terpakai) | OK |

## 2. Validasi form

Semua kasus diuji dengan input sungguhan lalu membaca kotak galat.

| Input | Galat yang muncul | Status |
|---|---|---|
| nama `Al` | "Nama lengkap minimal 3 karakter." | OK |
| HP `123` | "Nomor HP tidak valid (9–16 digit angka)." | OK |
| email `salah` | "Format email tidak valid." | OK |
| jumlah `99` (kuota 13) | "Sisa kuota sesi ini hanya 13 orang." | OK |
| jumlah `0` | "Jumlah pengunjung minimal 1 orang." | OK |

Jumlah `pemesanan` tetap 1 setelah lima percobaan gagal → tidak ada data sampah.

> Temuan & perbaikan: validasi JS semula tidak pernah tampil karena browser
> memblokir submit lebih dulu lewat validasi HTML5 (input `type=number`,
> `max`). Ditambahkan `noValidate` pada `<form>` — setelah itu kelima pesan di
> atas muncul benar.

## 3. Admin

| Aksi | Hasil | Status |
|---|---|---|
| Login salah (`admin` / `salah`) | "Username atau kata sandi salah.", form tetap | OK |
| Login benar (`admin` / `mesari2026`) | dashboard "Manajemen kunjungan" | OK |
| Kartu ringkas | total reservasi 1, pengunjung 2, verifikasi 1 | OK |
| Tab Pembayaran | `PEMBAYARAN (1)`, BMF-001 · Arlan Pratama, tombol Verifikasi/Tolak | OK |
| Verifikasi | pemesanan lunas + tiket terbit + 4 log | OK |
| Check-in tiket | `tiket.status → digunakan` | OK |
| Batalkan reservasi | `pemesanan.status → batal` | OK |
| Kuota setelah batal | sesi 09:00 kembali `sisa 15` | OK |
| Tab Laporan | rekap per paket benar (Kebun Anggur 1 transaksi, 2 orang, Rp50.000) | OK |
| Unduh CSV | tombol ada dan memicu unduhan | OK |
| Tab Notifikasi | 4 baris log (reservasi, pembayaran, verifikasi, tiket) | OK |
| Reset data demo | `pemesanan 0, pengunjung 0, jadwal 224` | OK |

## 4. Layout responsif

Diukur lewat `getBoundingClientRect` dan `getComputedStyle` pada lebar asli.

| Lebar | Nav | Hamburger | Link desktop | CTA pill | Font h1 | Scroll-x |
|---|---|---|---|---|---|---|
| 390 | 64 px | tampil | sembunyi | sembunyi | 30 px | tidak ada |
| 767 | 64 px | tampil | sembunyi | sembunyi | 36 px | tidak ada |
| 768 | 80 px | tampil | sembunyi | sembunyi | 48 px | tidak ada |
| 900 | 80 px | tampil | sembunyi | sembunyi | 48 px | tidak ada |
| 1023 | 80 px | tampil | sembunyi | sembunyi | 48 px | tidak ada |
| 1024 | 80 px | sembunyi | tampil | tampil | 60 px | tidak ada |

Logo rata kiri: `left = 24 px` (<1024) / `32 px` (≥1024). Jarak logo → link 40 px
(1024–1099) dan 56 px (≥1100). Tidak ada tabrakan antar elemen navbar di semua
lebar uji (dtabul via perbandingan rect).

Mobile 390×844:
- Hero setinggi 844 px (`h-screen`), video terpasang.
- Overlay menu: `opacity 1`, `pointer-events auto` saat dibuka, `body.overflow = hidden`;
  setelah ditutup `opacity 0`, `pointer-events none`, overflow dikembalikan.
- Item overlay: Beranda · Paket Wisata · Cara Reservasi · Cek Reservasi · Admin · Reservasi.
- Klik "Paket Wisata" → `#/paket`, menu tertutup, 4 kartu paket tampil.

Desktop 1280×800: navbar 80 px, link kiri + pill kanan tampil, h1 60 px, video termuat.

## 5. Aset & build

| Item | Hasil |
|---|---|
| Video CloudFront | `HEAD` → `200`, `video/mp4`, 12.067.334 byte |
| Font Helvetica Neue Light | termuat dari `db.onlinewebfonts.com` |
| Font display (Playfair/Oswald/Montserrat/Roboto Slab/Raleway) | termuat dari Google Fonts |
| Build produksi | `#/`, 4 kartu paket, navbar OK di `http://127.0.0.1:5211` |
| `tsc -b` | 0 error |

Catatan: di browser headless yang dipakai untuk uji, pemutaran video tertahan
(`readyState 0`, timeline animasi dibekukan) karena kebijakan autoplay/GPU
headless. Aset sendiri dapat diunduh (HTTP 200). Di browser biasa video berjalan
autoplay + muted + loop. Jika saat presentasi video tidak tampil, periksa koneksi
internet — video diambil langsung dari CloudFront, bukan dari folder proyek.

## 6. Perubahan 27 Oktober 2026 (revisi tampilan)

| Perubahan | Verifikasi |
|---|---|
| Logo navbar pindah dari tengah ke kiri | `left = 24/32 px`, tidak menimpa link; link desktop baru muncul di ≥1024 px |
| Pemilih jadwal 40 tombol → 2 dropdown | `#tanggal` 10 opsi, `#sesi` 4 opsi + placeholder; ganti tanggal mengosongkan sesi |
| Kartu putih solid + shadow | `rgb(255,255,255)`, `boxShadow` aktif pada kartu paket/langkah/admin |
| Panel ringkasan berwarna | header `rgb(45,58,46)` (brand-dark), total `Rp75.000` untuk 3 orang |
| Form reservasi di dalam satu kartu | tinggi form desktop 488 px (sebelumnya >900 px) |
| Link "Beranda" dihapus dari navbar | desktop: Paket Wisata · Cara Reservasi · Cek Reservasi · Admin · Reservasi |
| Logo = tombol beranda | dari `#/paket`, klik logo → `#/` dan hero video tampil |
| Overlay mobile tanpa Beranda | Paket Wisata · Cara Reservasi · Cek Reservasi · Admin · Reservasi (5 tombol) |

Alur tetap berjalan setelah perubahan: reservasi baru (3 orang, total Rp75.000)
→ bukti bayar → admin verifikasi → `pemesanan lunas` + 1 e-tiket. `tsc -b` 0 error.

## 6b. Ganti logo + palet (27 Oktober 2026)

| Perubahan | Verifikasi |
|---|---|
| Logo lama (segitiga lucide) → `public/logo-mark.png` | gambar termuat `368×321` natural, tampil `40×40` di navbar, tidak keluar dari tinggi navbar |
| Latar putih JPEG dihapus | hasil PNG: 63.672 px transparan penuh, 54.456 px opaque, 0 px semi-transparan (tanpa halo) |
| Palet disesuaikan ke logo | cream `rgb(247,250,246)`, tombol `rgb(20,82,26)`, garis aksen `rgb(253,211,11)` |
| Aksen kuning | garis kecil di label section, badge "menunggu", garis atas footer |
| Bayangan kartu | tint diubah dari `rgba(45,58,46,…)` ke `rgba(29,122,36,…)` agar senada hijau baru |
| Alur setelah ganti tema | reservasi `BMF-001` tetap dibuat, 3 dropdown utuh, `tsc -b` 0 error |

Kontras teks diverifikasi: `brand-dark` 8.86:1 dan `brand-green` 5.18:1 di atas
cream — keduanya lolos WCAG AA.

## 7. Yang belum diuji / di luar cakupan

- Pembayaran online nyata (payment gateway) — tidak ada, verifikasi manual.
- Unggah berkas bukti — hanya nama berkas yang dicatat.
- Notifikasi WhatsApp/email — diganti log internal.
- Uji di Safari/Firefox — baru Chromium.
- `prefers-reduced-motion` belum dihormati (animasi selalu jalan).
