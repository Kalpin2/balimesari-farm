# Cara import plugin ke Figma

Plugin ini membuat 5 halaman desain di Figma: **Token & Komponen**, **Beranda**,
**Paket Wisata**, **Form Reservasi**, **Admin Dashboard**.

File yang dipakai cuma dua:

```
figma-plugin/
├─ manifest.json   ← daftar plugin
└─ code.js         ← isi script (logo sudah tertanam di dalamnya)
```

`_smoketest.cjs` dan `_audit.cjs` hanya untuk saya menguji script; **tidak perlu
di-import** dan tidak berpengaruh.

---

## Langkah import (sekali saja, ±2 menit)

### 1. Unduh dua file ke komputer

Kedua file ada di:
`D:\3. ARLAN\1. MATERI & TUGAS\2.TUGAS\SEMESTER 3\balimesarifarm\figma-plugin\`

Buat folder baru di tempat yang mudah, misalnya `C:\figma-bmf\`, lalu **salin
`manifest.json` dan `code.js`** ke folder itu. Keduanya harus satu folder —
jangan dipisah.

> Jangan pakai folder yang path-nya berisi karakter aneh atau di dalam
> OneDrive/Google Drive. Figma membaca langsung dari disk.

### 2. Buka Figma di browser atau aplikasi desktop

- Browser: buka https://figma.com dan login, lalu buka **file design baru**
  (bukan FigJam, bukan Slides).
- Aplikasi desktop juga boleh.

Pastikan kamu berada di sebuah **Design file** — plugin ini tidak jalan di FigJam.

### 3. Masuk ke menu plugin

Di toolbar atas Figma:

```
Menu Figma (ikon ⌘/☰ kiri atas)
  → Plugins
    → Development
      → Import plugin from manifest…
```

Di jendela yang muncul, klik **Choose manifest**, arahkan ke
`C:\figma-bmf\manifest.json`, lalu **Open**.

Figma menampilkan "Plugin imported successfully". Selesai — plugin sekarang
tersimpan di daftar Development.

### 4. Jalankan plugin

Masih di file yang sama:

```
Menu Figma → Plugins → Development → Bali Mesari Farm - Design Import
```

Tunggu 1–3 detik. Muncul notifikasi **"4 layar + token berhasil dibuat."** dan
viewport otomatis zoom ke kelima frame.

Kalau muncul notifikasi merah **"Gagal: …"**, salin teks pesannya dan kirim ke
saya — jangan diulang berkali-kali, karena frame setengah jadi bisa menumpuk.

### 5. Kalau mau menjalankan ulang

Menjalankan plugin lagi akan **membuat frame baru** di sebelah kanan frame lama,
bukan menimpanya. Sebelum menjalankan ulang, hapus dulu kelima frame lama
(pilih semua dengan `Ctrl+A` di page itu → `Delete`), atau buat page baru
(`+` di panel Layers).

---

## Yang dihasilkan

| Frame | Ukuran | Isi |
|---|---|---|
| `00 Token & Komponen` | 900×580 | 8 swatch warna, skala tipografi, tombol, badge status, input |
| `01 Beranda` | 1440×900 | navbar, pill pengumuman, headline 2 baris, label lokasi, wordmark, area video |
| `02 Paket Wisata` | 1440×1100 | navbar, judul, 4 kartu paket |
| `03 Form Reservasi` | 1440×900 | navbar, kartu form 9 field, panel ringkasan hijau gelap |
| `04 Admin Dashboard` | 1440×1024 | sidebar 7 menu, topbar + search, 4 KPI, tabel reservasi, panel verifikasi, grafik batang |

Total 347 layer, semuanya bernama (bukan "Frame 123").

---

## Batasan yang perlu kamu tahu

1. **Video hero tidak bisa ditanam** lewat plugin. Frame `01 Beranda` memakai
   blok warna datar + catatan kecil. Kalau mau video asli, drag manual file MP4
   ke Figma (Figma hanya memutar video di preview/prototype).
2. **Font**: plugin memakai **Inter** karena itu font bawaan Figma. Website asli
   memakai Helvetica Neue Light. Kalau kamu punya lisensi Helvetica Neue, ganti
   manual setelah import (pilih semua teks → ganti font).
3. **Bukan auto-layout sempurna**. Frame kartu dan grid memakai auto-layout,
   tetapi beberapa posisi (KPI, tabel, grafik) sengaja absolut supaya cepat
   diedit. Ini desain kerja, bukan library komponen produksi.
4. **Angka di Admin Dashboard adalah contoh** supaya tampilan terisi
   (128 reservasi, Rp6.825.000, dst). Ganti dengan data asli saat presentasi
   kalau ditanya.

---

## Kalau nanti mau ubah desainnya

Edit `code.js`, simpan, lalu di Figma jalankan lagi
`Plugins → Development → Bali Mesari Farm - Design Import` — Figma otomatis
memakai versi terbaru, tidak perlu import ulang manifest.

Titik yang paling sering diubah:

| Mau ubah | Cari di `code.js` |
|---|---|
| Warna | objek `const C = { … }` paling atas |
| Ukuran frame | `function beranda()`, `function admin()`, dst — argumen `frame(nama, W, tinggi)` |
| Teks & isi tabel | array `rows`, `kpis`, `data` di masing-masing fungsi |
| Logo | `const LOGO_B64 = '…'` (base64 PNG) |
