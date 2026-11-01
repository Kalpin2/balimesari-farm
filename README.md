# Bali Mesari Farm — Prototipe Web Reservasi Agrowisata

Prototipe untuk preview presentasi PBL. Bukan web produksi: data disimpan di
`localStorage` browser, bukan MySQL.

- `docs/FLOW.md` — alur pengunjung & pengelola, aturan validasi, status
- `docs/DESIGN.md` — token warna, tipografi, komponen, breakpoint
- `docs/TEST.md` — hasil uji nyata (alur, validasi, admin, responsif)

## Jalankan

```bash
cd "D:/3. ARLAN/1. MATERI & TUGAS/2.TUGAS/SEMESTER 3/balimesarifarm"
node node_modules/vite/bin/vite.js --port 5210 --host 127.0.0.1
```

Buka `http://127.0.0.1:5210`.

> `npm run dev` gagal di mesin ini karena path proyek mengandung spasi (shim
> `.bin` npm rusak). Perintah `node node_modules/...` di atas adalah penggantinya.

## Build produksi

```bash
node node_modules/typescript/bin/tsc -b
node node_modules/vite/bin/vite.js build
```

Hasil di `dist/`. Sajikan dengan server statis apa pun:

```bash
cd dist && python -m http.server 5211 --bind 127.0.0.1
```

## Buka lewat internet (untuk presentasi)

Build produksi disajikan di port 5211 lalu dibuka ke internet dengan Cloudflare Tunnel:

```bash
# terminal 1
cd dist && python -m http.server 5211 --bind 0.0.0.0

# terminal 2
cloudflared tunnel --url http://127.0.0.1:5211 --no-autoupdate
```

Alamat `https://....trycloudflare.com` dicetak cloudflared. Tautan ini berubah
setiap kali tunnel dijalankan ulang, dan mati kalau laptop/server dimatikan.
Untuk alamat tetap, perlu akun Cloudflare + named tunnel.

Jaringan lokal (satu Wi-Fi): `http://10.111.239.92:5211`.

## Halaman

| URL | Isi |
|---|---|
| `#/` | Beranda (hero video + 4 paket + cara reservasi) |
| `#/paket` / `#/paket/1` | Daftar & detail paket |
| `#/reservasi` | Form reservasi |
| `#/cek` | Cari kode `BMF-xxx` |
| `#/status/BMF-001` | Status, unggah bukti bayar, e-tiket, ulasan |
| `#/admin` | Login pengelola → dashboard 7 tab |

Login demo: `admin` / `mesari2026`. Tombol **Reset data demo** di footer
mengembalikan data ke kondisi awal sebelum presentasi.

## Struktur

```
index.html        font + judul
src/main.tsx      mount React
src/index.css     token Tailwind v4 (@theme), reset, keyframes
src/data.ts       model 8 tabel proposal + seed + helper (localStorage)
src/App.tsx       seluruh UI: navbar, hero, halaman, admin
docs/             FLOW.md · DESIGN.md · TEST.md
```

Mengganti `localStorage` ke backend PHP: ganti isi `loadDB`/`saveDB` di
`src/data.ts` dengan panggilan API. Bentuk fungsi turunan (`sisaKuota`,
`pemesananLengkap`, `catat`) sudah menyerupai repository.
