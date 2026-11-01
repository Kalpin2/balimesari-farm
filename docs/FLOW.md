# FLOW — Sistem Reservasi & Manajemen Kunjungan Bali Mesari Farm

Prototipe untuk preview presentasi PBL. Alur di bawah mengikuti proposal final
(`pbl baru rombak.docx`): pengunjung memesan sendiri lewat web, pengelola
memverifikasi pembayaran dan menerbitkan e-tiket.

Sumber data: 8 tabel proposal (`admin`, `pengunjung`, `paket_wisata`, `jadwal`,
`pemesanan`, `pembayaran`, `tiket`, `detail_pemesanan`) + tabel pendukung
`ulasan` dan `log_notifikasi`.

---

## 1. Peta halaman

| Route | Halaman | Aktor | Isi |
|---|---|---|---|
| `#/` | Beranda | Pengunjung | Hero video, 4 kartu paket, ringkasan cara reservasi |
| `#/paket` | Paket Wisata | Pengunjung | Daftar paket aktif |
| `#/paket/:id` | Detail Paket | Pengunjung | Deskripsi, aktivitas, fasilitas, harga, tombol pesan |
| `#/cara` | Cara Reservasi | Pengunjung | 6 langkah, lokasi, CTA |
| `#/reservasi` | Form Reservasi | Pengunjung | Dropdown paket, tanggal, sesi; data diri; jumlah orang; ringkasan berwarna |
| `#/reservasi/:id` | Form Reservasi (paket terpilih) | Pengunjung | Sama, paket sudah terisi |
| `#/cek` | Cek Reservasi | Pengunjung | Input kode `BMF-xxx` |
| `#/status/:kode` | Status Reservasi | Pengunjung | Detail, unggah bukti bayar, e-tiket + QR, ulasan |
| `#/admin` | Login Admin | Pengelola | Username + kata sandi |
| `#/admin` (login) | Dashboard | Pengelola | 7 tab: reservasi, pembayaran, jadwal & kuota, paket, pengunjung, laporan, notifikasi |

Navigasi hash (`window.location.hash`) — tanpa react-router, cukup untuk prototipe.

---

## 2. Alur pengunjung

```
Beranda
  └─ pilih paket ──────────────► Detail Paket
                                   └─ "Pesan paket ini"
                                        ▼
                              Form Reservasi
                                1. pilih paket (dropdown)
                                2. pilih tanggal (dropdown) → sesi (dropdown,
                                   label sisa kuota; sesi penuh disabled)
                                3. isi nama, no. HP, email, instansi (opsional)
                                4. isi jumlah pengunjung
                                        ▼
                              Validasi (lihat §4)
                                        ▼
                              Kode BMF-001 dibuat
                              status pemesanan = menunggu
                              status pembayaran = menunggu
                                        ▼
                              Halaman Status
                                └─ pilih metode + kirim bukti bayar
                                     waktu_bayar diisi, status pembayaran = menunggu
                                        ▼
                              [menunggu verifikasi admin]
                                        ▼
                              Admin verifikasi → pembayaran = verified
                                              → pemesanan = lunas
                                              → e-tiket (TKT-BMF-001-01) + kode QR
                                        ▼
                              E-tiket tampil di halaman status
                              → cetak / simpan PDF
                                        ▼
                              Kunjungan: admin ubah tiket = digunakan
                                        ▼
                              Pengunjung kirim ulasan (rating 1–5 + isi)
```

Pengunjung bisa kembali kapan saja lewat `#/cek` dengan kode reservasi.

---

## 3. Alur pengelola (admin)

```
#/admin → login (admin / mesari2026)
  ▼
Dashboard — 4 kartu ringkas: total reservasi, total pengunjung,
            menunggu verifikasi, pendapatan lunas
  ▼
Tab:
  1. Reservasi     daftar semua pemesanan + status + aksi (batalkan, lihat)
  2. Pembayaran    bukti yang masuk → Verifikasi / Tolak
                   verifikasi → pemesanan lunas + e-tiket terbit otomatis
                   tolak      → pemesanan kembali menunggu, pengunjung unggah ulang
  3. Jadwal & Kuota  sesi yang sudah terpakai → ubah kuota per sesi
  4. Paket Wisata  ubah harga, aktif/nonaktifkan paket
  5. Pengunjung    daftar pengunjung + jumlah reservasi
  6. Laporan       rekap per paket (transaksi, pengunjung, pendapatan lunas)
                   + unduh CSV
  7. Notifikasi    log aktivitas (reservasi, pembayaran, verifikasi, tiket)
```

Setiap aksi admin menulis satu baris ke `log_notifikasi` — ini yang menjawab
kebutuhan "notifikasi" pada proposal.

---

## 4. Aturan validasi

| Field | Aturan | Pesan galat |
|---|---|---|
| Jadwal | wajib dipilih | "Pilih tanggal dan sesi kunjungan terlebih dahulu." |
| Nama | minimal 3 karakter | "Nama lengkap minimal 3 karakter." |
| No. HP | 9–16 digit (`0-9 + - spasi`) | "Nomor HP tidak valid (9–16 digit angka)." |
| Email | format `x@y.z` | "Format email tidak valid." |
| Jumlah | ≥ 1 | "Jumlah pengunjung minimal 1 orang." |
| Jumlah | ≤ sisa kuota sesi | "Sisa kuota sesi ini hanya N orang." |

Kuota: `sisa = kuota_jadwal − Σ jumlah_pengunjung` untuk pemesanan yang
`status ≠ batal`. Sesi penuh ditandai coret dan tombolnya `disabled`.

Email yang sudah terdaftar dipakai ulang (`id_pengunjung` lama), bukan membuat
baris baru — sesuai relasi `pemesanan → pengunjung` di proposal.

---

## 5. Status

| Entitas | Nilai | Arti |
|---|---|---|
| `pemesanan.status` | `menunggu` | reservasi dibuat, pembayaran belum diverifikasi |
| | `lunas` | pembayaran diverifikasi admin |
| | `batal` | dibatalkan pengunjung/admin, kuota kembali |
| `pembayaran.status` | `menunggu` | bukti diunggah, menunggu verifikasi |
| | `verified` | diterima admin |
| | `ditolak` | bukti tidak sah, pengunjung unggah ulang |
| `tiket.status` | `aktif` | terbit, belum dipakai |
| | `digunakan` | sudah check-in di pos penerimaan |
| | `batal` | kunjungan dibatalkan |

---

## 6. Di luar cakupan prototipe

Ini disebut di proposal tetapi sengaja disimulasikan — sebutkan saat presentasi:

- Pembayaran online (payment gateway) → masih manual + unggah bukti.
- Unggah berkas nyata → hanya nama berkas yang dicatat (`bukti-BMF-001.jpg`).
- Notifikasi WhatsApp/email → diganti `log_notifikasi` internal.
- Tabel MySQL → `localStorage` (`bmf_db_v2`), bentuk fungsi sudah menyerupai
  repository sehingga bisa diganti API PHP.
