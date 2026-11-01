# DESIGN — Bali Mesari Farm (Web Reservasi Agrowisata)

Sistem desain prototipe preview PBL. Referensi visual: Palomar (cream/forest,
editorial, tipis) + DESIGN-starbucks.md (palet hijau, whitespace lega).
Isi/konten mengikuti proposal Bali Mesari Farm.

---

## 1. Prinsip

1. **Tenang, editorial, cream/forest** — bukan dashboard SaaS. Banyak whitespace,
   garis tipis 1px, tanpa gradien dekoratif.
2. **Foto/video sebagai latar, teks tetap terbaca** — overlay berupa *haze* cream
   dari kiri, bukan scrim gelap penuh.
3. **Satu aksen aksi** — tombol utama selalu pill `bg-brand-dark`.
4. **Kontras dijaga** — teks utama `#2d3a2e` di atas `#faf8f5` (rasio ≈ 11:1).

---

## 2. Token warna

Palet diturunkan dari logo resmi (enam daun hijau, bulan sabit kuning, anggur lilac).

| Token | Hex | Pakai |
|---|---|---|
| `brand-dark` | `#14521a` | teks utama, tombol primer, panel ringkasan, footer |
| `brand-green` | `#1a7a24` | hijau logo, hover tombol, ikon centang, badge positif |
| `brand-mid` | `#2e8c33` | aksen sekunder, garis dekoratif |
| `brand-gold` | `#fdd30b` | garis aksen kecil, badge menunggu (latar), garis atas footer |
| `brand-lilac` | `#eac1f9` | disediakan untuk sorotan lembut (belum dipakai) |
| `brand-light` | `#eef5ec` | hover baris tabel, latar badge netral |
| `brand-cream` | `#f7faf6` | latar halaman, navbar saat scroll, overlay mobile |

Kuning dan lilac hanya dekoratif — tidak memenuhi kontras untuk teks, jadi tidak
pernah dipakai sebagai warna teks di atas cream.

Kontras terukur (WCAG):

| Warna | vs cream `#f7faf6` | vs putih |
|---|---|---|
| `brand-dark` | 8.86:1 (AAA) | 9.33:1 |
| `brand-green` | 5.18:1 (AA) | 5.45:1 |
| `brand-mid` | 4.06:1 | 4.27:1 |
| `brand-gold` | 1.38:1 (dekoratif saja) | 1.45:1 |

Warna status (bukan token brand):

| Status | Latar | Teks |
|---|---|---|
| `menunggu` | `brand-gold/25` | `brand-dark` |
| `lunas` / `verified` / `aktif` | `brand-green/15` | `brand-green` |
| `batal` / `ditolak` / `digunakan` | `red-50` | `red-700` |
| netral | `brand-light` | `brand-dark/60` |

Definisi di `src/index.css` blok `@theme` (Tailwind v4).

## 2b. Logo

Berkas: `public/logo-mark.png` (emblem saja, latar transparan, 368×321 —
dipotong dari `logo-full.png`). Lampiran aslinya JPEG 500×500 berlatar putih;
latar dihapus lewat flood fill sehingga emblem bisa ditaruh di navbar cream
tanpa kotak putih.

| Tempat | Ukuran |
|---|---|
| Navbar | `h-9 w-9 md:h-10 md:w-10`, sejajar dengan wordmark teks "Bali Mesari Farm" |
| Footer (latar hijau tua) | `h-7 w-7` |

Wordmark di navbar tetap teks (bukan bagian gambar) supaya tajam di semua
resolusi. Versi lengkap (emblem + "BALI MESARI" + "FARM") ada di
`logo-full.png` bila nanti perlu untuk kop surat atau slide.

## 3. Tipografi

Font utama: **Helvetica Neue Light** (fallback Helvetica, Arial) — ringan, bukan
Inter/SF. Dimuat dari `db.onlinewebfonts.com` di `index.html`.

Wordmark paket memakai font display campuran, meniru deretan logo:

| Paket | Font | Kelas |
|---|---|---|
| Kebun Anggur | Playfair Display 700 | `font-playfair` |
| Kebun Sayur | Montserrat 700 | `font-montserrat` |
| Budi Daya Lele | Oswald 500 | `font-oswald` |
| Peternakan Kambing | Roboto Slab 600 | `font-roboto-slab` |

Skala:

| Peran | Kelas | Ukuran efektif |
|---|---|---|
| Judul hero | `text-3xl sm:text-4xl md:text-5xl lg:text-6xl` | 30 → 60 px |
| Judul halaman | `text-3xl md:text-4xl` | 30 → 36 px |
| Judul kartu | `text-2xl` | 24 px |
| Body | `text-sm` / `text-base` | 14 / 16 px |
| Label mikro | `text-xs tracking-[0.25em] uppercase` | 12 px, spasi lebar |

Aturan: label kecil selalu UPPERCASE + tracking lebar + `text-brand-dark/50`.
Judul pakai `tracking-tight` dan `leading-[1.05]` pada hero.

---

## 4. Spasi & layout

- Container: `max-w-7xl mx-auto px-6 lg:px-8`. Halaman sempit (login, cek kode):
  `max-w-3xl`.
- Navbar: tinggi `h-16` (<768px) → `h-20` (≥768px).
- Halaman dalam: `pt-28 md:pt-36 pb-24` agar tidak tertutup navbar fixed.
- Grid paket: `sm:grid-cols-2 lg:grid-cols-4`, `gap-6`.
- Grid detail paket: `lg:grid-cols-[1.4fr_1fr]` — konten kiri, panel harga kanan.
- Radius: kartu `rounded-2xl`, input `rounded-lg`, tombol & badge `rounded-full`.
- Garis: `border border-brand-dark/10` (kartu), `/15` (input, tombol sekunder),
  `/5` (pemisah baris tabel).

---

## 5. Komponen

### Navbar
Fixed `top-0 z-50`, transisi 300 ms. `scrollY > 20` → `bg-brand-cream/90
backdrop-blur-md shadow-sm`; sebelum itu transparan. Logo **rata kiri**
(`Triangle` lucide terisi + "Bali Mesari Farm") yang sekaligus tombol ke beranda,
sehingga tidak ada link "Beranda" terpisah. Setelah logo: link, lalu pill
"Reservasi" di kanan (`ml-auto`). Link mulai di `lg` (≥1024px) agar tidak
bertabrakan dengan logo; di bawah itu hamburger dua garis → overlay cream penuh,
`body` overflow dikunci.

### Hero
`h-screen min-h-[700px] overflow-hidden bg-brand-cream`. Video CloudFront
`object-cover object-bottom`, autoplay muted loop playsInline — tanpa kontrol,
tanpa poster. Haze cream `linear-gradient(100deg, rgba(250,248,245,.82) 0%,
rgba(250,248,245,.5) 30%, transparent 58%)` supaya teks kiri terbaca sementara
video kanan tetap bersih. Konten `pt-28 md:pt-36`, rata kiri.

### Kartu paket
`rounded-2xl border bg-white/70 p-6`, hover `bg-white`. Isi: nama (font display),
deskripsi, durasi + kuota, harga, tautan "Detail".

### Kartu (umum)
Token `cardCls`: `rounded-2xl border border-brand-dark/10 bg-white` +
`shadow-[0_1px_2px_rgba(45,58,46,.06),0_12px_32px_-20px_rgba(45,58,46,.45)]`,
padding `p-6`. Latar putih solid (bukan transparan) supaya kartu terpisah jelas
dari cream. Dipakai untuk panel ringkasan, e-tiket, ulasan, langkah, tabel admin.
Kartu paket memakai token sama + hover shadow lebih dalam.

### Panel ringkasan berwarna
Header `bg-brand-dark text-white` (nama paket + jadwal), badan putih berisi baris
harga/jumlah/sisa kuota, garis pemisah, lalu total biaya `text-2xl` dan tombol
primer selebar panel.

### Tombol
| Varian | Kelas inti |
|---|---|
| Primer | `px-5 py-3 bg-brand-dark text-white text-sm uppercase tracking-wide rounded-full hover:bg-brand-green` |
| Sekunder | `border border-brand-dark/20 text-brand-dark hover:bg-brand-light rounded-full` |
| Tautan | `text-xs uppercase tracking-wider hover:opacity-70` |
| Nonaktif | `disabled:opacity-40 disabled:pointer-events-none` |

### Input
`w-full mt-1.5 rounded-lg border border-brand-dark/15 bg-white/80 px-3 py-2.5
text-sm focus:border-brand-green`. Label: `text-xs uppercase tracking-wider
text-brand-dark/60` di atas input.

### Pemilih jadwal (dua dropdown)
Tanggal dan sesi tidak lagi dirender sebagai 40 tombol. Dua `<select>`:
1. **Tanggal kunjungan** — 10 tanggal, label `27 Okt 2026 — 4 sesi tersedia`.
2. **Sesi kunjungan** — 4 sesi per tanggal, label `09:00–10:00 · sisa 15`;
   sesi penuh `disabled` + teks "kuota penuh".

Mengganti tanggal mengosongkan pilihan sesi supaya tidak ada kombinasi salah.

### Badge status
`rounded-full px-2.5 py-1 text-xs whitespace-nowrap`, warna per §2.

### Tabel
Header `bg-brand-light/60 text-xs uppercase tracking-wider text-brand-dark/50`,
baris `border-t border-brand-dark/5`. Scroll horizontal dalam `overflow-x-auto`
pada layar kecil.

### Tab admin
Pil: aktif `bg-brand-dark text-white`, pasif `border border-brand-dark/15
text-brand-dark/70 hover:bg-white`.

### Footer
`bg-brand-dark text-white/80`, 3 kolom (identitas, halaman, kontak), garis
pemisah `border-white/10`, kredit prototipe di bawah.

---

## 6. Gerak

| Animasi | Definisi | Pakai |
|---|---|---|
| `fade-up` | opacity 0→1, translateY(20px→0), 0.8s `cubic-bezier(.16,1,.3,1)` | pill, headline, baris pendukung |
| `fade-down` | opacity 0→1, translateY(-12px→0), 0.7s sama | item navbar |
| `stagger-1..6` | delay 0/120/240/360/480/600 ms | urutan masuk |

Overlay mobile: 500 ms `cubic-bezier(.22,1,.36,1)`, isi tertunda `delay-100`,
`-translate-y-8 opacity-0` → `translate-y-0 opacity-100`.
Hamburger: 300 ms `cubic-bezier(.68,-.6,.32,1.6)` (ada overshoot).

Hormati `prefers-reduced-motion` bila diminta saat presentasi (belum aktif).

---

## 7. Breakpoint

| | < 768px | ≥ 768px | ≥ 1024px |
|---|---|---|---|
| Navbar | h-16, hamburger, logo kiri | h-20, logo kiri + link + CTA | `lg:px-8` |
| Hero | `pt-28 px-6`, judul `text-3xl` | `pt-36`, `text-5xl` | `text-6xl` |
| Grid paket | 1 kolom | 2 kolom | 4 kolom |
| Detail paket | tumpuk | tumpuk | 2 kolom |
| Form reservasi | tumpuk | tumpuk | 2 kolom |

Hero selalu `h-screen` + `min-h-[700px]`; konten selalu rata kiri.
Test minimum: 390×844 (mobile), 1280×800 (desktop).

---

## 8. Aksesibilitas

- Semua ikon-tombol punya `aria-label` (hamburger, bintang rating).
- Fokus terlihat: input berganti border ke `brand-green`.
- Teks kritis tidak di bawah `text-brand-dark/60` pada latar cream.
- Video dekoratif: tanpa kontrol, tanpa audio (`muted`), teks tidak bergantung
  pada video (haze menjamin kontras).
- Bahasa dokumen `lang="id"`.

---

## 9. Larangan

Jangan tambahkan: footer promo, section testimoni palsu, carousel, ikon sosial,
popup, gradient ungu/biru, shadow tebal, atau emoji di UI. Palet hanya 4 token
brand + warna status. Satu halaman satu tujuan.
