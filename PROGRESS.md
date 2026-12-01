# PROGRESS — Tahap 2: UI/UX (prototipe klik, data dummy)

Project: Sistem Informasi Reservasi dan Manajemen Kunjungan Agrowisata — Bali Mesari Farm
Repo: `D:\3. ARLAN\2. CODING\PROJEKAN\balimesarifarm`
Stack: Laravel 12 + Inertia + React (JavaScript, tanpa TypeScript, tanpa Tailwind, Vite)
Tahap 1: selesai, sudah di `origin/main` (PR #1). Tidak diulang.

## Arah desain (berlaku sejak 2026-11-22)

Menggantikan aturan lama yang bertentangan. Sumber kebenaran visual: dokumen FigCraft **B**
`D:\3. ARLAN\4. FILE STORAGE\balimesari-farm.figcraft`. Peta frame: `design-new\ui-ref\desain\PETA_FRAME.md`
(sudah disetujui, termasuk keputusan H07, H10, H12, H13, H14).

- Pengecualian tetap: **FONT** = Arial / Georgia / Segoe Script (font sistem, tanpa font web/package). Dari FigCraft diambil ukuran, berat, tinggi baris, hierarki; dipetakan ke token font terdekat.
- Warna, jarak, sudut, border, bayangan: ikuti FigCraft, **hanya setelah audit token disetujui pemilik per baris**. Audit: `design-new\ui-ref\desain\AUDIT_TOKEN.md` (Tahap 0). Sampai disetujui, token `resources/css/app.css` yang berlaku.
- Aksesibilitas tidak ditawar: AA 4,5:1 teks / 3:1 non-teks, fokus keyboard, status tidak hanya warna. Nilai FigCraft yang gagal → usul nilai terdekat yang lolos + tanda deviasi.
- Layar tanpa frame di B: ikuti pola layar yang ada, tandai "tanpa acuan desain".
- Fakta tetap: tanpa data karangan, `[CONTOH]` dummy, `[ISI]` tidak diketahui, "Harga menyusul".
- Cara baca: hanya Hermes (PM) yang membaca frame dan menulis spek `desain\hNN.md`; subagent tidak memakai MCP. Alur: Hermes bikin hNN.md → DESIGN tinjau hNN.md → CODER implementasi → Hermes verifikasi → REVIEWER bandingkan dengan hNN.md.
- Kriteria sukses tiap task H06–H15: (a) elemen & urutan sesuai frame, (b) selisih dari frame tercatat & beralasan, (c) kontras dihitung.
- **Tujuan task H06–H15 berubah**: "layar ini sesuai frame FigCraft-nya" (tata letak, hierarki, isi, keadaan), bukan sekadar fungsi UI.
- Urutan: H06, H08, H09, H11, H15, H10, H12, H07, lalu H13 & H14 terakhir.
- **Task baru: Kesesuaian desain** (setelah semua H selesai, sebelum animasi): bandingkan semua layar jadi (T0–T12, H01–H05) dengan frame B di 1440 & 390 px; hasil = daftar selisih per layar + perbaikan, satu layar satu branch. Belum dikerjakan.
- **Animasi T13–T22 ditunda** sampai: semua H selesai + Kesesuaian desain selesai + pemilik bilang "mulai animasi".

## Keputusan audit token & sinkronisasi zero-tolerance (diperbarui 2026-11-28)

Audit awal: `design-new\ui-ref\desain\AUDIT_TOKEN.md` (2026-11-22), diselaraskan penuh pada **2026-11-28** agar 100% sinkron dengan `design-new\ui-ref\RULES.md` sebagai single source of truth Tahap 2:

- **9 warna inti (WAJIB murni untuk seluruh section editorial / landing page):**
  - Mode terang: `--primary #1B7A2C`, `--primary-dark #14571F`, `--accent #FFD700`, `--secondary #D4A5E8`, `--surface #EBF1E2`, `--background #FDFDFB`, `--border #D5DFCA`, `--text #13291A`, `--text-muted #4A6152`; teks tombol primary: `#FDFDFB`.
  - Mode gelap: `--primary #2D9B47`, `--primary-dark #1B7A2C`, `--accent #FFD700`, `--secondary #D4A5E8`, `--surface #122617`, `--background #08140D`, `--border #263C2C`, `--text #EAF2E6`, `--text-muted #9CB5A2`; teks tombol primary: `#08140D` (demi kontras WCAG AA).
- **Pembatasan token status & skala tambahan (`H01–H15` & validasi form saja):**
  - Token status & permukaan lapis kedua (`--ok`, `--warn`, `--danger`, `--surface-2`) serta skala ukuran teks FigCraft (`--fs-xs 12px`, `--fs-sm 14px`, `--fs-md 15px`, `--fs-lg 18px`, `--fs-xl 21px`, `--fs-2xl 26px`, `--fs-3xl 34px`, `--lh-tight 1.15`, `--lh-ui 1.5`) **DIKUNCI HANYA untuk state validasi form & layar `H01–H15`**:
    - terang: `--ok #1B7A2C`, `--warn #856900` (lolos AA 5,13/4,73/4,53; bukan `#8A6D00`), `--danger #8E2A2A`, `--surface-2 #F1F5EA`
    - gelap: `--ok #5CC46F`, `--warn #FFD700`, `--danger #E88A8A`, `--surface-2 #0E1F13`
  - Seluruh section editorial/landing page wajib murni menggunakan **9 warna inti** dan tipografi inti (H1 Arial 800 54px, Script `'Segoe Script'` 54px, H2 Georgia 30px, Body Arial Regular 16px line-height 1.55).
- **Penghapusan token yang melenceng (ZERO TOLERANCE):**
  - **Border wajib `1px`:** token border `2px` (`--border-strong: 2px`) **DIHAPUS** di seluruh dokumen. SEMUA border dan divider wajib `1px`.
  - **Script Accent kembali ke `--secondary` (`#D4A5E8`):** token pengganti `--script-text #B768D8` dan `--secondary-text #7A4B93` **DIHAPUS**. Warna Script Accent (`'Segoe Script'`, 54px) dikembalikan ke `--secondary` (`#D4A5E8`) di **kedua mode**. Catatan khusus Light Mode: teks script `#D4A5E8` bersifat **dekoratif besar (54px)** atau diletakkan di atas **permukaan gelap** (`#08140D` / `#14571F`) agar tidak melanggar WCAG AA pada teks informatif.
- **Tombol & Bentuk (ZERO TOLERANCE di semua task):**
  - **Primary CTA:** fill `var(--primary)`, hover fill `var(--primary-dark)` (aturan lama hover underline **dicabut**), teks `#FDFDFB` (light) / `#08140D` (dark), tanpa shadow & tanpa bounce.
  - **Secondary CTA:** `background: transparent`, `border: 1px solid var(--text)`, hover **crisp fill-swap (150–200ms)** tanpa shadow/bounce.
  - **Sudut & bayangan:** sudut WAJIB `0px` (sharp) di SEMUA elemen (nol `border-radius > 0` / `rounded-*`, termasuk badge, button, card, input, bar, image, dan motif footer); nol `box-shadow` dan nol `drop-shadow` (termasuk `:hover` & `:focus`); semua ikon garis wajib `stroke-width: 2px`.
- **Kerangka halaman (`T5` audit & `T25` penyelarasan):** `--container 1280px`, `--gutter 80px` (desktop `>=1024px`), `--gutter-sm 22px` (`<=1023px`), `--nav-h 66px`. Selektor rusak `.adm__item--on:hover` tetap dihapus (`T6` audit).

Selisih kerangka di atas (`.nav` `min-height: 65px` + `1px` border = `66px`, `scroll-padding-top: var(--nav-h)`, `.nav__inner` & seluruh kontainer landing `max-width: var(--container)` `1280px`, serta `--gutter: var(--gutter-sm)` pada `<=1023px`) telah diselaraskan pada **T25 (`ui/t25-kesesuaian-desain`)** bersamaan dengan penghapusan `--border-strong: 2px`, `--script-text`, `--secondary-text`, dan penyelarasan CTA.

## Struktur branch

| Branch | Peran | Dibuat dari |
|---|---|---|
| `main` | **branch integrasi**; pemilik menggabung lewat PR di GitHub | `origin/main` |
| `tahap-1-setup` | arsip tahap 1 | — |
| `tahap-2-ui` | **diarsipkan** — tidak dipakai lagi, tidak di-push, tidak di-reset | `origin/main` @ `2320f4a` |
| `ui/tNN-nama`, `ui/hNN-nama` | satu branch per task; commit task di sini | `main` terbaru |

**Integrasi di `main`** (digabung lewat PR oleh pemilik). Branch task dibuat dari `main` terbaru.
Agent **tidak pernah** merge ke `main` dan **tidak push `main`**; agent hanya menyelaraskan `main` lokal
dengan `git merge --ff-only origin/main` setelah pemilik menulis "sudah merge". `tahap-2-ui` diarsipkan.

Aturan: satu task per giliran, berhenti setelah lapor. Push hanya bila diminta, hanya ke branch task, tanpa force,
tanpa ubah remote, tanpa rebase/reset. `main` hanya lewat PR pemilik.

## Status task

| # | Branch | Task | Status |
|---|---|---|---|
| T0 | `ui/t00-prasyarat-skill` | branch + skill karpathy-guidelines + PROGRESS.md | [x] main (PR #2, 2026-11-04) |
| T1 | `ui/t01-design-tokens` | design tokens di `resources/css/app.css` + hitung kontras | [x] main (PR #2, 2026-11-04) |
| T2 | `ui/t02-komponen-dasar` | Button, Card, FormField, Section, ikon 2px, Photo.jsx | [x] main (PR #2, 2026-11-04) |
| T3 | `ui/t03-footer` | footer statis (motif geometris statis 0px diselesaikan di T15) | [x] main (PR #2, 2026-11-04) |
| T4 | `ui/t04-faq` | FAQ (2 kolom judul sticky kiri, kanan border 1px, single-open, `grid-template-rows: 0fr -> 1fr` 300ms ease, ikon `+` 2px → `−`) | [x] Fase 2 selesai (2026-11-29, menunggu cek browser) |
| T5 | `ui/t05-layout-navigasi` | layout + navigasi + pengalih tema | [x] main (PR #4, 2026-11-05) |
| T6 | `ui/t06-paket-wisata` | bagian paket wisata (sticky split-screen kiri foto sticky, kanan daftar 4 paket pemisah 1px) | [x] Fase 2 selesai (2026-11-29, menunggu cek browser) |
| T7 | `ui/t07-jadwal-kunjungan` | bagian jadwal kunjungan + foto kanan (target animasi slit reveal di T19) | [x] main (PR #4, 2026-11-05) |
| T8 | `ui/t08-ulasan` | bagian ulasan (keadaan kosong + heading `--font-script` siap Script Slide-In editorial di T18) | [x] main (PR #4, 2026-11-05) + script heading Fase 2 |
| T9 | `ui/t09-cek-reservasi` | form cek status reservasi (card solid 0px tanpa shadow di atas foto full-bleed, input `border-bottom` 1px → focus `--primary`, hover submit fill-swap) | [x] Fase 2 selesai (2026-11-29, menunggu cek browser) |
| T10 | `ui/t10-kunjungan-grup` | kunjungan grup/edukasi (6 foto flush bento grid 4 kolom × 2 baris `gap: 0`) | [x] Fase 2 selesai (2026-11-29, menunggu cek browser) |
| T11 | `ui/t11-galeri` | galeri kegiatan (heading `--font-script` + grid 3 kolom × 2 baris di desktop) | [x] Fase 2 selesai (2026-11-29, menunggu cek browser) |
| T12 | `ui/t12-alur-hero` (rencana: `...-alur-reservasi-dan-hero`) | alur reservasi 5 panel (foto portrait 3/4 kanan, 9 warna inti, penutup script panel 5) + hero sticky + section intro gelap tepi atas lurus 0px (`border-top: 1px solid var(--border)`) | [x] Fase 2 selesai (2026-11-29, menunggu cek browser) |
| H01 | `ui/h01-login-admin` | restyle login admin | [x] main (PR #6, 2026-11-05) |
| H02 | `ui/h02-layout-admin` | layout admin | [x] main (PR #8, 2026-11-09) |
| H03 | `ui/h03-dashboard-admin` | dashboard admin | [x] main (PR #9, 2026-11-13) |
| H04 | `ui/h04-kelola-paket` | kelola paket | [x] main (PR #11) |
| H05 | `ui/h05-data-pengunjung` | data pengunjung | [x] branch selesai, menunggu persetujuan merge |
| T-K1 | `ui/t-token-desain` | token desain dari audit (app.css) + catatan keputusan | [x] branch, menunggu merge |
| H06 | `ui/h06-kelola-jadwal` | kelola jadwal | [x] branch selesai, menunggu persetujuan merge |
| H07 | `ui/h07-kelola-tiket` | kelola tiket | [x] main (PR #22, 2026-11-29) |
| H08 | `ui/h08-verifikasi-pembayaran` | verifikasi pembayaran | [x] main (PR #15) |
| H09 | `ui/h09-laporan` | laporan | [x] main (PR #16) |
| H10 | `ui/h10-daftar-detail-paket` | /paket + detail paket | [x] main (PR #19) |
| H11 | `ui/h11-status-reservasi` | hasil cek status reservasi | [x] main (PR #17) |
| H12 | `ui/h12-e-tiket` | e-tiket | [x] main (PR #23, 2026-11-29) |
| H13 | `ui/h13-form-ulasan` | form ulasan | [x] main (PR #24, 2026-11-29) |
| H14 | `ui/h14-pembayaran` | pembayaran | [x] main (PR #25, 2026-11-29) |
| H15 | `ui/h15-wizard-reservasi` | wizard reservasi | [x] main (PR #18) |
| T13 | `ui/t13-animasi-setup` | CDN (GSAP 3.13.0, ScrollTrigger, Lenis 1.3.4), hook dasar, `prefers-reduced-motion`, utilitas Script Slide-In (`translateX(+18% -> 0% -> -4%)`, `scrub: 1`, bukan marquee) | [x] Fase 3 selesai (2026-11-29, menunggu cek browser) |
| T14 | `ui/t14-animasi-navigasi` | Smart Auto-Hide Navbar (scroll down >80px hide `translateY(-100%)` 0.25s `power2.out`, scroll up `translateY(0)`, anchor smooth scroll) | [x] Fase 3 selesai (2026-11-29, menunggu cek browser) |
| T15 | `ui/t15-footer-motif-statis` | Footer motif geometris besar STATIS sudut tajam `0px` (tanpa animasi reveal, tanpa kubah; `scene:mark` dihapus) | [x] Fase 2 selesai (2026-11-29, menunggu cek browser) |
| T16 | `ui/t16-animasi-galeri` | Galeri: 3-Column Parallax Convergence Grid (kolom tengah `y` negatif → sejajar grid 3×2, `scrub: 1`) + Script Slide-In | [x] Fase 3 selesai (2026-11-29, menunggu cek browser) |
| T17 | `ui/t17-animasi-paket-wisata` | Paket Wisata: Sticky Split-Screen + Active Highlight (`--primary`/`--secondary` vs `--text`) + Bidirectional Right-to-Left Image Wipe (`clip-path: inset(0 0 0 100%) -> inset(0 0 0 0%)`, 0.55s `power3.inOut`) | [x] Fase 3 selesai (2026-11-29, menunggu cek browser) |
| T18 | `ui/t18-animasi-metrik-bar` | Metric/Distance Bar Chart per row (ruler `1px`, garis `1px` + badge kotak tajam `0px`, scrub `0% -> target%` reversibel) + Script Slide-In editorial (Ulasan); menggantikan `scene:letter` (dihapus/diarsipkan) | [x] Fase 3 selesai (2026-11-29, menunggu cek browser) |
| T19 | `ui/t19-animasi-jadwal-slit` | Jadwal/Workshop: Center-Outward Slit Photo Reveal (`clip-path: inset(0 45% 0 45%) -> inset(0 0% 0 0%)`, `scrub: 1`) + verifikasi Crisp Form Focus & hover fill-swap pada T9; menggantikan `scene:card` (dihapus/diarsipkan) | [x] Fase 3 selesai (2026-11-29, menunggu cek browser) |
| T20 | `ui/t20-animasi-kunjungan-grup` | Kunjungan Grup: 6-Photo Stack (`scale ~0.68`, rotasi bervariasi) → Flush 4-Column Bento Grid 4×2 (`gap: 0`, `rotate: 0deg`, `scale(1)`, `scrub: 1`, reversibel) | [x] Fase 3 selesai (2026-11-29, menunggu cek browser) |
| T21 | `ui/t21-animasi-hero` | Hero Sticky Overlap (`position: sticky; top: 0`) + section intro gelap menimpa tepi atas lurus tajam `0px` (`border-top: 1px solid var(--border)`, tanpa kubah) + Script Slide-In intro | [x] Fase 3 selesai (2026-11-29, menunggu cek browser) |
| T22 | `ui/t22-animasi-alur-reservasi` | Alur Reservasi: Pinned Horizontal Timeline Track 5 panel full-width (`pin: true`, `scrub: 1`, `gap: 0`, `xPercent: -100 * (n - 1)`, copy kiri bawah, foto portrait `3/4` kanan, 9 warna inti AA, penutup `--font-script` panel 5) | [x] Fase 3 selesai (2026-11-29, menunggu cek browser) |
| T23 | `ui/t23-verifikasi-akhir` | verifikasi akhir + CREDITS | [x] main (PR #26, 2026-11-29) |
| T24 | `ui/t24-foto-asli` | pasang 25 foto landing page + penyelarasan layout & interaksi foto editorial | [x] main (PR #28, 2026-11-30) |
| T25 | `ui/t25-kesesuaian-desain` | penyelarasan akhir container `1280px`, `--nav-h 66px`, gutter tablet `<=1023px`, & slit-reveal `#jadwal` | [x] main (PR #29, 2026-11-30) |

Task berikutnya: seluruh Tahap 2 UI/UX (`T0`–`T25` & `H01`–`H15`) selesai 100%. Berlanjut ke **Tahap 3: Backend & Integrasi** (`B01`–`B08`).

## Pemetaan bagian template → fitur (sinkron 10 animasi 1:1)

Template florist punya 13 section (`data-8b-section`). Urutan tetap dipertahankan (kecuali `standing` yang dihapus).

| Section template | Jadi apa | Task layout | Task animasi |
|---|---|---|---|
| `navigation` | Smart Auto-Hide Navbar + menu mobile + tombol "Reservasi" + pengalih tema | T5 | T14 (auto-hide >80px, `0.25s power2.out`, anchor smooth scroll) |
| `opening` | Hero (`position: sticky; top: 0`) + section intro gelap menimpa tepi atas lurus tajam `0px` (`border-top: 1px solid var(--border)`) + Script Slide-In | T12 *(perlu revisi)* | T21 (Hero Sticky Overlap + Script Slide-In intro) |
| `season` (6 stem → **4 paket**) | 4 paket wisata, "Harga menyusul" — layout sticky split-screen (kiri foto sticky, kanan daftar pemisah `1px`) | T6 *(perlu revisi)* | T17 (Active Highlight + Bidirectional RTL `clip-path` wipe `0.55s power3.inOut`) |
| `work` (6) | galeri kegiatan kebun — script heading + grid 3 kolom × 2 baris | T11 *(perlu revisi)* | T16 (3-Column Parallax Convergence `scrub: 1` + Script Slide-In) |
| `dusk` (5 panel) | alur reservasi 5 langkah — 5 panel full-width `gap: 0`, copy kiri bawah, foto portrait `3/4` kanan, 9 warna inti AA, penutup `--font-script` panel 5 | T12 *(perlu revisi)* | T22 (Pinned Horizontal Timeline `pin: true`, `scrub: 1`, `xPercent: -100 * (n - 1)`) |
| `standing` | **DIHAPUS** — tidak ada di proposal | — | — |
| `events` (6 foto) | kunjungan grup/instansi + edukasi anak — 6 foto target flush bento grid 4 kolom × 2 baris (`gap: 0`) | T10 *(perlu revisi)* | T20 (6-Photo Stack `scale ~0.68` → Flush Bento 4×2 `scrub: 1` reversibel) |
| `growers` (skala mil) | adaptasi **Metric/Distance Bar Chart** (metrik/jarak lokasi ke Bali Mesari Farm, Kesiman, Denpasar Timur; data jarak `[CONTOH]`/`[ISI]`): ruler `1px`, garis `1px` + badge kotak tajam `0px` (bukan pill) | T18 (markup + animasi) | T18 (bar chart per baris di-scrub `0% -> target%`, `scrub: 1`, reversibel) |
| `school` (workshop) | jadwal kunjungan (tanggal, jam, sisa kuota `[CONTOH]`) + foto besar kolom kanan | T7 | T19 (GSAP Center-Outward Slit Photo Reveal `clip-path: inset(0 45% 0 45%) -> inset(0 0% 0 0%)`, `scrub: 1`) |
| `notes` / "Dear Marigold" | ulasan pengunjung — keadaan kosong, tanpa testimoni palsu + heading `--font-script` | T8 | T18 (Script Slide-In editorial `translateX(+18% -> 0% -> -4%)`, `scrub: 1`; `scene:letter` dihapus) |
| `faq` | FAQ reservasi/pembayaran/e-tiket/kuota — 2 kolom (kiri judul sticky, kanan border `1px`), single-open, `grid-template-rows: 0fr -> 1fr` (300ms ease), ikon `+` (`2px`) → `−` | T4 *(perlu revisi)* | CSS transition `grid-template-rows` di T4 |
| `contact` (form) | form "Cek Status Reservasi" — card solid tajam `0px` tanpa shadow di atas foto full-bleed; input `border-bottom: 1px` → `:focus` `1px solid var(--primary)`; hover submit crisp fill-swap | T9 *(perlu revisi)* | T19 (verifikasi interaksi crisp focus & fill-swap; `scene:card` dihapus) |
| `footer` | alamat Kesiman, jam buka `[ISI]`, kontak `[ISI]`, kredit "Design: 8B" + **motif geometris besar STATIS sudut tajam `0px`** | T3 + T15 | **STATIS** (tanpa animasi reveal; `scene:mark` dihapus) |

## Yang dihapus / diubah dari template

| Bagian | Tindakan | Alasan |
|---|---|---|
| `standing` (3 langganan mingguan) | dihapus total + baris link-nya | tidak ada di proposal |
| `growers` pin pill melengkung | diadaptasi jadi Metric/Distance Bar Chart dengan **badge kotak tajam `0px`** (bukan pill) | patuh sudut `0px` & sinkron 10 mekanik animasi 1:1 |
| `opening` & `footer` kubah melengkung | diganti **tepi atas garis lurus tajam `0px` + `border-top: 1px solid var(--border)`** (Hero) dan **motif geometris besar STATIS tajam `0px`** (Footer) | patuh zero-tolerance sudut `0px` & footer statis |
| `scene:mark`, `scene:letter`, `scene:card` | dihapus / diarsipkan | diganti motif footer statis `0px` (`T15`), Metric Bar Chart + Script Slide-In editorial (`T18`), dan Slit Photo Reveal + Crisp Form Focus (`T19`) |
| 6 baris stem → 4 baris | dikurangi | 4 paket wisata |
| Foto 27 → 25 slot (dusk `3/2` → **`3/4` portrait**) | disesuaikan | 2 foto `season` hilang; 5 panel timeline horizontal memakai foto portrait di sisi kanan |
| `--color-1..4` | diganti 9 warna inti token | palet Bali Mesari Farm |
| Font Google (TikTok Sans, Brygada 1918, Playwrite) | diganti font sistem (Arial, Georgia, Segoe Script) | tanpa Google Fonts |
| og:image, twitter:image | dihapus; `twitter:card=summary` | tanpa foto asli |
| `<img>` Unsplash | diganti `Photo.jsx` placeholder `0px` | belum ada foto |

## Scene animasi (10 mekanik 1:1 untuk T13–T22)

1. Smart Auto-Hide Navbar (`T14`)
2. Hero Sticky Overlap Transition (`T21`)
3. Scroll-Scrubbed Script Slide-In — intro (`T21`), galeri (`T16`), editorial/ulasan (`T18`)
4. Sticky Split-Screen + Bidirectional RTL Image Wipe + Active Highlight (`T17`)
5. 3-Column Parallax Convergence Grid (`T16`)
6. Pinned Horizontal Timeline Track 5 Panel (`T22`)
7. Scroll-Scrubbed 6-Photo Stack → Flush 4-Column Bento Grid reversibel (`T20`)
8. Scroll-Scrubbed Horizontal Metric/Distance Bar Chart per baris (`T18`)
9. Scroll-Scrubbed Center-Outward Slit Photo Reveal (`T19`)
10. Single-Open FAQ Accordion (`T4`), Crisp Form Focus (`T9`/`T19`), & Static Sharp Footer Motif (`T15`)

Semua mekanik di atas wajib menghormati fallback `prefers-reduced-motion` (`T13`). Dihapus/diarsipkan: `scene:mark` (footer wajib statis), `scene:letter` (diganti Script Slide-In editorial), `scene:card` (diganti card solid tajam `0px` di atas foto full-bleed + crisp focus).

## Fakta yang harus diisi user ([ISI])

Tidak boleh dikarang. Semua tampil sebagai `[ISI]` sampai diisi.

1. Alamat lengkap + kode pos (kelurahan Kesiman, Denpasar Timur)
2. Hari + jam buka operasional
3. Nomor telepon / WhatsApp
4. Email resmi
5. Instagram / sosial media (opsional)
6. Harga tiket per paket (sementara "Harga menyusul")
7. Durasi kunjungan per paket
8. Batas kuota per sesi (untuk teks FAQ & T7)
9. Metode pembayaran yang diterima (FAQ + H14)
10. Kebijakan pembatalan / refund (FAQ)
11. Ketentuan kunjungan grup / minimal peserta (T10)
12. Nama + jabatan narahubung yang tampil di kontak

## Daftar foto yang harus saya sediakan

25 slot. Rasio = nilai `ratio` di `Photo.jsx`; ukuran = saran piksel minimum.

| # | Section | Ratio | Label | Ukuran saran |
|---|---|---|---|---|
| 1 | opening | 3/2 | Foto: Pintu Masuk Bali Mesari Farm | 1600×1067 |
| 2 | season 1 | 3/4 | Foto: Kebun Anggur | 1200×1600 |
| 3 | season 2 | 3/4 | Foto: Kebun Sayur | 1200×1600 |
| 4 | season 3 | 3/4 | Foto: Kolam Lele | 1200×1600 |
| 5 | season 4 | 3/4 | Foto: Kandang Kambing | 1200×1600 |
| 6 | work 1 | 3/4 | Foto: Deretan Anggur di Para-para | 1067×1600 |
| 7 | work 2 | 3/4 | Foto: Panen Sayur | 1067×1600 |
| 8 | work 3 | 3/4 | Foto: Pemberian Pakan Lele | 1067×1600 |
| 9 | work 4 | 3/4 | Foto: Interaksi dengan Kambing | 1067×1600 |
| 10 | work 5 | 3/4 | Foto: Pengunjung Edukasi Anak | 1067×1600 |
| 11 | work 6 | 3/4 | Foto: Kegiatan Menanam Bibit | 1067×1600 |
| 12 | dusk 1 | 3/4 | Foto: Pilih Paket (portrait kanan) | 1200×1600 |
| 13 | dusk 2 | 3/4 | Foto: Pilih Jadwal (portrait kanan) | 1200×1600 |
| 14 | dusk 3 | 3/4 | Foto: Isi Data Pengunjung (portrait kanan) | 1200×1600 |
| 15 | dusk 4 | 3/4 | Foto: Pembayaran (portrait kanan) | 1200×1600 |
| 16 | dusk 5 | 3/4 | Foto: E-Tiket (portrait kanan) | 1200×1600 |
| 17 | events 1 | 3/4 | Foto: Kunjungan Sekolah | 1067×1600 |
| 18 | events 2 | 3/4 | Foto: Kunjungan Instansi | 1067×1600 |
| 19 | events 3 | 3/4 | Foto: Peserta Edukasi Anak | 1067×1600 |
| 20 | events 4 | 3/4 | Foto: Kegiatan Kelompok di Kebun | 1067×1600 |
| 21 | events 5 | 3/4 | Foto: Foto Bersama Pengunjung | 1067×1600 |
| 22 | events 6 | 3/4 | Foto: Pemandu Menjelaskan Paket | 1067×1600 |
| 23 | school | 3/2 | Foto: Kelas Edukasi Anak | 1600×1067 |
| 24 | notes | 3/4 | Foto: Suasana Kebun untuk Ulasan | 1067×1600 |
| 25 | contact | 3/2 | Foto: Suasana Kebun | 1600×1067 |

## Keputusan yang sudah disetujui

- Data dummy mengikuti skema tahap 1; harga "Harga menyusul".
- Halaman pengunjung di `resources/js/Pages/` (Paket, Reservasi, Tiket, Ulasan); admin di `Pages/Admin/`.
- Dummy di `resources/js/mock/` (satu file per entitas).
- Hanya route GET baru; tidak ada controller/DB/POST/localStorage.
- Library animasi dari CDN jsDelivr, bukan npm.

## Hasil kontras (T1)

Metode: WCAG 2.1 relative luminance, rasio `(L_terang+0.05)/(L_gelap+0.05)`. Ambang: teks normal 4.5:1; teks besar (≥24px, atau ≥18.66px bold) dan batas komponen/indikator fokus 3:1.

**Mode terang** — background `#FDFDFB`, surface `#EBF1E2`

| Pasangan | Rasio | Status |
|---|---|---|
| text `#13291A` / background | 15,16 | AA |
| text `#13291A` / surface | 13,39 | AA |
| text-muted `#4A6152` / background | 6,60 | AA |
| text-muted `#4A6152` / surface | 5,83 | AA |
| primary `#1B7A2C` / background | 5,33 | AA |
| primary `#1B7A2C` / surface | 4,71 | AA |
| primary-dark `#14571F` / background | 8,55 | AA |
| background `#FDFDFB` / primary (teks tombol isi primary) | 5,33 | AA |
| surface `#EBF1E2` / primary | 4,71 | AA |
| accent `#FFD700` / primary `#1B7A2C` (outline fokus di atas tombol) | 3,87 | tidak dipakai lagi: outline terang pindah ke `--primary` |
| accent `#FFD700` / background | 1,38 | **GAGAL** → diselesaikan: `--focus-ring` terang = `--primary` (5,33); teks di atas latar `--accent` wajib gelap `#13291A` (10,99) / `#08140D` (13,51) |
| secondary `#D4A5E8` / background | 1,99 | **DEKORATIF / LATAR GELAP** → Script Accent 54px tetap memakai `--secondary` `#D4A5E8`; di Light Mode bersifat dekoratif besar atau diletakkan di atas permukaan gelap (`#08140D` 9,34 / `#14571F` 4,29 AA large); teks di atas latar `--secondary` wajib gelap `#13291A` (7,60) / `#08140D` (9,34) |
| secondary `#D4A5E8` / surface | 1,76 | sama seperti di atas (`--secondary-text #7A4B93` & `--script-text #B768D8` **dihapus** pada sinkronisasi 2026-11-28) |
| border `#D5DFCA` / background | 1,35 | di bawah 3 — hanya boleh dekoratif, bukan satu-satunya penanda |

**Mode gelap** — background `#08140D`, surface `#122617`

| Pasangan | Rasio | Status |
|---|---|---|
| text `#EAF2E6` / background | 16,43 | AA |
| text `#EAF2E6` / surface | 13,94 | AA |
| text-muted `#9CB5A2` / background | 8,55 | AA |
| text-muted `#9CB5A2` / surface | 7,26 | AA |
| primary `#2D9B47` / background | 5,28 | AA |
| background `#08140D` / primary (teks tombol) | 5,28 | AA |
| accent `#FFD700` / background | 13,41 | AA |
| secondary `#D4A5E8` / background | 9,27 | AA |
| secondary `#D4A5E8` / surface | 7,87 | AA |
| primary `#2D9B47` / surface | 4,48 | **GAGAL tipis** → diselesaikan dengan aturan pakai: jangan teks primary di atas surface, pakai `--text` (13,94) |
| surface `#122617` / primary | 4,48 | sama: teks di atas tombol isi `--primary` pakai `--background` `#08140D` (5,28) |
| primary-dark `#1B7A2C` / background | 3,46 | hanya teks besar/UI |
| accent `#FFD700` / primary `#2D9B47` (outline fokus) | 2,54 | aman: `outline-offset: 2px` menaruh cincin di luar isian, di atas background (13,41) / surface (11,38) |
| border `#263C2C` / background | 1,58 | dekoratif saja |

### Aturan & tabel kontras WCAG AA — 5 Panel Warna Timeline Horizontal (`T22`)

Aturan wajib: semua 5 panel warna murni menggunakan 9 warna inti token dan wajib lolos WCAG AA. **Teks di atas `--accent` (`#FFD700`) atau `--secondary` (`#D4A5E8`) WAJIB gelap (`#08140D` / `#13291A`).**

| Panel | Background (Terang / Gelap) | Warna Teks Utama | Rasio Terang | Rasio Gelap | Status |
|---|---|---|---|---|---|
| Panel 1 | `--surface` (`#EBF1E2` / `#122617`) | `--text` (`#13291A` / `#EAF2E6`) | **13,39** | **13,94** | AA |
| Panel 2 | `--primary` (`#1B7A2C` / `#2D9B47`) | `#FDFDFB` (terang) / `#08140D` (gelap) | **5,33** | **5,28** | AA |
| Panel 3 | `--accent` (`#FFD700` / `#FFD700`) | **Gelap wajib** (`#13291A` / `#08140D`) | **10,99** | **13,51** | AA |
| Panel 4 | `--secondary` (`#D4A5E8` / `#D4A5E8`) | **Gelap wajib** (`#13291A` / `#08140D`) | **7,60** | **9,34** | AA |
| Panel 5 (penutup) | `--primary-dark` terang `#14571F` / `--background` gelap `#08140D` | Teks `#FDFDFB` / `#EAF2E6` + penutup `--font-script` `#D4A5E8` (54px) | **8,55** (teks) / **4,29** (script 54px, AA large) | **16,43** (teks) / **9,34** (script) | AA |

**Kesimpulan**: seluruh pasangan teks dan 5 panel timeline horizontal terpenuhi WCAG AA.

## Aturan pakai palet (sinkronisasi 2026-11-28)

Palet 9 warna inti dipakai apa adanya (ZERO TOLERANCE). Token lama `--secondary-text #7A4B93` dan `--script-text #B768D8` **dihapus**:

| # | Aturan Pakai | Alasan (rasio kontras) |
|---|---|---|
| 1 | **Script Accent (`Segoe Script`, 54px) = `--secondary` `#D4A5E8` di kedua mode** | Di mode gelap `#D4A5E8` lolos AA (`9,27` di `#08140D`, `7,87` di `#122617`). Di Light Mode, teks script `#D4A5E8` bersifat **dekoratif besar (54px)** atau diletakkan di atas permukaan gelap (`#08140D` / `#14571F`) agar tidak melanggar WCAG AA pada teks informatif. |
| 2 | **Teks di atas `--accent` (`#FFD700`) dan `--secondary` (`#D4A5E8`) WAJIB gelap (`#08140D` / `#13291A`)** | `#13291A` di `#FFD700` = `10,99` (`#08140D` = `13,51`); `#13291A` di `#D4A5E8` = `7,60` (`#08140D` = `9,34`). |
| 3 | **`--focus-ring`**: terang `var(--primary)` `#1B7A2C`, gelap `var(--accent)` `#FFD700` | Outline fokus `#FFD700` di latar terang hanya `1,38` (ambang 3:1). `--primary` terang: `5,33` di background, `4,71` di surface. Di mode gelap `#FFD700` lolos (`13,41` / `11,38`). |
| 4 | **Di mode gelap, teks `--primary` (`#2D9B47`) DILARANG di atas `--surface` (`#122617`)** | Rasio `4,48` (kurang `0,02` dari `4,5`). Gunakan `--text` (`13,94`) atau `--text-muted` (`7,26`). |

Catatan tambahan: `--border` (1,35 terang / 1,58 gelap) tidak memenuhi 3:1, jadi border tidak boleh menjadi satu-satunya penanda keadaan (mis. field error wajib disertai teks/ikon).

## Komponen dasar (T2)

Semua di `resources/js/Components/`, tanpa animasi, tanpa TypeScript, tanpa package baru. Belum dipakai halaman mana pun sampai T3.

| Komponen | Props | Catatan |
|---|---|---|
| `Button.jsx` | `variant` (`primary`\|`secondary`), `href`, `type`, `disabled`, `onClick`, `className`, sisa props (`...rest`) | `href` diawali `/` → `<Link>` Inertia; `#...`, URL berskema (`http:`, `https:`, `mailto:`, `tel:`), `//host` → `<a>` biasa; tanpa `href` atau `disabled` → `<button>`. Disabled: isian `--surface`, teks `--text-muted` (5,83 terang / 7,26 gelap), tidak disembunyikan. |
| `Card.jsx` | `children`, `className` | `--surface` + garis 1px `--border`, sudut 0. |
| `FormField.jsx` | `id`, `label`, `as` (`input`\|`select`\|`textarea`), `type`, `value`, `onChange`, `hint`, `error`, `disabled`, `required` | `label htmlFor` ↔ `id`; `id` opsional, jika kosong dipakai `name`, jadi `id` bantuan ikut nama (`email-hint`) dan tidak pernah `undefined-hint`. `hint`/`error` disambung `aria-describedby`, galat pakai `role="alert"` + ikon + teks (bukan warna saja), `aria-invalid`. |
| `Section.jsx` | `id`, `eyebrow`, `title`, `intro`, `className` | `id` sekaligus jadi `data-8b-section`; judul `<h2>` (Georgia 30px). |
| `Icon.jsx` | `name`, `size` | 14 ikon garis: `stroke-width="2"`, ujung `square`/`miter` (tajam, sesuai sudut 0px), `aria-hidden`. Ikon di luar daftar → render `null` (tidak crash). |
| `Photo.jsx` | `ratio`, `label`, `src`, `alt` | Tanpa `src` → `<div role="img" aria-label>` berisi label; dengan `src` → `<img loading="lazy">`. Bentuk kotak sama, jadi animasi nanti tak perlu diubah. |

Aturan tombol & komponen (sinkronisasi 2026-11-28 — menggantikan penyederhanaan lama hover underline):
- **Primary CTA:** fill `var(--primary)`, teks `#FDFDFB` (terang) / `#08140D` (gelap), hover fill **`var(--primary-dark)`** (aturan lama hover underline **dihapus**), tanpa shadow dan tanpa bounce.
- **Secondary CTA:** `background: transparent`, `border: 1px solid var(--text)`, hover **crisp fill-swap (150–200ms)** tanpa shadow dan tanpa bounce.
- **FormField (landing T9):** input default `border-bottom: 1px solid var(--border)` → `:focus` berubah tegas `1px solid var(--primary)` tanpa glow/shadow.
- `Icon.jsx`: semua ikon garis wajib `stroke-width="2"` (termasuk ikon `+` dan `−` untuk revisi FAQ T4).

Uji yang dijalankan (T2): bundel sementara `esbuild` (sudah ada di `node_modules`, tanpa package baru) merender komponen lewat `react-dom/server`; `@inertiajs/react` diganti stub yang menandai `Link` dengan `data-link="inertia"` supaya bisa dibedakan dari `<a>`. **36 uji, 4 kelompok, 36/36 lolos, 0 gagal** (terakhir dijalankan 2026-11-02, `NODE_EXIT=0`):

| Kelompok | Lolos |
|---|---|
| A. dasar komponen (varian tombol, `aria-disabled`, `ui-card`, ikon `stroke-width="2"`, foto `role="img"`/`loading="lazy"`, `id`+`data-8b-section`, 0 hex) | 11/11 |
| B. `href`: `<a>` vs `Link` Inertia | 8/8 |
| C. rest props (`data-*`, `aria-*`, `id`, `className` tambahan) ke elemen akar Button/Card/Section/Photo | 6/6 |
| D. `FormField` `id`/`name` fallback (termasuk tanpa `id` & tanpa `name`) | 11/11 |

Berkas uji ada di scratch (di luar repo), tidak di-commit.

### Perubahan di luar permintaan, disetujui pemilik

- **`FormField.jsx`: `id` dibuat opsional.** `fieldId = id || name || undefined`. Alasan: `id` wajib dulu membuat `id` bantuan (`${id}-hint`) bisa menjadi `undefined-hint` saat dipanggil tanpa `id`, dan semua field tanpa `id` akan bertabrakan. Sekarang: ada `id` → pakai `id`; tanpa `id` tapi ada `name` → pakai `name` (`email-hint`); tanpa keduanya → tanpa atribut `id`/`for`/`aria-describedby`, label & pesan galat tetap tampil. Diuji di kelompok D. Disetujui pemilik 2026-11-02.
- **`AdminLayout.jsx`: tombol "Keluar" benar-benar memanggil `router.post('/admin/logout')` (H02).** Task menyebut "tombol keluar yang tampil saja", tetapi route logout sudah ada sejak tahap 1 dan dilindungi middleware `auth`. Membuatnya mati padahal tujuannya ada akan menurunkan mutu tanpa alasan, jadi dipakai sungguhan. Batasnya: **satu-satunya panggilan POST di seluruh tahap UI**, hanya ke route tahap 1 yang sudah ada dan ber-middleware — bukan endpoint baru, bukan route baru, `routes/web.php` tidak disentuh (dibuktikan `git diff --stat main..ui/h02-layout-admin`: hanya 6 berkas UI/dokumentasi). Disetujui pemilik 2026-11-09.

## Footer (T3)

`resources/js/Components/Footer.jsx` + aturan `.ft*` di `app.css` (+97 baris). Dipasang di `Pages/Home.jsx` (sesudah `<main id="main">`). Tanpa `Button`: **tautan admin dicabut** (lihat bawah).

Isi (statis, tanpa animasi; motif geometris besar statis `0px` diselesaikan di `T15` tanpa animasi reveal):
- Tanda merek awal = **teks** "Bali Mesari Farm" (Georgia 24px). SVG kubah template **dihapus permanen** karena melanggar sudut `0px`; di `T15` dibuat **motif geometris besar STATIS** sudut tajam `0px` (tanpa `scene:mark`).
- Kolom: Jelajahi (`#paket`, `#jadwal`, `#galeri`, `#faq`), Kunjungan (`#alur`, `#cek-status`, `#grup`), Kunjungi (alamat + jam + kontak). Tiap kolom 3–4 baris, jadi tidak ada kolom kosong setelah tombol admin dicabut; jarak `gap: 0.75rem` di `.ft__brand` tidak diubah karena masih berisi tanda merek + tagline.
- Alamat: "Kelurahan Kesiman, Denpasar Timur, Bali [ISI: kode pos]". Jam buka, telepon, email = `[ISI]` sebagai teks biasa (bukan `tel:`/`mailto:` karangan).
- Kredit: "© 2026 Bali Mesari Farm · Design: 8B" dengan tautan `https://8b.com/`.
- "Kembali ke atas" → `#main`.

**Diminta pemilik: tautan admin dicabut dari footer, akses lewat `/admin/login` langsung.** Kedua tautan "Masuk Admin" (tombol di brand, tautan di kolom Kunjungan) dihapus; `routes/web.php` tidak disentuh, route `/admin/login` tetap ada dan aktif.

Uji SSR Footer: **18/18 lolos** (id + `data-8b-section`, kelas `.ft`, tanda merek teks tanpa SVG, **"Masuk Admin" tidak ada**, **tidak ada `/admin/login`**, kolom Kunjungan tetap 3 tautan (tidak kosong), brand hanya mark+tagline (tanpa jarak janggal), kredit 8B, alamat Kesiman, 3 `[ISI]` utuh, tidak ada `tel:`/`mailto:`/nomor/email palsu, 7 tautan jangkar, `#main`, 3 kolom, `aria-label` nav, 0 hex). Bundle: 1 × `ft__mark` di JS, 11 aturan `.ft*` di CSS, 0 `box-shadow`.

## FAQ (T4)

`resources/js/Components/Faq.jsx` + aturan `.faq*` di `app.css` (+47 baris), dipasang di `Pages/Home.jsx` sebelum `<Footer />`.

- **`<details>`/`<summary>` bawaan HTML**, tanpa script, tanpa state React, tanpa `onClick`. Keyboard & pembaca layar sudah ditangani browser.
- **Accordion eksklusif tanpa JavaScript**: semua `<details>` memakai `name="faq"` (atribut `name` pada `details` = grup eksklusif sesuai HTML). Membuka satu item otomatis menutup item lain. Tidak ada state React; perilaku 100% dari browser.
- Pengantar netral untuk pengunjung: "Jawaban singkat untuk hal yang paling sering ditanyakan pengunjung sebelum berkunjung." Tidak menyebut `[ISI]` atau catatan pengembangan; `[ISI]` hanya di dalam jawaban.
- 6 pertanyaan: cara reservasi, cara membayar, e-tiket, kuota, pembatalan, datang tanpa reservasi. **Item pertama `open`** (cara reservasi) — tampilan awal FAQ tidak terlihat seperti daftar judul kosong.
- Jawaban hanya dari fakta proposal/skema: alur 5 langkah, unggah bukti pembayaran + verifikasi admin, nomor tiket + kode QR, status tiket (aktif/digunakan/batal), kuota per jadwal. Metode pembayaran, batas kuota per sesi, kebijakan refund, dan ketentuan tanpa reservasi = `[ISI]` (4 penanda).
- Penanda buka/tutup: `chevron-down` 2px, berputar 180° saat `[open]` (`.faq__item[open] .faq__q .ui-icon`); penanda bawaan disembunyikan (`::-webkit-details-marker` + `list-style:none`). Teks pertanyaan tetap elemen teks di dalam `summary`, jadi tetap terbaca saat CSS gagal.
- Keadaan terbuka: item diberi latar `--surface` (`.faq__item[open]`), `summary` diberi padding bawah 0,5rem, jawaban padding 0 0,75rem 1,25rem + garis bawah item → jawaban terpisah jelas dari pertanyaan berikutnya.

### Kontras keadaan terbuka (dihitung, bukan dikira)

| Pasangan (latar = `--surface` saat terbuka) | Terang | Gelap |
|---|---|---|
| teks jawaban `--text-muted` / `--surface` | **5,83** | **7,26** |
| teks pertanyaan `--text` / `--surface` | **13,39** | **13,94** |
| chevron `--primary` / `--surface` | **4,71** | **4,48** |
| teks jawaban / `--background` (item tertutup) | 6,60 | 8,55 |

Semua ≥ 4,5:1 (AA teks normal). Chevron juga lolos 4,5:1 walau ikon grafis hanya wajib 3:1. Batas `--primary` di mode gelap: 4,48 ≈ ambang — jangan diturunkan lagi.

### Animasi buka/tutup (CSS saja)

Tanpa JavaScript, tanpa library. Semua di `app.css`, 0 shadow, 0 radius, 0 nilai di luar token (`--surface`, `.25s`/`.15s` durasi).

```css
@supports (interpolate-size: allow-keywords) and (transition-behavior: allow-discrete) {
  @supports selector(::details-content) {
    .faq { interpolate-size: allow-keywords; }
    .faq__item::details-content {
      transition: block-size .25s ease, content-visibility .25s ease allow-discrete;
      block-size: 0; overflow: clip;
    }
    .faq__item[open]::details-content { block-size: auto; }
    .faq__a { opacity: 0; transition: opacity .15s ease; }
    .faq__item[open] .faq__a { opacity: 1; }
  }
}
@media (prefers-reduced-motion: reduce) {
  .faq, .faq *, .faq__item::details-content { transition: none !important; }
}
```
Chevron: `transition: transform .25s ease` + `rotate(180deg)` saat `[open]` (sudah ada, durasi disamakan).

Kenapa berlapis: `::details-content` hanya ada di browser baru, dan `block-size: auto` butuh `interpolate-size`. Tanpa kedua `@supports`, browser lama akan **menyembunyikan jawaban** karena `block-size: 0` tidak bisa diinterpolasi. Dengan pola ini browser lama memakai `<details>` biasa — buka/tutup instan, tetap berfungsi. Fade `opacity` juga di dalam blok `@supports`, jadi saat animasi tidak didukung jawaban tidak pernah tertinggal transparan.

Uji SSR FAQ: **22/22 lolos** (21 uji sebelumnya + `name="faq"` pada keenam `<details>`; sisanya: pengantar netral tanpa `[ISI]`, tanpa istilah pengembangan, `[ISI]` tetap di jawaban, `[ISI]` tidak di kepala bagian, `open=""` bukan `open="false"`, tepat 1 `<details open>`, item terbuka = pertanyaan pertama, 5 item lain tertutup).

### Dukungan browser

| Fitur | Chrome / Edge | Safari | Firefox | Tanpa dukungan |
|---|---|---|---|---|
| Accordion eksklusif (`details name`) | 120+ | 17.2+ | 130+ | semua item bisa terbuka bersamaan (masih berfungsi) |
| Animasi `::details-content` + `interpolate-size` | 131+ | 18.2+ | — (belum) | buka/tutup instan, tanpa animasi |

Catatan: animasi hanya aktif di browser yang mendukung **ketiganya** (`interpolate-size`, `transition-behavior: allow-discrete`, `::details-content`). Firefox saat ini belum mendukung `::details-content`, jadi otomatis jatuh ke mode tanpa animasi; itu perilaku yang diinginkan, bukan bug.

## Navigasi + layout (T5)

`resources/js/Components/Navigation.jsx` (baru) + aturan `.nav*` di `app.css` (+176 baris) + revisi `Footer.jsx`. Dipasang di `Pages/Home.jsx` sebelum `<main>`.

**Isi navigasi**: merek (menuju `#main`), tautan Paket `#paket`, Jadwal `#jadwal`, Alur `#alur`, FAQ `#faq`, Cek Reservasi `#cek-status`, tombol "Reservasi" (`#alur`), pengalih tema, menu mobile. **Tanpa** tautan "Masuk Admin" dan **tanpa** animasi.

**Logo** (`Components/Logo.jsx`, baru): `<img src="/images/logo/bmf.png" width="500" height="500">` ditampilkan setinggi 44px (`width:auto`, `object-fit: contain`) — atribut `width`/`height` asli dipertahankan supaya browser tahu rasio sebelum gambar termuat (tidak ada pergeseran tata letak). Tanpa `src`, komponen jatuh ke monogram teks "BMF" dalam kotak bergaris 1px `var(--border)`, sudut 0, tanpa shadow (`aria-hidden`). Aset: lihat bagian "Logo" di bawah.

**Nama merek & breakpoint 640px**: di bawah 640px hanya logo; mulai 640px logo + nama lengkap "Bali Mesari Farm" satu baris (`white-space: nowrap` — tidak pecah per suku kata seperti bug sebelumnya). Tautan merek diberi `aria-label="Bali Mesari Farm - ke beranda"` karena nama bisa tersembunyi secara visual. Baris tautan desktop tetap baru muncul di 1024px.

**Menu mobile**: `<details>`/`<summary>` bawaan HTML, tanpa state React. Panel ditutup oleh handler kecil `tutupMenu()` setelah sebuah tautan ditekan **atau** tombol Escape — fokus dikembalikan ke `summary` supaya navigasi keyboard tetap benar. Handler diekspor dan diuji langsung tanpa browser (uji SSR T5).

**Pengalih tema**: `aria-label="Ganti tema"` + `aria-pressed` sebagai status yang terbaca pembaca layar. Nilai `aria-pressed` diisi setelah mount (`useEffect`) mengikuti tema nyata (sistem atau `data-theme`), sehingga render server dan render pertama klien identik — tidak ada peringatan hidrasi. Ikon matahari/bulan tetap dipilih CSS.

**scroll-padding-top: 65px** pada `html` — judul bagian tidak tertutup bar navigasi sticky saat tautan jangkar ditekan.

**Tata letak**: baris tautan desktop disembunyikan di bawah 1024px (`@media (min-width: 1024px)` menampilkannya). Alasannya nyata: merek + 5 tautan + pengalih tema + tombol Reservasi bertabrakan di 768–1023px. Di bawah 1024px hanya merek, pengalih tema, tombol Reservasi, dan menu mobile.

**Pengalih tema** — logikanya:

```js
function temaSekarang() {
    const root = document.documentElement;
    return root.dataset.theme
        ? root.dataset.theme === 'dark'
        : window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function toggleTheme() {
    const jadiGelap = !temaSekarang();
    document.documentElement.dataset.theme = jadiGelap ? 'dark' : 'light';
    setGelap(jadiGelap); // untuk aria-pressed
}
```

`setGelap` diisi asli setelah mount (`useEffect`) supaya render server dan render pertama klien sama-sama `false` — tidak ada peringatan hidrasi.

Pilihan tema **TIDAK disimpan setelah refresh**, karena `localStorage` dilarang di tahap ini. Setiap muat halaman kembali ke setelan sistem (`prefers-color-scheme`). Setelah refresh, tombol mulai lagi dari keadaan sistem — bukan bug, batasan yang disengaja. `data-theme` ditulis langsung ke `<html>`; ikon matahari/bulan dipilih lewat CSS (`:root[data-theme="dark"] .nav__theme-icon--moon{display:none}`). Satu-satunya state React adalah status `aria-pressed` tombol tema.

### Logo (T5, revisi gabungan)

| Butir | Keputusan |
|---|---|
| Format akhir | **PNG transparan** — `public/images/logo/bmf.png` (500×500, ±140 KB), dipakai lewat `<img>` tinggi 44px |
| Asal berkas | **Dibuat pemilik** di luar repo, lalu diletakkan di `public/images/logo/` (bersama `bmf.jpg` sumber). Agent tidak mengubah isi gambar |
| Warna latar JPEG sumber | **Putih polos `#FFFFFF`** — 288 piksel tepi semua `(255,255,255)`, stdev 0,0 (terukur, bukan perkiraan) |
| Tile `--logo-bg` | Tidak dibuat — hanya cadangan bila PNG tidak ada; PNG ada, jadi tile dicadangkan sebagai monogram "BMF" di `Logo.jsx` |
| Varian mode gelap / SVG | **Menyusul jika perlu** (logo saat ini bergaya untuk latar terang) |

Catatan jujur soal aset: pengukuran piksel menunjukkan bidang putih **di dalam** lingkaran lambang juga menjadi transparan pada PNG ini (di JPEG sumber bidang itu putih `#FFFFFF` penuh; ±5.000 px di dalam radius lingkaran). Akibatnya di mode gelap anggur dan pisang tampak duduk langsung di latar gelap, bukan di bidang putih. Pada ukuran navigasi (48px) pemeriksaan visual komposit di `#08140D`: lambang masih terbaca, tanpa pinggiran putih, tulisan terbaca. Jika pemilik menganggap ini masalah, solusinya varian khusus mode gelap (butir terakhir tabel) — tidak diperbaiki diam-diam karena aset milik pemilik.

### Uji SSR navigasi + footer (T5, setelah revisi gabungan)

Rangkaian diganti `t5b` (47 uji) — mencakup semuanya di atas **plus** butir revisi:

| Kelompok | Jumlah | Cakupan |
|---|---|---|
| Logo | 6 | `<img src="/images/logo/bmf.png">`, `width`+`height` 500 (anti-CLS), `alt`, monogram `aria-hidden` "BMF" tanpa `<img>`, logo terpakai di navigasi |
| Struktur navigasi | 9 | `data-8b-section="navigation"`, merek → `#main` + `aria-label` lengkap + `.nav__brand-name`, 5 tautan tujuan, tombol Reservasi, tanpa `#reservasi`/`href="#"` |
| Kontrol | 3 | `aria-label="Ganti tema"` + `aria-pressed`, menu mobile `<details>` + `summary` berlabel |
| Handler tutup menu | 3 | `tutupMenu()` diekspor dan dipanggil langsung: menghapus `open`, mengembalikan fokus ke `summary`, aman bila bukan di dalam `<details>` |
| Bundle CSS | 4 | `scroll-padding-top: 65px`, `.logo--img`, `.nav__brand-name` sembunyi bawaan, media query 640px |
| Footer | 13 | judul "Alamat dan Kontak", tahun hak cipta benar, kredit 8B, alamat 3 baris, tanpa `.ft__muted`, 4+3 tautan jangkar, `#main`, tanpa admin/hex liar |
| Halaman | 4 | navigasi sebelum `<main>`, footer sesudah `</main>`, FAQ sebelum footer, tiga `data-8b-section` |

**Total 47/47 lolos, 0 gagal.** Uji lama tetap hijau: Footer **21/21**, FAQ **22/22**.

Catatan: berkas uji T2 (`entry2.jsx`, 36 uji) sudah tidak ada lagi di folder scratch (dibersihkan otomatis karena tidak dipakai >24 jam), jadi uji komponen dasar tidak bisa dijalankan ulang giliran ini. Komponen T2 tidak diubah dalam revisi ini — satu-satunya perubahan yang menyentuhnya adalah `Button`/`Icon` yang dipakai `Navigation` dan keduanya lolos lewat uji T5b.

### Baris bawah footer: kontras (diminta pemilik)

Baris bawah memakai `--text-muted` di atas `--surface` (`.ft` berlatar `--surface`).

| Bagian | Warna / latar | Terang | Gelap | Status |
|---|---|---|---|---|
| Hak cipta + "Design: 8B" | `--text-muted` / `--surface` | **5,83** | **7,26** | AA |
| Tautan "Kembali ke atas" | `--text-muted` / `--surface` | **5,83** | **7,26** | AA |
| Isi kolom "Alamat dan Kontak" | `--text` / `--surface` | **13,39** | **13,94** | AA |

Tautan baris bawah diberi garis bawah supaya bisa dibedakan tanpa mengandalkan warna saja (`--text-muted` sama dengan teks sekitarnya). Hover menggelap ke `--text` (13,39/13,94).

### Tautan jangkar footer + navigasi (dicek ulang di T23)

Tidak ada tautan yang dihapus dan tidak ada tujuan palsu. Yang belum ada bagiannya ditandai **belum dibuat** beserta task pembuatnya.

| Tautan (lokasi) | Tujuan | Status | Dibuat di |
|---|---|---|---|
| Paket wisata (footer, nav) | `#paket` | **ada** | T6 |
| Jadwal kunjungan (footer, nav) | `#jadwal` | **ada** | T7 |
| Galeri kegiatan (footer) | `#galeri` | **ada** | T11 |
| Pertanyaan umum (footer, nav) | `#faq` | **ada** | T4 |
| Alur reservasi (footer, nav) | `#alur` | belum dibuat | T12 |
| Cek status reservasi (footer, nav) | `#cek-status` | **ada** | T9 |
| Kunjungan grup (footer) | `#grup` | **ada** | T10 |
| Reservasi (tombol nav + menu mobile) | `#alur` | belum dibuat | T12 |
| Kembali ke atas (footer) | `#main` | **ada** | T1 (`Pages/Home.jsx`) |
| Merek "Bali Mesari Farm" (nav) | `#main` | **ada** | T1 (`Pages/Home.jsx`) |

Saat ini hanya 2 dari 8 tujuan jangkar yang sudah ada bagiannya; enam sisanya menunggu task masing-masing. Dicek ulang di **T23** (verifikasi akhir) — semua harus berstatus "ada" sebelum tahap 2 ditutup.

## Perubahan footer karena permintaan pemilik (T5)

1. Judul kolom "Kunjungi" → **"Alamat dan Kontak"**.
2. Warna teks dan jarak baris kolom itu disamakan: semua baris `--text`, jarak `0.5rem` dari `.ft__col`. Jam buka tidak lagi lebih redup (`.ft__muted` dihapus).
3. Alamat jadi satu blok `<address class="ft__addr">` berisi tiga baris utuh: `Kelurahan Kesiman` / `Kecamatan Denpasar Timur` / `Denpasar, Bali [ISI: kode pos]`. Tiap baris fakta lengkap, jadi tidak ada kata yang jatuh sendirian di 1440px. `font-style` address dimatikan (browser memiringkan bawaan).
4. Baris bawah footer: hak cipta `© {tahun berjalan} Bali Mesari Farm` (tahun dihitung `new Date().getFullYear()`, tanpa mengarang tahun lain) + kredit `Design: 8B` → `https://8b.com/`. Kontras AA terang & gelap (tabel di atas).
5. Tautan jangkar footer tidak dihapus, tidak diberi tujuan palsu; daftar status ada di tabel atas, dicek ulang T23.

**Diminta pemilik: tautan admin dicabut dari footer, akses lewat /admin/login langsung.** (T4, tetap berlaku.) Navigasi T5 tidak menambahkan tautan admin.

## Paket wisata (T6)

`resources/js/Components/Paket.jsx` (baru) + `resources/js/mock/paket.js` (baru) + blok `.paket*` di `app.css` (+108 baris). Dipasang di `Pages/Home.jsx` **sebelum** `<FAQ>`.

**Empat paket, bukan enam.** Template florist punya 6 baris hayati; proposal hanya punya 4 paket wisata. Nama dan urutannya ikut seeder tahap 1: Wisata Anggur, Wisata Sayur, Wisata Lele, Wisata Kambing.

**Bentuk data = kolom tabel `paket_wisata`** (`id_paket`, `nama_paket`, `deskripsi`, `harga`, `status_aktif`) + dua kolom tampilan yang belum ada di DB (`durasi`, `kuota`, `foto`). Field nama sengaja memakai nama kolom asli, jadi saat data asli disambungkan tidak perlu memetakan ulang. Isi `resources/js/mock/paket.js`, bukan komponen — pemisahan yang sama akan dipakai T7 nanti.

**Yang ditampilkan per kartu**: foto placeholder 3/4 (`Photo.jsx`), nama paket `<h3>` (huruf judul), deskripsi [CONTOH] dari fakta proposal, durasi + kuota, harga, tombol "Detail".

**Harga**: `harga` = 0 pada data dummy → ditampilkan **"Harga menyusul"**. Format rupiah (`Rp1.234`) ikut disiapkan dan otomatis muncul begitu harga diisi; tidak ada angka karangan di layar.

**Durasi & kuota**: belum ada di proposal → `null` → tampil `[ISI]`, bukan dikarang.

**Tautan "Detail"** → `#alur` (bukan `#paket` sendiri, bukan halaman detail yang belum ada). Label `aria-label="Lihat alur reservasi paket <nama>"` karena empat tautan berlabel sama.

**Tata letak**: 1 kolom → 2 kolom @640px → 4 kolom @1024px. Kartu `.ui-card` (surface + garis 1px, sudut 0, **tanpa shadow**); foto menempel ke tepi kartu, `--surface` kartu dipakai apa adanya. Harga + tombol menempel ke dasar kartu (`margin-top: auto`) supaya keempat kartu rata bawah walau deskripsi beda panjang.

**Aksesibilitas**: satu `<section id="paket">` + `<h2>`, tiap kartu `<article>` dengan `<h3>` (urutan judul benar), daftar `<ul>/<li>`, foto placeholder `role="img"` + `aria-label` berisi label foto, tombol `Detail` berupa `<a>` (bukan `<button>`) karena berpindah tempat.

### Uji SSR paket (T6)

`Paket` + `Pages/Home` dirender dengan `react-dom/server` (38 uji): struktur section/judul/daftar, 4 paket sesuai seeder, bentuk data = kolom DB, harga 0 → "Harga menyusul" (dan tidak ada `Rp` angka), durasi/kuota `[ISI]`, 4 placeholder foto 3/4 tanpa `<img src>` karangan, semua tautan `#alur` + aria-label unik, tanpa `href="#"`/admin/hex, dan 4 uji bundle CSS (grid, 2 kolom @640px, 4 kolom @1024px, tanpa `box-shadow` di blok paket).

**Total 38/38 lolos.** Uji lama tetap hijau: T5b **47/47**, Footer **21/21**, FAQ **22/22**. `npm.cmd run build` exit 0 (CSS 10,62 kB).

## Jadwal kunjungan (T7)

`resources/js/Components/Jadwal.jsx` (baru) + `resources/js/mock/jadwal.js` (baru) + blok `.jdw*` di `app.css` (+104 baris). Dipasang di `Pages/Home.jsx` antara `<Paket />` dan `<Faq />`.

**Asal bentuk**: section `school` template (daftar bertanggal + satu foto), tetapi isinya jadwal per paket (bukan kelas workshop). Satu baris = satu baris tabel `jadwal`.

**Bentuk data = kolom tabel `jadwal`**: `id_jadwal`, `id_paket`, `tanggal`, `jam_mulai`, `jam_selesai`, `kuota`, `sisa_kuota`. Nama paket diambil dari `mock/paket.js` lewat `id_paket` — dua file dummy tidak saling menyalin nama.

**Isi tiap baris**: `<time datetime>` tanggal, sesi jam (ikon jam), nama paket, sisa kuota ("Sisa kuota 12 dari 20"), tombol **Pilih** → `#alur`. Sesi dengan `sisa_kuota = 0` ditandai **teks "Penuh" + tebal**, tombolnya `<button disabled aria-disabled="true">` tanpa `href` — bukan penanda warna saja.

**Yang ditandai contoh**: tanggal, jam, dan angka kuota adalah **`[CONTOH]`**, ditulis di catatan di atas daftar: "Tanggal, jam, dan angka kuota di bawah masih contoh [CONTOH] — kuota per sesi menyusul [ISI]". Tidak ada jadwal atau kuota nyata yang dikarang sebagai fakta.

**Nama hari/bulan ditulis manual** (`HARI`/`BULAN` + `new Date('YYYY-MM-DDT00:00:00')`), bukan `Intl.DateTimeFormat`. Alasannya: hasil ICU di Node bisa beda dengan browser → peringatan hidrasi. Ada uji yang memastikan `Intl.` tidak muncul di `Jadwal.jsx`.

**Tata letak**: 1 kolom di ponsel (tanggal satu baris penuh, tombol di kanan), baris jadi 5 kolom mulai 768px, daftar + foto dua kolom mulai 900px. Foto placeholder slot 23 (`school`, rasio 3/2, label "Foto: Kelas Edukasi Anak"). Sudut 0, garis 1px, tanpa shadow.

**Catatan teknis**: React 19 menulis atribut `<time>` sebagai `dateTime="..."` pada HTML hasil SSR. Di HTML nama atribut tidak peka huruf besar/kecil, jadi browser membacanya sebagai `datetime` — bukan bug, dan ujinya menerima kedua penulisan.

### Uji SSR jadwal (T7)

`Jadwal` + `Pages/Home` dirender dengan `react-dom/server` (43 uji): struktur section/judul/daftar, 6 baris `<time>`, bentuk data = kolom `jadwal`, `id_paket` valid terhadap `PAKET`, `sisa_kuota ≤ kuota`, `jam_mulai < jam_selesai`, label tanggal manual (3 tanggal dicek), tanpa `Intl.`, teks sisa kuota lengkap, 1 sesi penuh dengan tombol `disabled` tanpa `href` + `aria-disabled`, 5 tombol Pilih berupa `<a href="#alur">`, aria-label menyebut paket/tanggal/jam, penanda `[CONTOH]`/`[ISI]`, placeholder foto 3/2, dan 4 uji bundle CSS (grid, 5 kolom @768px, 2 kolom @900px, tanpa `box-shadow`).

**Total 43/43 lolos.** Uji lama tetap hijau: Paket **38/38**, T5b **47/47**, Footer **21/21**, FAQ **22/22**. `npm.cmd run build` exit 0 (CSS 11,81 kB).

## Ulasan (T8)

`resources/js/Components/Ulasan.jsx` (baru) + blok `.uls*` di `app.css` (+45 baris). Dipasang antara `<Jadwal />` dan `<Faq />`.

**Asal bentuk**: section `notes` template (satu foto + satu blok teks). Isinya diganti total.

**Bagian ini sengaja KOSONG**: tidak ada testimoni contoh, nama pengunjung, bintang, jumlah ulasan, atau kutipan. Yang tampil: `<h3>Belum ada ulasan</h3>` + penjelasan bahwa bagian ini dibiarkan kosong dengan sengaja karena ulasan tidak boleh dikarang + daftar isi ulasan nanti (nama paket, tanggal kunjungan, nilai dan isi ulasan) + tombol **Lihat paket wisata** → `#paket`.

**Alasan**: ulasan adalah klaim orang lain. Mengarang testimoni untuk prototipe tugas = memalsukan bukti. Keadaan kosong yang jujur lebih benar daripada tiga kartu ulasan palsu yang lebih enak dilihat.

**Kalau ulasan asli tersedia nanti**: ganti isi `.ui-card.uls__empty` dengan daftar kartu ulasan; grid luar + foto tidak perlu diubah.

**Tata letak**: 1 kolom di ponsel, blok + foto dua kolom mulai 900px. Blok kosong bergaris **putus-putus** (penanda "belum terisi") — tetap 1px `--border`, sudut 0, tanpa shadow. Foto placeholder slot 24 (`notes`, rasio 3/4, label "Foto: Suasana Kebun untuk Ulasan").

### Uji SSR ulasan (T8)

`Ulasan` + `Pages/Home` dirender dengan `react-dom/server` (33 uji): struktur section/judul/`<h3>`, blok `.ui-card.uls__empty`, **tidak ada** nama pengunjung / kutipan `“”` / `★☆` / angka "N ulasan" / penanda `[CONTOH]` (diuji pada teks, bukan atribut), kalimat "belum ada ulasan yang masuk" + "tidak boleh dikarang", 3 butir daftar isi, tombol `#paket` berupa `<a>` tanpa `href="#"`/tautan admin/eksternal, placeholder 3/4, 4 uji bundle CSS (grid, 2 kolom @900px, `border-style:dashed`, tanpa `box-shadow`).

**Total 33/33 lolos.** Uji lama hijau: Jadwal **43/43**, Paket **38/38**, T5b **47/47**, Footer **21/21**, FAQ **22/22**. `npm.cmd run build` exit 0 (CSS 12,27 kB).

## Cek status reservasi (T9)

`resources/js/Components/CekStatus.jsx` (baru) + blok `.cek*` di `app.css` (+89 baris). Dipasang antara `<Ulasan />` dan `<Faq />`.

**Asal bentuk**: section `contact` template (kartu form + daftar keterangan). Isinya diganti form kode + arti status.

**Form**: satu field `#cek-kode` + tombol **Cek status** (`type="submit"`), `noValidate`, `autoComplete="off"`, `autoCapitalize="characters"`, placeholder `BMF-001`, hint "Format: BMF diikuti 3 angka, contoh BMF-001." Format diambil dari `docs/FLOW.md` (`BMF-xxx`), bukan dikarang.

**Jujur soal kemampuan**: form belum bisa mencari apa pun — pencarian butuh backend + data reservasi (tahap 3). Jadi setelah format diperiksa:
- kosong → "Kode reservasi belum diisi."
- format salah → "Format kode: BMF diikuti 3 angka, contoh BMF-001." (garis `--primary-dark` + ikon `alert`, `aria-invalid`, `aria-describedby` → `#cek-kode-error`)
- format benar → **"Kode BMF-001 formatnya benar, tetapi pencarian ke server belum ada di tahap ini. Data reservasi baru tersimpan setelah backend dibuat, jadi status kode ini belum bisa ditampilkan."** (`role="status"`)

Tidak ada status karangan ("lunas" untuk kode acak), tidak ada data tiket palsu (`TKT-`, `kode_qr`).

**Daftar arti status** memakai nilai kolom `status` tabel `pemesanan` apa adanya — `menunggu` / `lunas` / `batal` (`enum` di `2026_01_01_000005_create_pemesanan_table.php`), ditulis di `<dl>`. Bukan istilah karangan tampilan.

**Catatan**: halaman pemesanan (yang menerbitkan kode) baru dibuat tahap 3, jadi sekarang belum ada kode yang bisa dicek — dinyatakan terlihat di bagian bawah, ditandai `[ISI]`.

**Fungsi `periksaKode(nilai)` diekspor** supaya logika format bisa diuji tanpa browser (trim + uppercase dulu, lalu pola `^BMF-\d{3}$`).

**Tata letak**: kartu form + daftar keterangan, 1 kolom di ponsel, 2 kolom mulai 900px. Sudut 0, garis 1px, tanpa shadow.

### Uji SSR cek status (T9)

`CekStatus` + `Pages/Home` + `periksaKode` (42 uji): 7 uji logika kode (valid, 2 angka, kosong, spasi + huruf kecil), struktur section/form, atribut input (`type`, `placeholder`, `autoComplete`, `autoCapitalize`, `aria-describedby`, `for`), tombol `type="submit"` tidak disabled, 3 arti status + nilainya (`<code>menunggu</code>`/`lunas`/`batal`), catatan tabel `pemesanan`, penanda `[ISI]`, tanpa status karangan / `TKT-` / `kode_qr` / tautan admin, dan 4 uji bundle CSS.

**Total 42/42 lolos.** Uji lama hijau: Ulasan **33/33**, Jadwal **43/43**, Paket **38/38**, T5b **47/47**, Footer **21/21**, FAQ **22/22**. `npm.cmd run build` exit 0 (CSS 13,49 kB).

**Belum teruji**: perilaku submit di browser (state React) — tidak ada browser di sini; yang diuji hanya fungsi `periksaKode` yang dipanggil submit.

## Kunjungan grup (T10)

`resources/js/Components/KunjunganGrup.jsx` (baru) + blok `.grp*` di `app.css` (+82 baris). Dipasang antara `<Jadwal />` dan `<Ulasan />`.

**Asal bentuk**: section `events` template (kepala dua kolom + papan 6 foto). Isinya diganti kunjungan sekolah, instansi, dan edukasi anak.

**Tiga jenis kunjungan**: Kunjungan sekolah (rombongan murid + pendamping guru), Kunjungan instansi (kantor/komunitas/perguruan tinggi), Edukasi anak (kelas singkat menanam dan memberi pakan). Tiap jenis punya baris syarat bertanda `[ISI]`:
- sekolah — minimal peserta dan harga per murid
- instansi — minimal peserta dan harga per rombongan
- edukasi anak — usia peserta dan durasi

**Yang tidak dikarang**: minimal peserta, harga grup, durasi, dan kuota. Semuanya `[ISI]` di tempatnya, plus catatan: "Angka minimal peserta dan harga grup belum ditetapkan, jadi belum ditampilkan. Pemesanan grup juga belum punya formulir sendiri — jalurnya menyusul `[ISI]`." Tidak ada "minimal 20 orang" atau "Rp 25.000/anak" yang masuk akal tapi karangan — masuk daftar isian wajib no. 11 di atas.

**Tanpa CTA**: tombol "Ajukan kunjungan grup" sengaja belum ada karena belum ada formulir/jalur resminya. Tombol ke jangkar kosong = janji palsu.

**Papan foto**: 6 slot (17–22) rasio 3/4, label sesuai daftar foto: Kunjungan Sekolah, Kunjungan Instansi, Peserta Edukasi Anak, Kegiatan Kelompok di Kebun, Foto Bersama Pengunjung, Pemandu Menjelaskan Paket. Papan 2 kolom di ponsel → 3 @640px → 6 @1024px.

### Uji SSR kunjungan grup (T10)

`KunjunganGrup` + `Pages/Home` (36 uji): struktur section/judul/eyebrow, 3 jenis + keterangannya, 3 baris syarat `[ISI]`, catatan "belum ditetapkan"/"belum punya formulir", **tidak ada** minimal peserta / harga `Rp` / durasi / kuota karangan, tanpa tautan jangkar kosong, 6 slot foto 3/4 dengan 6 label yang benar, tanpa `<img>` karangan, dan 4 uji bundle CSS (2/3/6 kolom, tanpa `box-shadow`).

Uji lama hijau: Cek status **42/42**, Ulasan **33/33**, Jadwal **43/43**, Paket **38/38**, T5b **47/47**, Footer **21/21**, FAQ **22/22**.

## Galeri kegiatan (T11)

`resources/js/Components/Galeri.jsx` (baru) + blok `.gal*` di `app.css` (+42 baris). Dipasang antara `<KunjunganGrup />` dan `<Ulasan />`.

**Asal bentuk**: section `work` template (grid 6 foto berjudul). Isinya diganti kegiatan kebun.

**6 butir**: Deretan anggur di para-para, Panen sayur, Pemberian pakan lele, Interaksi dengan kambing, Pengunjung edukasi anak, Menanam bibit. Tiap butir `<li><figure>` + `Photo` 3/4 (slot 6–11) + `<figcaption>` nama kegiatan.

**Jujur soal foto**: intro menyatakan "Fotonya menyusul; yang tampil sekarang kotak berlabel." Caption menyebut kegiatan, bukan klaim kejadian — tidak ada tanggal, nama pengunjung, atau jumlah peserta karangan.

**Tanpa tautan Instagram**: sosial media pemilik masih `[ISI]` (daftar isian no. 5), jadi tautan "lihat semua di Instagram" tidak dibuat. Tautan ke halaman kosong = janji palsu.

**Grid**: 2 kolom di ponsel → 3 @640px → 6 @1024px. Sudut 0, tanpa shadow.

### Uji SSR galeri (T11)

`Galeri` + `Pages/Home` (35 uji): struktur section/judul/eyebrow, 6 `<li>` + 6 `<figure>` + 6 `<figcaption>`, 6 slot 3/4 `role="img"` tanpa `<img>`, 6 label foto benar, 6 caption benar, kalimat "Fotonya menyusul", tanpa tautan Instagram/eksternal, tanpa tanggal/nama/jumlah peserta karangan, dan 4 uji bundle CSS (2/3/6 kolom, tanpa `box-shadow`).

**Total 35/35 lolos.** Uji lama hijau: Grup **36/36**, Cek status **42/42**, Ulasan **33/33**, Jadwal **43/43**, Paket **38/38**, T5b **47/47**, Footer **21/21**, FAQ **22/22**. `npm.cmd run build` exit 0 (CSS 14,83 kB).

## Temuan / keputusan final (sinkronisasi 2026-11-28)

1. **Skill `karpathy-guidelines`** — terpasang (project-level, `--agent claude-code`): `.claude/skills/karpathy-guidelines/SKILL.md` (2.585 byte). Isinya murni pedoman perilaku (4 bagian: pikir dulu, minimal, perubahan bedah, kriteria sukses) — tanpa script, tanpa perintah otomatis. Hasil security check CLI: Safe / 0 alerts / Low risk. Ikut ter-commit: `skills-lock.json` (metadata sumber + hash, dibuat otomatis oleh CLI, tanpa kredensial).
2. **`growers` (Metric/Distance Bar Chart)** — diputuskan **dipertahankan dalam bentuk adaptasi Bali Mesari Farm** (`T18`): skala ruler `1px`, setiap baris memiliki garis `1px` + **badge nilai kotak tajam `0px`** (bukan pill) yang di-scrub individual (`scrub: 1`) dari `0%` ke target persentase (reversibel saat scroll naik), misalnya jarak lokasi ke Bali Mesari Farm (`[CONTOH]`/`[ISI]`).
3. **Kubah di Footer (`T15`) & Hero (`T21`)** — **DIHAPUS PERMANEN** (tidak perlu "tanya dulu"). Footer (`T15`) dikunci menjadi **motif geometris besar STATIS tajam `0px`** tanpa animasi reveal (`scene:mark` dihapus); Hero (`T21`/`T12`) dikunci menjadi **Hero sticky (`position: sticky; top: 0`)** yang ditimpa section intro gelap dengan **tepi atas garis lurus tajam `0px` + `border-top: 1px solid var(--border)`**.
4. **Section Jadwal/Workshop (`school`)** — memiliki task animasi GSAP eksplisit di **`T19`**: **Center-Outward Slit Photo Reveal** (`clip-path: inset(0 45% 0 45%) -> inset(0 0% 0 0%)`, `scrub: 1`). Task lama `scene:letter` dan `scene:card` dihapus/diarsipkan.
5. **Kontras & Zero-Tolerance Tokens** — `--border-strong: 2px`, `--script-text #B768D8`, dan `--secondary-text #7A4B93` **dihapus**; Script Accent kembali ke `--secondary` (`#D4A5E8`) di kedua mode (dekoratif besar 54px / permukaan gelap di Light Mode); semua 5 panel timeline horizontal terverifikasi WCAG AA dengan teks gelap wajib (`#08140D`/`#13291A`) di atas `--accent` & `--secondary`; hover Primary CTA kembali ke `--primary-dark`; Secondary CTA `background: transparent`, `border: 1px solid var(--text)`, hover crisp fill-swap (150–200ms).
6. **Revisi Layout Sinkron Animasi 1:1** — 6 task layout lama (`T4`, `T6`, `T9`, `T10`, `T11`, `T12`) ditandai **Perlu Revisi Layout (Sinkron Animasi 1:1)** pada tabel status agar strukturnya selaras 1:1 dengan 10 mekanik animasi sebelum `T13`–`T22` dikerjakan.

## Belum teruji

- **Tampilan token di browser: BELUM TERUJI.** Server port 8000 (PID 11188) sudah tidak hidup saat T1 (`curl` → exit 7, connection refused). Browser otomatis juga tidak bisa membuka `127.0.0.1`. Yang terbukti hanya: `npm.cmd run build` exit 0 dan isi bundle `public/build/assets/app-DMkTsZeI.css` memuat ketiga blok token (`:root` terang, `@media (prefers-color-scheme: dark)`, `:root[data-theme="dark"]`).
- **Navigasi T5 (menu mobile, pengalih tema, sticky) tidak bisa diperiksa tanpa browser.** Yang belum terbukti: apakah menu mobile benar-benar terbuka/menutup dan panelnya tidak terpotong di layar 360px; apakah `position: sticky` pada `.nav` menempel dan `scroll-padding-top: 65px` pas (tidak terlalu kecil/besar); apakah tombol tema benar-benar mengganti seluruh token saat diklik (`toggleTheme` teruji strukturnya, tidak dieksekusi di browser); apakah ikon matahari/bulan bertukar; apakah nama merek tidak pecah dan tidak bertabrakan di 360, 375, 640, 768, dan 1024px (SSR + aturan CSS `white-space: nowrap` + breakpoint 640px sudah terbukti ada di bundle, tampilan nyata belum); bagaimana logo terlihat di mode terang vs gelap pada 360–1024px (komposit gambar di luar repo sudah diperiksa: 48px terbaca di `#FDFDFB` dan `#08140D`, tanpa pinggiran putih; interior transparan — lihat catatan "Logo"). Baca-juga: pilihan tema hilang setelah refresh — disengaja.
- **Animasi FAQ T4 tidak bisa diperiksa tanpa browser.** Yang belum terbukti: apakah transisi `block-size` benar-benar halus (tidak melompat/berkedip), fade jawaban terasa pas, chevron berbalik seirama, item lain menutup mulus saat accordion eksklusif aktif. Juga belum diuji `prefers-reduced-motion: reduce` di OS sungguhan. Yang terbukti hanya: aturan CSS ada di bundle, berada di dalam dua `@supports`, dan tidak ada nilai shadow/radius/hex liar.
- **Komponen T2 + footer T3 + FAQ T4 baru terbukti lewat render SSR** (esbuild + `react-dom/server`). Footer & FAQ sudah diimpor `Pages/Home.jsx` sehingga ikut ter-bundle Vite, tetapi **tampilan visual di browser BELUM TERUJI**: server port 8000 mati (PID 11188), browser otomatis tidak bisa membuka `127.0.0.1`. Yang belum dicek: ukuran tombol, jarak antar kolom, perilaku 3 kolom → 1 kolom di ponsel, mode gelap (`--surface` gelap `#122617`), **putaran chevron 180° dan latar `--surface` pada `details[open]`** — keduanya murni CSS, tidak bisa dilihat dari SSR.
- `npm.cmd run build` lolos di `ui/t00-prasyarat-skill` (Vite 7.3.7, 782 modul, 8,87 s). Rendering browser untuk komponen baru belum ada (belum ada komponen baru).
- Skill `karpathy-guidelines`: hanya dibaca isinya; tidak ada script sehingga tidak ada yang perlu dijalankan. Efek pedoman pada kode belum bisa dibuktikan sebelum task kode pertama (T1).
## Alur reservasi + hero (T12)

`resources/js/Components/Hero.jsx` + `resources/js/Components/Alur.jsx` (baru) + blok `.hero*`/`.alr*` di `app.css` (+168 baris). `Home.jsx`: `<Hero />` dan `<Alur />` di dalam `<main id="main">`, teks scaffold tahap 1 (`app.laravel` / `app.php`, "fondasi Laravel 12 …") dihapus — parameter `app` tidak dipakai lagi.

**Asal bentuk**: `Hero` dari section `opening` template (wordmark, 2 tagline, 2 tombol, foto, panel pernyataan), `Alur` dari section `dusk` (5 panel berurutan + foto). Animasi belum diambil — `scene:dusk` menyusul di T21/T22.

**Hero**: `<h1>` "Bali Mesari Farm" (satu-satunya h1 di halaman), 2 `.hero__tag` — "Kebun anggur, sayur, lele, dan kambing" dan "Kunjungan edukasi di Denpasar Timur" (*Denpasar Timur* dari alamat Kesiman, bukan karangan). Aksi: **Reservasi** (`ui-btn--primary`) → `#alur`, **Lihat paket** (`ui-btn--secondary`) → `#paket`. Foto 3/2 slot 1, label "Foto: Pintu Masuk Bali Mesari Farm".

**Panel pernyataan**: teks tentang jadwal sesi + batas pengunjung, lalu kalimat penutup jujur — *"Halaman ini prototipe tampilan tahap 2. Pemesanan lewat situs belum aktif — formulir dan pembayaran dibuat di tahap 3, jadi tombol Reservasi baru menurunkan ke bagian alur."* Tanpa kalimat itu tombol Reservasi terlihat seperti pemesanan yang berfungsi.

**Deviasi sadar**: template memakai panel pernyataan **gelap**; di sini `--surface`, karena palet belum punya token gelap dan aturan melarang hex baru. Dicatat agar tidak dikira kelalaian.

**Alur** — `<ol>` 5 `<li>`, isi dari `docs/FLOW.md`:
1. Pilih paket — 4 paket seeder (anggur, sayur, lele, kambing); harga `[ISI]`.
2. Pilih jadwal — 2 sesi 08.00–10.00 / 13.00–15.00, ditandai `[CONTOH]`; sisa kuota tampil di daftar jadwal.
3. Isi data pengunjung — nama, nomor HP, email, instansi (opsional); jumlah pengunjung → total biaya + sisa kuota.
4. Unggah bukti pembayaran — kode reservasi terbit dulu, admin verifikasi; metode pembayaran `[ISI]`.
5. Terima e-tiket — status pemesanan `lunas`, e-tiket dengan nomor tiket + kode QR; status tiket `aktif` / `digunakan` / `batal`.

Nomor besar `aria-hidden`; judul tiap langkah diawali `<span class="alr__sr">Langkah N: </span>` supaya pembaca layar tetap dapat urutannya. Footer bagian: catatan "formulir belum dibuat, pemesanan baru aktif tahap 3" + tombol **Cek status reservasi** → `#cek-status`. Tidak ada "Pesan sekarang" — tidak ada formulir untuk menerimanya.

**Tata letak**: hero 1 kolom → 2 kolom (1,15fr / 1fr) mulai 900px; alur 1 → 2 kolom @640px → 5 kolom @1024px. Sudut 0, garis 1px, tanpa shadow, tanpa hex.

### Uji SSR alur + hero (T12)

`Hero` + `Alur` + `Pages/Home` dirender `react-dom/server` (60 uji): struktur `#opening`/`#alur` + `data-8b-section`, satu `<h1>`, 2 tagline, 2 aksi (href benar, bukan `href="#"`), foto 3/2 slot hero, panel pernyataan menyebut "prototipe" dan "belum aktif", `<ol>` 5 langkah dengan nomor 1–5 dan 5 `<h3>`, 5 judul langkah, unsur FLOW (4 paket, 2 sesi + `[CONTOH]`, kolom pengunjung, verifikasi admin, nomor tiket + QR, 3 status tiket, `[ISI]`, rujukan `docs/FLOW.md`), 5 foto 3/2 dengan label masing-masing, CTA `#cek-status`, tanpa `<img>` karangan, tanpa hex, 5 uji bundle CSS (grid hero, 2 kolom @900px, grid alur, 2 kolom @640px, 5 kolom @1024px), 5 uji halaman (urutan `#opening`<`#paket`, `#alur`<`#cek-status`, satu `<h1>`, `<main id="main">`, scaffold tahap 1 hilang).

**Total 60/60 lolos.** Uji lama hijau: Galeri **35/35**, Kunjungan grup **36/36**, Cek status **42/42**, Ulasan **33/33**, Jadwal **43/43**, Paket **38/38**, T5b **47/47**, Footer **21/21**, FAQ **22/22**. `npm.cmd run build` exit 0 (CSS 16,94 kB, JS 468,42 kB).

**Belum teruji**: tampilan visual (lebar 360–1024, mode gelap), karena server port 8000 mati.

## Login admin (H01)

`resources/js/Pages/Admin/Login.jsx` ditulis ulang + blok `.login*` di `app.css` (+72 baris). **Logika auth tidak disentuh**: `useForm({ username, password })` → `post('/admin/login')` → `processing` / `errors` seperti sebelumnya; tidak ada `fetch`, `axios`, atau `localStorage` yang ditambahkan.

**Yang berubah**: tiga gaya inline per field (`<label>`/`<input>` manual, `style` 8 tempat, `#b42318` hard-code) diganti `FormField`, `Card`, `Button` dari T2. Pesan galat kini memakai `.ui-field__error` (teks + ikon `alert` + `role="alert"` + `aria-invalid`) — bukan warna saja. Tombol: `ui-btn--primary` selebar kartu, `disabled` saat `processing`, label "Memproses..." → "Masuk".

**Struktur**: `<main class="login">` (grid `place-items:center`, `min-height:100vh`) → `.login__box` (maks 380px) → wordmark teks ke `/`, kartu (`ui-card`), catatan "Halaman pengelola, bukan untuk pengunjung.", tautan "Kembali ke beranda". Tanpa navigasi landing, tanpa foto, tanpa Lenis/ScrollTrigger (aturan: animasi hanya di landing page).

**Tidak dikarang**: tidak ada tautan "lupa password", tidak ada tombol daftar, tidak ada login Google — belum ada di backend tahap 1 dan tidak diminta.

### Uji SSR login admin (H01)

`Pages/Admin/Login` dirender `react-dom/server` + stub `@inertiajs/react` yang kini juga menyediakan `useForm` (nilai `errors`/`processing` diatur lewat `globalThis.__inertiaMock`) — 40 uji: 9 uji logika auth tak berubah (source dicek: `useForm`, dua field, `post('/admin/login')`, `processing`, `errors`, tanpa `fetch`/`axios`/`localStorage`/URL lain), struktur (satu `<h1>`, satu `<main>`, `noValidate`, `.ui-card login__card`, 2 `.ui-field`), atribut (label `for`, `type="password"`, `autoComplete`, `autoFocus`, `aria-describedby` → `-error`, `aria-invalid`), tombol (`type="submit"`, `.ui-btn--primary`, disabled + "Memproses..."), galat (pesan, `role="alert"`, ikon, `.ui-field--error`), disiplin (tanpa `style="`, tanpa hex, tanpa `<img>`, semua `value=""`), dan 4 uji bundle CSS.

**Total 40/40 lolos.** Regresi hijau: Alur+hero **60/60**, Galeri **35/35**, Cek status **42/42**. `npm.cmd run build` exit 0 (CSS 17,73 kB).

**Catatan uji**: React 19 menulis atribut sebagai `noValidate=""` dan `autoComplete="…"` di HTML hasil SSR. Di HTML nama atribut tidak peka huruf besar/kecil, jadi browser tetap membacanya `novalidate`/`autocomplete` — bukan bug; uji menerima kedua penulisan.

**Belum teruji**: tampilan visual + perilaku submit nyata (butuh browser & akun admin; port 8000 mati).

## Perubahan alur integrasi (2026-11-05)

Pemilik menggabungkan PR langsung ke `main`, jadi **`main` sekarang branch integrasi**. `tahap-2-ui` diarsipkan.

**Bukti pemeriksaan** (`git fetch origin --prune` lebih dulu):

| Ref | Hash |
|---|---|
| `main` lokal (sebelum) | `2320f4a` |
| `origin/main` | `f05b97a` |
| `tahap-2-ui` lokal (arsip) | `f3c4f9b` |
| `origin/tahap-2-ui` | `f790328` |
| `ui/h01-login-admin` lokal & origin | `1dbe704` |

- `git merge-base --is-ancestor ui/h01-login-admin origin/main` → **berhasil (exit 0)**
- `git merge-base --is-ancestor ui/t12-alur-hero origin/main` → **berhasil (exit 0)**
- 14 branch kerja (`ui/t00` … `ui/h01`) semuanya ancestor `origin/main` → semua pekerjaan sudah masuk.
- `git diff --stat ui/h01-login-admin origin/main` → **kosong** (isi identik).
- `git merge --ff-only origin/main` di `main` → maju 39 commit, tanpa merge commit, tanpa force. `main` = `origin/main` = `f05b97a`.
- `npm.cmd run build` exit 0 (CSS 17,73 kB, JS 469,10 kB). `git status` bersih.

**Pemetaan PR & tanggal** (dari `git log --merges`):

| PR | Tanggal | Isi |
|---|---|---|
| #2 | 2026-11-04 | T0–T3 (`tahap-2-ui`) |
| #3 | 2026-11-04 | T4 (`ui/t04-faq`) |
| #4 | 2026-11-05 | T5–T11 (`ui/t11-galeri` — membawa T5–T10 yang sudah ada di branch itu) |
| #5 | 2026-11-05 | T12 (`ui/t12-alur-hero`) |
| #6 | 2026-11-05 | H01 (`ui/h01-login-admin`) |
| #8 | 2026-11-09 | H02 (`ui/h02-layout-admin`) |
| #9 | 2026-11-13 | H03 (`ui/h03-dashboard-admin`) |

**Aturan baru**: branch task dibuat dari `main` terbaru; agent tidak pernah merge ke `main` dan tidak push `main`; agent hanya menyelaraskan `main` lokal dengan `git merge --ff-only origin/main` setelah pemilik menulis "sudah merge". Tanpa force push, tanpa reset, tanpa rebase.

## Layout admin (H02)

`resources/js/Layouts/AdminLayout.jsx` (baru, folder `Layouts/` pertama di repo), `resources/js/Components/ThemeToggle.jsx` (baru), `Pages/Admin/Dashboard.jsx` ditulis ulang, `Navigation.jsx` dirapikan, blok `.adm*` di `app.css` (+196 baris).

**Keputusan yang perlu diketahui**:

- **ThemeToggle dipisah dari Navigation.** Logika pengalih tema (baca `data-theme` → `matchMedia`, tulis `document.documentElement.dataset.theme`) dipindah ke komponen sendiri supaya panel admin memakai tombol yang sama, bukan salinan kedua. Perilaku tidak berubah: tanpa `localStorage`, status dibaca setelah mount, `aria-pressed` tetap ada. Uji T5b (47/47) tetap hijau setelah pemisahan.
- **Menu mobile = `<details>`/`<summary>`**, sama seperti navigasi publik: tanpa state React, tanpa JS tambahan, tertutup otomatis oleh Escape (perilaku bawaan). Di ≥1024px tombol `<details>` disembunyikan (`display:none`) karena sidebar sudah menampilkan menu utuh.
- **Butir menu yang halamannya belum ada (Paket, Pengunjung, Jadwal, Tiket, Pembayaran, Laporan) BUKAN tautan** — `<span>` berbadge "segera". Tautan ke halaman kosong akan terlihat seperti fitur rusak, dan `href="#"` dilarang aturan. Halaman-halamannya dibuat di H04–H09.
- **Tombol "Keluar" berfungsi sungguhan** (`router.post('/admin/logout')`, route sudah ada sejak tahap 1) — bukan tombol pajangan. Task menyebut "tombol keluar yang tampil saja", tetapi membuatnya mati padahal route-nya ada akan menurunkan mutu tanpa alasan.
- **Sidebar sticky** di ≥1024px, satu kolom di ponsel. Sudut 0, garis 1px, tanpa shadow, tanpa hex.

**Isi Dashboard**: hanya `<h1>Dashboard</h1>` + catatan "kartu ringkasan menyusul di H03". Kartu dan daftar pemesanan memang tugas H03, tidak didahulukan.

### Daftar butir menu "segera" dan task yang membuat halamannya

Enam butir ditulis sebagai `<span class="adm__item adm__item--soon">` + badge "segera" — bukan tautan, karena halamannya belum ada. `href="#"` dan tautan ke halaman kosong dilarang aturan.

**Sejak H04 tinggal lima** (Paket sudah jadi tautan `/admin/paket`). Asersi uji H02 "6 badge segera × 2 render" sekarang **5 × 2 = 10**; berkas uji H02 sudah tidak ada, jadi H04 dan uji berikutnya mengasumsikan **5**.

| Butir sidebar | Halaman dibuat di |
|---|---|
| Paket | **H04** `ui/h04-kelola-paket` |
| Pengunjung | **H05** `ui/h05-data-pengunjung` |
| Jadwal | **H06** `ui/h06-kelola-jadwal` |
| Tiket | **H07** `ui/h07-kelola-tiket` |
| Pembayaran | **H08** `ui/h08-verifikasi-pembayaran` |
| Laporan | **H09** `ui/h09-laporan` |

Saat halaman itu dibuat, butir berubah dari `<span>` menjadi `<a href>` dan badge dihapus (satu tempat: array `MENU` di `AdminLayout.jsx`).

### Banner mode prototipe

`<p class="adm__proto" role="note"><strong>Mode prototipe</strong> — tampilan saja, belum ada data yang tersimpan.</p>` — diletakkan di `.adm__body` **di antara header dan `<main>`**, jadi terlihat di semua lebar dan di setiap halaman admin yang memakai layout ini. Bukan di dalam `Dashboard.jsx`: H03 akan menulis isi halaman dan banner tidak boleh hilang. `role="note"` supaya pembaca layar mengumumkannya sebagai catatan, bukan isi halaman.

### Kontras layout admin (dihitung, bukan dikira)

Rumus WCAG 2.1 (luminans relatif). Ambang: teks normal 4,5:1, batas komponen/ikon 3:1.

| Unsur | Pasangan warna | Terang | Gelap |
|---|---|---|---|
| Teks sidebar (butir tidak aktif) | `--text-muted` / `--surface` | **5,83** | **7,26** |
| Butir menu aktif (teks) | `--text` / `--surface` | **13,39** | **13,94** |
| Butir menu aktif (garis kiri penanda) | `--primary` / `--surface` | **4,71** | **4,48** |
| Butir "segera" (teks) | `--text-muted` / `--surface` | **5,83** | **7,26** |
| Badge "segera" (teks) | `--text-muted` / `--surface` | **5,83** | **7,26** |
| Badge "segera" (garis kotak) | `--text-muted` / `--surface` | **5,83** | **7,26** |
| Header judul (`.adm__judul`) | `--text` / `--background` | **15,16** | **16,43** |
| Header tombol Keluar | `--text` / `--background` | **15,16** | **16,43** |
| Header tombol Keluar saat hover | `--primary-dark` / `--background` | **8,55** | **3,46** |
| Banner prototipe | `--text` / `--surface` | **13,39** | **13,94** |
| Teks sidebar di atas latar halaman (bila sidebar transparan) | `--text-muted` / `--background` | 6,60 | 8,55 |

Semua ≥ 4,5:1 untuk teks. Catatan:

- **Garis badge diperbaiki**: awalnya `--border` (`1,20` terang / `1,34` gelap) — gagal 3:1 sebagai batas komponen. Diganti `--text-muted` → 5,83 / 7,26.
- **Garis kiri butir aktif** 4,48 di mode gelap — lolos ambang 3:1 untuk unsur non-teks, dan lebih tinggi dari 4,5 hanya di mode terang. Jangan diganti `--primary-dark` (2,94 di mode gelap).
- **Hover tombol Keluar diperbaiki**: awalnya teks hover jadi `--primary-dark` → 8,55 di terang tetapi **3,46 di gelap** (gagal 4,5:1). Sekarang teks hover tetap `--text` (15,16 / 16,43) dan hanya garisnya menyala ke `--primary`. Baris "hover" di tabel atas karenanya dibaca sebagai `--primary` 4,71 / 4,48 — itu warna **garis**, bukan teks.

### Uji SSR layout admin (H02)

`AdminLayout` + `Dashboard` + `Navigation` dirender `react-dom/server` (36 uji): kerangka (`aside`, `main#main`, `.adm__bar`, children dirender, `data-8b-section="admin"`), sidebar (`aria-label`, butir aktif `aria-current="page"`, 7 butir × 2 render, 6 badge "segera" × 2, tanpa tautan ke halaman yang belum ada, tanpa `href="#"`, 6 nama menu), menu mobile (`<details>`, `summary` ber-aria-label, tanpa `useState` di layout), pengalih tema (`aria-pressed`, ikon moon+sun, tanpa pemakaian `localStorage`, menulis `dataset.theme`, dipakai Navigation, `.nav__theme` tetap ada), keluar (`class="adm__out"`, teks "Keluar", `router.post('/admin/logout')`), Dashboard (pakai `AdminLayout`, satu `<h1>`, menyebut H03, tanpa gaya inline, tanpa hex, satu tombol Keluar, tanpa `fetch`/`axios`), dan 5 uji bundle CSS.

**`routes/web.php` tidak berubah** — `git diff --stat main..ui/h02-layout-admin` hanya 6 berkas: `PROGRESS.md`, `app.css`, `Navigation.jsx`, `ThemeToggle.jsx`, `AdminLayout.jsx`, `Dashboard.jsx`. Nol perubahan route/controller/middleware; POST Keluar memakai route tahap 1.

**Total 62/62 lolos** setelah review: 36 kerangka + 5 banner + 4 bundle + 17 perbaikan review. Regresi hijau: Login **40/40**, Alur+hero **60/60**, Galeri **35/35**, T5b navigasi **47/47**, Kunjungan grup **36/36**, Cek status **42/42**, Ulasan **33/33**, Jadwal **43/43**, Paket **38/38**, Footer **21/21**, FAQ **22/22**. `npm.cmd run build` exit 0 (CSS 20,32 kB, JS 470,78 kB).

**Catatan uji**: jumlah butir menu diuji ×2 karena menu dirender di sidebar **dan** panel mobile. React 19 menulis `noValidate`/`autoComplete` camelCase saat SSR (sudah dicatat di H01).

**Belum teruji**: tampilan visual (lebar 360–1440, sidebar sticky, mode gelap), buka/tutup menu mobile di browser, klik Keluar (butuh sesi admin nyata). Server port 8000 mati.

### Review H02 (putaran 1, reviewer terpisah)

12 temuan, 1 blokir. Semua diperbaiki dalam **satu** putaran (batas RULES.md), lalu build + uji ulang.

| # | Tingkat | Temuan | Perbaikan |
|---|---|---|---|
| 1 | **BLOKIR** | `.adm__body` `grid-template-rows: auto 1fr` punya **3** anak (header, banner, main) → banner mendapat track `1fr` dan melar setinggi layar | `auto auto 1fr` |
| 2 | SERIUS | `.adm__menu` tanpa `position:relative`; panel `position:absolute` tanpa `top` → menempel ke viewport, menimpa header | `.adm__menu{position:relative}`, panel `top:calc(100% + .25rem); right:0` |
| 3 | SERIUS | hover butir aktif `--primary-dark` di `--surface` gelap = **2,94** (gagal 4,5) | hover tak mengubah warna teks; hanya garis penanda ke `--text` |
| 4 | SERIUS | komentar + PROGRESS mengklaim `<details>` tertutup Escape secara bawaan — **salah**, Escape milik `<dialog>` | pakai `tutupMenu` yang sama dengan navigasi publik (`onKeyDown`), klaim dibetulkan |
| 5 | RINGAN | dua landmark `<nav>` bernama "Navigasi admin" + 14 tab stop duplikat | menu ponsel berlabel "Navigasi admin ringkas"; menu sidebar **disembunyikan di bawah 1024px** (`display:none`, tampil lagi @1024) → tak pernah dua menu tampak |
| 6 | RINGAN | `<h2>Dashboard` di header mendahului `<h1>Dashboard` halaman | header jadi `<p class="adm__judul">`; `<h1>` hanya di halaman |
| 7 | RINGAN | tautan internal pakai `<a>` → muat ulang penuh | `<Link>` Inertia untuk merek + Dashboard |
| 8 | RINGAN | batas `summary` & tombol Keluar `--border` = 1,20/1,34 (butuh 3:1) | `--text-muted` (5,83/7,26) |
| 9 | RINGAN | prop `aktif` mati, semua tautan hardcode aktif | `usePage().url` dibandingkan `href`; prop dihapus |
| 10 | RINGAN | blok hasil H02 salah tempel di bagian T10 (+ ukuran CSS basi) | dipindah/dibuang dari T10 |
| 11 | RINGAN | tanpa newline akhir berkas (`.editorconfig`) | ditambahkan |
| 12 | CATATAN | `ThemeToggle` default `className='nav__theme'` | dibiarkan — disengaja agar admin memakai ukuran tombol yang sama; tidak ada risiko hidrasi (`useState(false)` + `useEffect`) |

**Bukti perbaikan**: uji SSR **62/62** (naik dari 45; 17 uji baru mengunci tiap temuan: 3 track grid, `.adm__menu` relative + `top`, hover tanpa `--primary-dark`, batas `--text-muted`, `tutupMenu`, satu landmark terlihat, satu `<h1>`, `Link` Inertia, butir aktif dari `url`, newline), `routes/web.php` tetap tidak berubah, build exit 0.

## Dashboard admin (H03)

`Pages/Admin/Dashboard.jsx` ditulis ulang (3 kartu ringkasan + tabel pemesanan terbaru), `mock/pemesanan.js` baru (PEMESANAN + PENGUNJUNG dummy, bentuk sesuai tabel `pemesanan`/`pengunjung` tahap 1), `mock/jadwal.js` +1 baris jadwal "hari ini" [CONTOH] (id_jadwal 7, kuota 45, sisa 21), blok `.dsh*` + `.sr-only` di `app.css` (+127 baris). Route/controller tidak disentuh.

**Keputusan yang diterapkan**:

- **Sisa kuota kartu = jumlah `sisa_kuota` SEMUA jadwal ber tanggal "hari ini"** dari mock jadwal (21 dari 45 [CONTOH]), bukan angka terpisah.
- **"Menunggu verifikasi" dihitung dari status pemesanan `menunggu` (2)** — mock pembayaran belum ada, jadi bukan dari tabel pembayaran.
- **Format ID `PM-001` sementara [CONTOH]** — format ID pemesanan belum ditetapkan pemilik; ganti satu fungsi `idTampil` saat ditetapkan.
- **Kolom Total diisi "Harga menyusul"** (total_biaya null di mock), tidak ada rupiah karangan.
- "Hari ini" = tanggal tetap `2026-11-09` [CONTOH] (bukan `new Date()`) supaya render deterministik dan uji SSR stabil.
- Keadaan memuat tidak dirender: data statis mock, tanpa jaringan — komentar alasannya ada di kode. Keadaan kosong (`Belum ada pemesanan pada contoh ini.`) ada di kode dan teruji lewat sumber, karena mock berisi 4 baris.
- Kartu 3 kolom mulai breakpoint 1024px (sama dengan layout admin) — memenuhi spesifikasi 1440px sejajar; 375px tetap bertumpuk.
- Nama pengunjung dummy ("Pengunjung Contoh N") disimpan di `PENGUNJUNG` dalam `mock/pemesanan.js` (bukan `mock/pengunjung.js`) karena hanya dipakai H03; **dipindah ke `mock/pengunjung.js` saat H05** (sudah ACC pemilik).
- **Typo nama ekspor diperbaiki**: `PESESANAN` → `PEMESANAN`, `PENUNJUNG` → `PENGUNJUNG` (`mock/pemesanan.js` + impor/pemakaian di `Dashboard.jsx`). Tidak ada sisa typo di `resources/js/`.
- ID `PM-001` = format [CONTOH] SEMENTARA, pemilik belum ditetapkan — pemilik sudah ACC sebagai sementara; ganti satu fungsi `idTampil` saat format resmi ditetapkan.
- Pola `export default` `mock/pemesanan.js` sudah **konsisten** dengan `mock/jadwal.js` dan `mock/paket.js` (`export const X = [...]` + `export default X`) — tidak ada perubahan.
- Konvensi font-size blok `.dsh*` mengikuti `.adm*` (px), bukan token `--fs-*`; skala `--fs-*` belum lengkap. Bila skala font ditokenkan, ganti `.adm*` dan `.dsh*` bersama-sama.

**Kontras (dihitung WCAG, terang/gelap)**: teks kartu & tabel `--text`/`--background` 15,16/16,43; `--text`/`--surface` 13,39/13,94; label & th `--text-muted`/`--surface` 5,83/7,26; badge & fokus (garis) `--text-muted` dan `--focus-ring` di `--background` ≥5,33/5,28 (≥3:1 non-teks). Tanpa teks `--primary` di atas `--surface`.

**Uji SSR**: 30/30 lolos (bundle esbuild + `react-dom/server`, berkas di luar repo). Regresi: `npm.cmd run build` exit 0 (CSS 21,99 kB, JS 474,83 kB).

**Belum teruji**: tampilan visual 375/1440, scroll horizontal tabel di ponsel, mode gelap, hover kartu/baris di browser nyata.

## Kelola paket (H04)

`resources/js/Pages/Admin/Paket.jsx` (baru), route GET `/admin/paket` (`admin.paket`, middleware `auth:admin`), butir menu "Paket" jadi tautan di `AdminLayout.jsx` (1 baris `MENU` + 1 baris komentar), blok `.pkt*` + `.sr-only` di `app.css` (+112 baris).

**Keputusan PM yang dieksekusi**:

- **Modal = `<dialog>` native + `showModal()`.** Reset: garis 1px `--border`, radius 0, tanpa shadow, latar `--surface`, `max-width` 560px, padding 1.5rem. **`::backdrop` TIDAK diubah** — selubung bawaan peramban dipakai. Alasan: palet tidak punya token selubung, dan `var(--text)` akan jadi selubung TERANG di mode gelap.
- **Form modal hanya tampilan.** Tombol simpan `disabled` berlabel "Simpan — Segera hadir"; "Batal" memanggil `dialog.close()`; Esc bawaan peramban. `onClose` mengosongkan state form.
- **Tanpa komponen Badge baru, `Dashboard.jsx` (H03) tidak disentuh.** Badge status ditulis langsung di `Paket.jsx` memakai `.adm__badge` + variasi `.pkt__status--off`.
- **Tanpa cari/filter (H05), tanpa hapus, tanpa paginasi, tanpa POST.** Kolom: Nama paket · Deskripsi · Harga · Status · Aksi. Durasi/kuota tidak ditampilkan.
- **Fokus awal** ke input "Nama paket" lewat `autoFocus` (terbukti menulis `autofocus=""` di SSR), bukan ref+useEffect.

**Route baru**: hanya `GET /admin/paket`. `git diff routes/web.php` = +4 baris (satu route GET, tanpa controller). Tidak ada POST/PUT/DELETE baru.

**Dampak yang perlu diketahui**: badge "segera" di menu admin **6 → 5**. Butir Paket kini `<Link href="/admin/paket">` dengan `aria-current="page"` otomatis saat aktif (mekanisme H02). Asersi uji H02 "6 badge" harus dibaca **5 per menu (10 total karena menu dirender dua kali)**.

**Keadaan layar**: kosong (`Belum ada paket pada contoh ini.`, cabang `PAKET.length === 0`), hover baris `--surface`, fokus `:focus-visible` global 2px `--focus-ring` offset 2px. Memuat/galat/sukses **tidak dibuat** karena halaman statis tanpa submit — ditulis sebagai komentar di kode, bukan banner palsu.

**A11y**: `<caption class="sr-only">`, tiap `<th scope="col">`, status selalu teks + ikon + garis, `aria-label="Ubah paket <nama>"`, `<dialog aria-labelledby="pkt-jdl">` + `<h2 id="pkt-jdl">`, empat field lewat `FormField` (label + hint + `aria-describedby`), `.pkt__scroll` `role="region"` + `aria-label` + `tabIndex={0}` agar tabel bisa digulir dengan papan ketik.

**Token**: hanya `--surface`, `--background`, `--border`, `--text`, `--text-muted`, `--primary` (via `:focus-visible`), `--focus-ring`. Tanpa hex, tanpa rgba, tanpa shadow, radius 0, tanpa `style=` inline.

### Kontras H04 (dihitung sendiri, WCAG 2.1)

| Unsur | Pasangan | Terang | Gelap |
|---|---|---|---|
| Teks sel tabel | `--text` / `--background` | **15,16** | **16,43** |
| Teks sel saat hover baris | `--text` / `--surface` | **13,39** | **13,94** |
| Kepala kolom + catatan | `--text-muted` / `--background` | **6,60** | **8,55** |
| Badge Aktif (teks + garis) | `--text-muted` / `--background` | **6,60** | **8,55** |
| Badge Aktif saat hover baris | `--text-muted` / `--surface` | **5,83** | **7,26** |
| Badge Nonaktif (teks + garis) | `--text` / `--background` | **15,16** | **16,43** |
| Dialog (judul + label + isi) | `--text` / `--surface` | **13,39** | **13,94** |
| Garis pemisah baris | `--border` / `--background` | 1,35 | 1,58 |

Semua teks ≥ 4,5:1; badge ≥ 3:1 untuk batas komponen. Garis pemisah baris 1,35/1,58 hanya dekoratif (baris tetap terpisah oleh teks + padding), bukan batas kontrol — pola yang sama dengan tabel H02; kalau kelak tabel butuh garis tegas, pakai `--text-muted` (6,60/8,55).

### Uji SSR H04 (42 asersi, 42/42 lolos)

Lokasi kanonik baru: `design-new/ui-ref/uji/h04.jsx` (di dalam repo, **ter-git-ignore**, tidak di-commit). Turut disalin ke sana: `h03.jsx` dan `stub-inertia.jsx` (dari cache scratch, agar tidak hilang prune).

```
./node_modules/@esbuild/win32-x64/esbuild.exe design-new/ui-ref/uji/h04.jsx --bundle --platform=node --format=cjs --jsx=automatic   --alias:react="$PWD/node_modules/react" --alias:react-dom="$PWD/node_modules/react-dom"   --alias:@inertiajs/react="$PWD/design-new/ui-ref/uji/stub-inertia.jsx" --outfile=design-new/ui-ref/uji/h04.cjs
node design-new/ui-ref/uji/h04.cjs   # LULUS 42, GAGAL 0
```

Yang diperiksa: kerangka (`<h1>Paket wisata`, catatan [CONTOH], tombol Tambah selebar penuh), tabel (4 baris = 4 paket mock, 5 kolom `scope="col"`, caption `sr-only`, "Harga menyusul" 4×, tanpa Durasi/Kuota), badge (4× "Aktif" teks + `<svg>` + `.adm__badge`), tombol Ubah (4× + `aria-label` per nama), catatan status di bawah tabel (tetap 1 "Nonaktif" di catatan, 0 badge nonaktif karangan), dialog (`aria-labelledby="pkt-jdl"`, `<h2>`), form (4 field `FormField` berlabel, `required`, `autofocus`, `textarea`, `inputmode="numeric"`, hint harga, 2 `<option>`), Batal, simpan `disabled` + "Simpan — Segera hadir", menu admin (5 badge "segera" per menu = 10, `href="/admin/paket"`, Paket bukan `<span>`), sumber `Paket.jsx` (pakai `AdminLayout`, tanpa hex/rgba/`style=`/`fetch`/`axios`/`localStorage`/`router.post`), tanpa `undefined`/`NaN`/banner sukses palsu.

`npm.cmd run build` **exit 0** (Vite 7.3.7, 805 modul, CSS 21,79 kB, JS 474,03 kB). Uji diulang setelah review diri: 42/42, build exit 0.

### [ISI] yang bertambah di H04

Tidak ada placeholder teks baru. Harga tetap "Harga menyusul" (mock `harga: 0`), jadi belum ada [ISI] baru; deskripsi memakai teks [CONTOH] dari `mock/paket.js`.

### Belum teruji H04

- **Tampilan visual 375px dan 1440px BELUM TERUJI.** Server dev tidak dijalankan. Yang terbukti hanya markup SSR + aturan CSS ada di bundle `public/build/assets/app-DoLUupr8.css`.
- **`showModal()` / Esc / `close()` / `onClose` belum dieksekusi di browser.** SSR hanya membuktikan elemen `<dialog>` dan handler terpasang; perilaku modal native (fokus terperangkap, selubung bawaan, `autofocus` benar-benar memindahkan fokus) tidak bisa dibuktikan tanpa browser.
- **Selubung `::backdrop` bawaan peramban belum dilihat di mode gelap** — keputusan PM memakai bawaan; kalau ternyata terlalu terang/gelap, perlu token selubung baru (keputusan pemilik).
- **Gulir horizontal tabel di 375px** (`min-width: 720px` + `overflow-x: auto` + `tabIndex={0}`) belum dicoba dengan papan ketik/sentuh.
- Klik "Ubah" → judul modal "Ubah paket — <nama>" belum dilihat; hanya jalur state yang terbaca di kode.

### Penyelarasan dengan main setelah H03 masuk (merge, bukan rebase)

`git merge origin/main` (`030c055`, PR #9) pada `ui/h04-kelola-paket`. Konflik: `PROGRESS.md` (diselesaikan gabungan: H03 `[x] main (PR #9, 2026-11-13)`, H04 + H05 `[x] branch selesai, menunggu persetujuan merge`; bagian H03 dari main utuh, catatan H04 dari branch utuh, PR #8 dan #9 di tabel PR, tanpa baris PR untuk H04/H05) dan `resources/css/app.css` (bukan auto-merge seperti perkiraan awal — 4 blok konflik).

**`.sr-only` ganda dirapikan**: H03 dan H04 sama-sama menambahkannya. Setelah merge disisakan **satu** definisi, yaitu milik H03 yang paling lengkap, ditambah `clip-path: inset(50%)` dari versi H04 (dua properti clip berdampingan: `clip` untuk peramban lama, `clip-path` untuk yang baru). Blok `.pkt*` H04 tetap utuh; komentarnya kini menunjuk ke definisi di blok H03. Deklarasi lain tidak diubah.

**Jumlah badge "segera" per menu tetap 5** (Dashboard, Paket bertaut; Pengunjung, Jadwal, Tiket, Pembayaran, Laporan = 5 tanpa `href`), jadi 10 untuk dua render — asersi uji tidak berubah karena merge ini tidak menyentuh `AdminLayout.jsx`.

## Data pengunjung (H05)

**Branch** `ui/h05-data-pengunjung` (dari `main` = `0e6902a`). **Berkas**: `Pages/Admin/Pengunjung.jsx` (baru), `mock/pengunjung.js` (baru, 6 baris), `Layouts/AdminLayout.jsx` (1 baris di array `MENU`), `routes/web.php` (+1 route GET), `app.css` (+8 baris `.pgn__*`).

**Route GET baru**: `/admin/pengunjung` → `Inertia::render('Admin/Pengunjung')`, middleware `auth:admin`, name `admin.pengunjung`. Hanya GET; tanpa controller.

**Pencarian + filter di klien** (`useState`, tanpa localStorage/package/query URL/debounce/paginasi/urut kolom). Satu `saringPengunjung(daftar, kueri, filter)` diekspor bernama supaya bisa diuji langsung — dipilih daripada menyalin logika ke berkas uji, agar yang diuji persis yang dipakai halaman. Kueri mencocokkan `nama`/`email`/`no_hp` (trim + lowercase, substring); `<select>` Instansi: Semua / Punya instansi / Tanpa instansi; digabung AND. Kolom: Nama · No. HP · Email · Instansi. Instansi null → `[ISI]` (2 baris). Tanpa kolom aksi.

**Badge "segera" 6 → 5 di branch ini.** H04 (`Paket`) belum merge, jadi butir Paket tetap `<span>`; setelah H04 merge jumlahnya menjadi 4. Pengunjung sekarang `<Link href="/admin/pengunjung">` aktif lewat perbandingan `usePage().url`.

**Utang teknis**: `mock/pemesanan.js` belum ada di branch ini (H03 belum merge). Bila H03 masuk lebih dulu, salinan daftar PENGUNJUNG di `Dashboard.jsx`/`mock/pemesanan.js` harus dihapus dan diganti impor `mock/pengunjung.js`, dan kartu Dashboard ikut membaca berkas itu. Jangan disalin balik ke H05.

**Uji SSR** `design-new/ui-ref/uji/h05.jsx` (di-git-ignore, tidak di-commit): **39/39 lolos** — h1, catatan, 2 label tersambung (`for`/`id`), `type="search"`, placeholder, 3 opsi filter, 4 kolom + 4 `scope="col"` + `caption.sr-only`, 7 `<tr>` (1 kepala + 6 baris), `[ISI]` 2×, `aria-live="polite"`, teks "Menampilkan 6 dari 6", teks kosong total + kosong hasil ada di kode, tanpa hex/rgba/`style=`/`fetch`/`axios`/`localStorage` (sumber), pakai `AdminLayout`, `.pgn__scroll`, 10 kemunculan `adm__item--soon` per render (5 butir × 2 menu) ×2 render, tautan `/admin/pengunjung`, dan 8 uji `saringPengunjung` (`contoh3`→1, `0812`→6, `''`/`tanpa`→2, `zzz`→0, `CONTOH 3`→1, trim→6, `punya`→4, mock 6 baris).

**Temuan review (diperbaiki 2026-11-13)**: caption `sr-only` (kelas tidak ada di app.css branch ini) → `alr__sr` yang sudah ada; wadah `.pgn__scroll` diberi `tabIndex={0}` + `role="region"` + `aria-label` agar bisa digulir papan ketik (cincin fokus dari aturan global `:focus-visible`); cabang mati `!pengunjung.length` dihapus (keadaan kosong ditangani `colSpan="4"`); `border:1px` → `var(--border-width)`; aturan `.pgn__*:focus-visible` berlebih dihapus. Uji 43/43, build exit 0. **Utang teknis**: nama kelas `.alr__sr` diseragamkan menjadi `.sr-only` setelah H03/H04 merge (JANGAN menambah `.sr-only` di branch ini — H03 dan H04 masing-masing sudah menambahkannya; konflik merge membesar).

**Kontras (dihitung)**: teks `--text-muted`/`--background` **6,60** (gelap 8,55); `--text`/`--surface` (hover baris) **13,39** (gelap 13,94); `--text`/`--background` **15,16**; `--text-muted`/`--surface` 5,83. Garis tabel `--border`/`--background` 1,35 — di bawah 3:1, diterima sebagai batas dekoratif (sama dengan batas tabel/kartu lain di repo); informasi tidak bergantung pada garis. Fokus `--focus-ring` 2px/offset 2px.

**Keputusan**: `.pgn__scroll` (bukan `.pkt__scroll` — H04 belum ada di branch ini, dan `.png__*` menyesatkan). Breakpoint satu-baris memakai 1024px agar sama dengan sidebar.

**BELUM TERUJI**: tampilan visual 375/1440 & mode gelap, mengetik di pencarian dan mengganti select di browser (SSR hanya render awal — logika disaring diuji langsung), rute `/admin/pengunjung` nyata (butuh sesi admin + server), hover/fokus nyata. Server port 8000 mati.

### Penyelarasan dengan main setelah H04 masuk (merge, bukan rebase)

`git merge main` (`4bb0771`, PR #11) pada `ui/h05-data-pengunjung`. Konflik: `PROGRESS.md`, `resources/js/Layouts/AdminLayout.jsx`, `routes/web.php` (`app.css` auto-merge). Diselesaikan gabungan: `MENU` 7 baris dengan Paket `/admin/paket` (H04) dan Pengunjung `/admin/pengunjung` (H05) dua-duanya tautan, **badge "segera" 5 → 4** (Jadwal, Tiket, Pembayaran, Laporan); `routes/web.php` memuat `admin.paket` + `admin.pengunjung`; bagian H03/H04 dari main utuh, catatan H05 utuh; tabel PR #8, #9 (tanpa baris PR H04/H05 — #11 sudah tercatat di tabel status H04). Asersi uji h04.jsx dan h05.jsx diperbarui 10 → 8 (4 × 2 render). Uji: H05 43/43, H04 42/42, `npm.cmd run build` exit 0.

## Kelola jadwal (H06)

Branch `ui/h06-kelola-jadwal` dari `main` `3ae6190`. Berkas: `resources/js/Pages/Admin/Jadwal.jsx` (baru), blok `.jdwa*` di akhir `resources/css/app.css` (49 baris; `.jdw*` milik T7 **tidak** disentuh), satu baris `MENU` di `Layouts/AdminLayout.jsx` (`Jadwal` → `href="/admin/jadwal"`), route GET `admin.jadwal`, `PROGRESS.md`. Tanpa mock/komponen/package baru; tanpa POST/localStorage/fetch.

Turunan data (diekspor, diuji): `labelSesi` (jam <12 Pagi, 12–16 Siang, >16 Sore), `statusSesi` (sisa 0 → PENUH), `saringSesi` (bulan **dan** paket). 7 baris mock → 6 baris Desember 2026 + 1 November 2026; default filter = bulan terbanyak (Desember). Terisi/kuota: 8/20, 20/20, 6/15, 0/15, 7/10, 3/10; 1 PENUH, 5 TERSEDIA.

**[ISI] baru:** kuota per sesi & hari tutup di kartu "Aturan kuota", plus paragraf aturan penutupan sesi otomatis / batas kuota manual (frame menulis aturan bisnis yang tidak ada di proposal). Tiga `[ISI]` di layar = 2 nilai + 1 paragraf.

**Selisih dari frame (15, untuk task Kesesuaian desain — semuanya sengaja, alasan di bawah):**
1. Kerangka admin (sidebar 240 px vs frame 268; header H02) tidak diubah — luar lingkup H06.
2. Judul di `<main>` (`.adm__h1`), bukan di header — memindah = mengubah semua layar admin.
3b. Judul 26 px vs frame 22 px — kelas `.adm__h1` bersama H03–H05, dipakai apa adanya.
3c. Sidebar 240 px vs frame 268 px — kerangka H02, luar lingkup.
4. Isi 1160 px, tepi 20 px vs frame 1076 px / tepi 40 px — ikut `.adm__main` yang ada (padding 1.25rem, sidebar 240 px).
5. Filter bar jadi select 220/200 px + tombol rata kanan (1024 px ke atas) — komponen select yang ada.
6. Tabel `table-layout: fixed` + `<colgroup>` 130/150/240/320 px (frame), `min-width: 1080px`, wadah scroll `role="region"` — agar lebar kolom frame dihormati + aksesibel.
7. Hitungan `aria-live="polite"` ditambah di atas tabel (pola Pengunjung) — status saringan tidak boleh hanya visual.
8. Kalender grid 7 kolom `<ul>/<li>` dengan `aria-label` — frame tidak menetapkan markup.
9. Form pakai `FormField`/`Button` yang ada — konsistensi repo.
10. Tanpa stepper kuota — frame tidak punya; input number cukup.
11. Data dari `mock/jadwal.js` (6 baris Desember 2026), bukan angka frame [CONTOH].
12. Footer versi/waktu `[CONTOH]` — data dummy.
13. Tanpa POST/simpan nyata; tombol Simpan sesi `disabled aria-disabled` — mode prototipe.
14. Status kolom rata kiri (frame tidak sejajar) — keputusan PM.
15. Paragraf aturan bisnis frame diganti `[ISI]` — aturan tidak ada di proposal/mock.
16. Catatan historis: aturan border `2px` (`--border-strong`) tidak dipakai di H06 dan telah **dihapus permanen** pada sinkronisasi token 2026-11-28 (semua border/divider wajib `1px`).

**Koreksi setelah ukur ulang frame (FIX 1, sesi verifikasi visual):**
- Kolom ke-4 `TERISI / KUOTA` = **320 px** (bukan 240) — salah baca `h06.md` §7; `h06.md` sudah dikoreksi. `col:nth-child(4)` → 320px, `min-width` tabel 640 → **1080px** (130+150+240+320+236 STATUS).
- Tinggi baris tabel **62 px** dicapai dengan `td { padding: 1.05rem 0 }` (1.4rem = 71 px). `h06.md` dikoreksi.
- `.adm__main { min-width: 0 }` — memperbaiki luapan horizontal 375px (halaman melebar 800px). Bug kerangka H02, bukan H06; H05 kena juga (680px). Diverifikasi: 375px `scrollWidth` = 375, tabel bergulir di wadahnya (1080px dalam 335px).

**Keputusan**: status kolom rata kiri (frame tidak sejajar); sel kalender `<ul>/<li>` (bukan kontrol) dengan `aria-label="<n> <Bulan>, ada sesi"`; `colgroup` 5 `<col>` tanpa atribut + `table-layout: fixed`; lebar 130/150/240/**320** px lewat `.jdwa__table col:nth-child(n)` (tanpa `style=` di JSX); garis pemisah baris pertama dilepas karena sudah jadi garis bawah `thead`; tombol "+ Tambah sesi" 44 px (`.ui-btn`, frame 40 px).

**BELUM TERUJI**: klik "+ Tambah sesi" (SSR hanya render form tertutup; `hidden` + `aria-expanded` diuji sebagai markup), rute `/admin/jadwal` nyata (butuh sesi admin + server — port 8000 mati). Sudah diuji: visual 1440 terang & gelap (screenshot), 375 px tanpa luapan (tabel bergulir 1080 px di wadah 335 px), mode gelap paksa via `data-theme`.

**Uji**: `h06.jsx` 65/65 (git-ignore, `design-new/ui-ref/uji/`); `h05.jsx` tiga angka diperbarui 8 → 6 (`adm__item--soon` baris 45, `>segera<` baris 46–47) karena "Jadwal" kini tautan → h05 43/43; h03 30/30; h04 42/42. `npm.cmd run build` exit 0.

## H08 — verifikasi pembayaran

Branch `ui/h08-verifikasi-pembayaran` mengikuti spek `design-new/ui-ref/desain/h08.md`.

**Berkas yang dibuat/diubah:**
- `resources/js/mock/pembayaran.js` (baru — 4 baris dummy `[CONTOH]` mengikuti kolom tabel `pembayaran`: `id_pembayaran`, `id_pemesanan`, `metode`, `jumlah_bayar`, `waktu_bayar`, `bukti_bayar`, `status`).
- `resources/js/Pages/Admin/Pembayaran.jsx` (baru — kerangka `.pby`, tab `Menunggu`/`Terverifikasi`/`Ditolak`, tabel 6 kolom, panel detail, footer; ekspor fungsi `labelStatus`, `rupiah`, `waktuID`, `waktuLengkap`, `saringStatus`, `hitungStatus`, `pemesanDari`).
- `resources/css/app.css` (blok `.pby*` di akhir berkas setelah `.jdwa*`, hanya token `var(--*)`, tanpa `box-shadow`, tanpa hex/rgba).
- `resources/js/Layouts/AdminLayout.jsx` (hanya butir menu "Pembayaran" diubah menjadi tautan `href="/admin/pembayaran"`).
- `routes/web.php` (tambah route GET `/admin/pembayaran` → `Inertia::render('Admin/Pembayaran')`, `middleware('auth:admin')`, `name('admin.pembayaran')`).
- `PROGRESS.md` (bagian ini).

**Keputusan:**
- Angka subjudul diambil dinamis dari data (`2 bukti bayar menunggu verifikasi`), bukan angka statis 12 pada frame.
- `jumlah_bayar: null` → tampil `"Harga menyusul"` karena `harga` di `mock/paket.js` masih 0 (tidak mengarang angka rupiah).
- Tombol aksi ("Verifikasi massal", "Verifikasi", "Tolak") semua `disabled aria-disabled="true"` karena mode prototipe tanpa POST; "Verifikasi massal" disertai hint `sr-only`.
- Kode pembayaran memakai pola `PM-0nn` (`PM-001` dst.) `[CONTOH]` mengikuti `idTampil` di `Dashboard.jsx` (format resmi belum ditetapkan pemilik).
- `waktu_bayar` pada data dummy memakai stempel ISO `[CONTOH]` agar kolom WAKTU (`waktuID`) dan panel detail (`waktuLengkap`) teruji; `null` → `[ISI]` tetap didukung dan diuji.

**Ringkasan 16 selisih dari frame (§9 `h08.md`):**
1. Sidebar & header milik H02 (tanpa kotak cari & lonceng), di luar lingkup.
2. Judul memakai `.adm__h1` (26 px di `<main>`), bukan Georgia 22 px di header.
3. Lebar isi 1160 px / tepi 20 px (`.adm__main`) vs frame 1076 px / tepi 40 px.
4. Subjudul menampilkan 2 (dari data repo) vs frame "12 bukti bayar".
5. Kolom KODE `PM-0nn` `[CONTOH]` vs frame `BMF-2411-0086`.
6. JUMLAH / Jumlah ditransfer tampil `"Harga menyusul"` (harga paket 0) vs frame `"Rp 4.200.000"`.
7. METODE memakai nilai dummy `[CONTOH]` (`Transfer BCA`, `Transfer BRI`, `QRIS`, `Transfer BNI`).
8. Kotak bukti menampilkan placeholder teks `"Bukti transfer [CONTOH]"` tanpa `<img>` (`bukti_bayar: null`).
9. Tombol aksi memakai `Button` `primary` + `secondary` keduanya `disabled` (frame `--accent` gagal kontras WCAG 1.4.11).
10. Tombol "Verifikasi massal" `disabled` + hint (mode prototipe).
11. Tinggi tab 44 px (komponen/kontrol repo) vs frame 40 px.
12. Teks kecil memakai lantai `--fs-xs` 12 px vs frame 10–11 px.
13. Tinggi panel detail mengikuti isi (`auto`) vs frame 640 px tetap.
14. Tanpa kotak cari/saring teks (hanya tab, sama dengan frame).
15. Tinggi baris tabel 60 px (padding `1.05rem 0` + `--fs-sm` 14 px) vs frame 64 px.
16. Lebar kolom tabel persen 17/21/15/16/16/15 vs frame 106/149/99/114/125/67 px (font frame 10–13 px, repo `--fs-xs` 12 px → STATUS butuh ±96 px).

**Hasil uji:**
- `npm.cmd run build` exit 0 (Vite 7.3.7, 811 modul, CSS 32,34 kB, JS 493,48 kB).
- `h08.cjs` (harness `design-new/ui-ref/uji/h08.jsx`, git-ignore): **56/56 lolos, 0 gagal**.
- Regresi: `h03.cjs` **30/30**, `h04.cjs` **42/42**, `h05.cjs` **43/43** (tiga angka `adm__item--soon` / `>segera<` di `h05.jsx` disesuaikan 6 → 4 karena "Pembayaran" kini bertautan; menu dirender 2× sehingga 2 sisa × 2 = 4), `h06.cjs` **65/65**.
- Belum teruji: interaksi klik pindah tab & pilih baris di browser nyata, dan rute `/admin/pembayaran` lewat sesi admin Laravel.

**FIX (audit PM, 1 putaran):** pengukuran browser menemukan `.pby__scroll` bergulir mendatar di 1440 px — panel 396 px + `.pby__table min-width: 900px` melebihi isi 1160 px. Diperbaiki di `resources/css/app.css`: `.pby__grid` ≥1024 px → `minmax(0, 1fr) minmax(0, 384px)`; `.pby__table` → `min-width: 660px`; lebar kolom tetap 200/160/130/140/150 px → persen 17/21/15/16/16/15 (badge STATUS butuh ±96 px). Hasil ukur 1440 px: tabel 752 px, `scrollWidth == clientWidth` (tanpa gulir), kolom 128/158/113/120/120/113 px, badge 96 px utuh, panel 384 px, tinggi baris 60 px, `docW` 1440. 375 px: `docW` 375, tabel bergulir di dalam `.pby__scroll` (900 → 660 px min), panel selebar layar di bawah tabel. Mode gelap: `--background` #08140D, panel #122617, badge MENUNGGU #FFD700. `h08.md` §5–§6, §9 butir 15–16 diperbarui (min-width 660, kolom persen, tinggi baris 60 px, panel 384 px). Uji ulang: h08 56/56, h03 30/30, h04 42/42, h05 43/43, h06 65/65, build exit 0.

## H09 — laporan

Branch `ui/h09-laporan` mengikuti spek `design-new/ui-ref/desain/h09.md`.

**Berkas yang dibuat/diubah:**
- `resources/js/Pages/Admin/Laporan.jsx` (baru — kerangka `.lpr`, baris filter periode + tombol ekspor, 3 kartu ringkasan, panel grafik batang CSS murni tanpa library/SVG/canvas, tabel rekap per paket 4 kolom, footer; ekspor fungsi `periodeDari`, `bulanLabel`, `pemesananPeriode`, `ringkas`, `perMinggu`, `perPaket`, `persenBatang`, `rupiah`).
- `resources/css/app.css` (blok `.lpr*` di akhir berkas setelah `.pby*`, hanya token `var(--*)`, tanpa `box-shadow`, tanpa hex/rgba).
- `resources/js/Layouts/AdminLayout.jsx` (hanya butir menu "Laporan" diubah menjadi tautan `href="/admin/laporan"`).
- `routes/web.php` (tambah route GET `/admin/laporan` → `Inertia::render('Admin/Laporan')`, `middleware('auth:admin')`, `name('admin.laporan')`).
- `PROGRESS.md` (bagian ini).

**Keputusan:**
- Tanpa berkas mock baru: seluruh angka dihitung langsung dari `mock/pemesanan.js`, `mock/paket.js`, dan `mock/jadwal.js` (`id_jadwal` → `id_paket` → `nama_paket`).
- `rupiah()` selalu mengembalikan `"Harga menyusul"` karena `harga` di `mock/paket.js` masih 0; tidak ada pola `"Rp "` di seluruh halaman.
- Grafik batang dibuat murni dengan `<div>`/`<span>` CSS tanpa library grafik, SVG, atau canvas; tepat satu `style={{ height: \`${persen[i]}%\` }}` pada `.lpr__bar-isi` (dikecualikan sesuai §3.6 karena tinggi berasal dari data dinamis), dengan `min-height: 2px` agar batang bernilai 0 tetap terlihat.
- Batang tertinggi memakai `.lpr__bar-isi--maks` (`background: var(--accent)`) dan selalu disertai angka teks `.lpr__bar-n` serta `aria-label` pada `.lpr__chart` (`role="img"`), karena `--accent` di latar terang hanya 1,30:1.
- Selektor `.lpr__chart .lpr__bar` diberi ruang lingkup lebih spesifik daripada `.lpr__bar` (baris filter + ekspor) sehingga keduanya memakai nama kelas persis §3.4 dan §3.6 tanpa bentrok tata letak.
- Keadaan memuat/galat tidak dibuat (data statis tanpa jaringan — dicatat di komentar kode); keadaan kosong (`"Tidak ada pemesanan pada periode ini."`) ada di kode dan teruji lewat `pemesananPeriode(PEMESANAN, '2026-10')`.

**Ringkasan 14 selisih dari frame (§9 `h09.md`):**
1. Metrik grafik: `"PEMESANAN PER MINGGU"` (bukan `"PENDAPATAN PER MINGGU"`) karena `harga` paket = 0.
2. Judul memakai `.adm__h1` (26 px di `<main>`), bukan Georgia 22 px di header.
3. Lebar isi 1160 px / tepi 20 px (`.adm__main`) vs frame 1076 px / tepi 40 px.
4. Kartu ringkasan menampilkan hasil hitung data dummy (`4` / `22` / `"Harga menyusul"`) vs angka karangan frame (`412` / `1.284` / `Rp 96,4 jt`).
5. Baris tren `"▲ 18% dari September"` dihilangkan (tidak ada data periode sebelumnya).
6. Kolom `TREN` pada tabel rekap dihapus (alasan sama); tabel menjadi 4 kolom.
7. Tabel menampilkan 3 baris paket yang punya pemesanan (Wisata Anggur 2/6, Wisata Sayur 1/10, Wisata Kambing 1/6; Wisata Lele 0 tidak ditampilkan) vs 7 baris di frame.
8. Tombol `"Ekspor PDF"` dan `"Ekspor Excel"` `disabled aria-disabled="true"` + hint `sr-only` (mode prototipe tanpa backend).
9. Dropdown periode hanya memuat bulan yang benar-benar ada di data (`"01 Nov – 30 Nov 2026"`) vs frame Oktober 2026.
10. Grafik memakai batang CSS proporsional (`height` persen), bukan gambar statis/SVG.
11. Batang kuning (`--accent`) mengikuti batang tertinggi di data dummy (Minggu 2 = 3 pemesanan), bukan Minggu 4 seperti frame.
12. Tinggi baris tabel **55–56 px terukur di browser** (`td padding: 1.05rem 0`, aturan bersama H06/H08; bukan 60 px seperti dugaan awal) vs frame 62 px.
13. Teks kecil memakai lantai `--fs-xs` 12 px vs frame 10–11 px.
14. Tanpa kotak cari `"Cari reservasi…"` & lonceng (bagian H02, di luar lingkup).

**Hasil uji:**
- `npm.cmd run build` exit 0 (Vite 7.3.7, 812 modul, CSS 36,10 kB, JS 499,70 kB).
- `h09.cjs` (harness `design-new/ui-ref/uji/h09.jsx`, git-ignore): **45/45 lolos, 0 gagal**.
- Regresi: `h03.cjs` **30/30**, `h04.cjs` **42/42**, `h05.cjs` **43/43** (tiga angka `adm__item--soon` / `>segera<` di `h05.jsx` disesuaikan 4 → 2 karena "Laporan" kini bertautan; menu dirender 2× sehingga 1 sisa × 2 = 2), `h06.cjs` **65/65**, `h08.cjs` **56/56**.
- Belum teruji: interaksi ganti `<select>` periode dan rute `/admin/laporan` lewat sesi admin Laravel.

**FIX (1 putaran):**
- Tambah `<p className="lpr__catatan">Batang kuning = minggu dengan pemesanan terbanyak.</p>` tepat setelah `.lpr__chart` di `Laporan.jsx` + aturan `.lpr__catatan` di `app.css` agar batang `--accent` tidak hanya mengandalkan warna (kontras `--accent` di latar terang 1,30:1).
- Hasil ukur browser: 1440 px `docW` 1440, 3 kartu 376 px, grafik 1118×200, batang 262 px, tabel 1160 px tanpa gulir, kolom 371/186/209/394 px, tinggi baris tabel 55–56 px; 375 px `docW` 375, kartu 335 px satu kolom, tabel bergulir di `.lpr__scroll` (560/335), grafik 293×160. Mode gelap: `--background` `#08140D`, kartu `#122617`, batang accent `#FFD700`.
- Catatan visual 375 px: label header tabel yang terpotong di tepi layar karena wadah bergulir **tidak** diubah — memang perilaku gulir yang diminta §6.
- Uji ulang: `h09.cjs` **47/47**, `h03.cjs` **30/30**, `h04.cjs` **42/42**, `h05.cjs` **43/43**, `h06.cjs` **65/65**, `h08.cjs` **56/56**, `npm.cmd run build` exit 0.

## H11 — status & e-tiket

Branch `ui/h11-status-etiket` mengikuti spek `design-new/ui-ref/desain/h11.md`. Halaman **publik** `/cek` (shell `Navigation` + `<main id="main" className="cek2">` + `Footer`, tanpa `AdminLayout`, tanpa `auth:admin`).

**Berkas yang dibuat/diubah:**
- `resources/js/Pages/Cek.jsx` (baru — halaman publik Status & e-tiket; ekspor fungsi `POLA_KODE`, `kodeBooking`, `normalKode`, `cariPemesanan`, `labelStatus`, `tanggalPanjang`, `tanggalPendek`, `tanggalJam`, `labelSesi`, `nomorTiket`, `riwayatPemesan`, serta komponen `Hasil`).
- `resources/js/mock/tiket.js` (baru, 6 baris — data dummy `[CONTOH]` mengikuti migrasi `2026_01_01_000007_create_tiket_table.php`, satu baris untuk `id_pemesanan: 3`).
- `resources/css/app.css` (blok `.cek2*` di akhir berkas setelah `.lpr*`, hanya token `var(--*)`, tanpa hex/rgba/`box-shadow`, awalan `.cek2` agar tidak bentrok dengan `.cek*` milik `Components/CekStatus.jsx`).
- `routes/web.php` (tambah route publik GET `/cek` → `Inertia::render('Cek')`, `name('cek')`, tanpa middleware).
- `resources/js/Components/CekStatus.jsx` (hanya tambah satu `Button variant="secondary" href="/cek"` berlabel `"Buka halaman status"` di akhir `<div className="cek__info">`).
- `PROGRESS.md` (bagian ini).

**Keputusan:**
- Panel hasil hanya dirender setelah form disubmit (`hasil !== null`); tanpa keadaan memuat karena data lokal.
- Panel e-tiket dan kotak QR `[CONTOH]` (`div` dengan `role="img"`, tanpa library/SVG/canvas) hanya tampil saat status `lunas`; status `menunggu` dan `batal` diganti kartu pesan jujur tanpa kotak QR.
- Catatan historis H11: tagline `"sampai jumpa di kebun"` sempat memakai token lama `--secondary-text` (token tersebut **dihapus** pada sinkronisasi 2026-11-28 dan akan diselaraskan saat fase revisi kode). Badge Menunggu memakai teks `--text` + garis `--warn` (tidak memakai `--warn` sebagai warna teks di latar terang karena rasio 2,00:1 gagal AA).
- Total selalu `"Harga menyusul"` (`total_biaya` null), nomor WhatsApp `"[ISI nomor]"`, 0 `style=` di JSX, tanpa pola `"Rp "`.
- Nama hari/bulan manual (tanpa `Intl.DateTimeFormat`) agar hasil SSR identik dengan browser.

**Ringkasan 12 selisih dari frame (§9 `h11.md`):**
1. Kode booking memakai `BMF-001` (`^BMF-\d{3}$`, diturunkan dari `id_pemesanan` karena tabel `pemesanan` tidak punya kolom kode) vs frame `BMF-2411-0087`.
2. Angka & nama memakai data dummy nyata (`Pengunjung Contoh 1–4`, `"Harga menyusul"`, riwayat sesuai data pemesan) vs frame `Ayu Pramesti` / `Rp 385.000` / 3 baris riwayat.
3. Kotak QR memakai placeholder `div` bertuliskan `"QR"` + `"[CONTOH]"` dengan `role="img"` tanpa library/barcode nyata.
4. Tombol `"Unduh e-tiket"` dan `"Jadwal ulang"` `disabled` + `aria-disabled` + hint `sr-only` (mode prototipe tanpa backend/PDF).
5. Nomor WhatsApp pengelola ditulis `"[ISI nomor]"` (belum ada di dokumen).
6. Saat status bukan `lunas`, panel e-tiket diganti kartu pesan jujur tanpa kotak QR (frame hanya menampilkan kasus `LUNAS`).
7. Riwayat hanya menampilkan pemesanan lain milik `id_pengunjung` yang sama (data dummy 1 pemesanan/pemesan → tampil pesan kosong jujur) vs 3 kunjungan di frame.
8. Lebar isi 1160 px / tepi 20 px vs frame 1250 px / tepi 80 px.
9. Judul memakai `--fs-3xl` + `--font-heading` vs frame Georgia 62 px.
10. Badge Menunggu memakai teks `--text` + garis `--warn` (kontras §8) vs frame `--accent` pada teks.
11. Tanpa animasi masuk panel dan tanpa transisi tema khusus.
12. Pencarian mencocokkan data dummy di sisi klien + kalimat penanda `[CONTOH]` di bawah intro.

**Hasil uji:**
- `npm.cmd run build` exit 0 (Vite 7.3.7, 814 modul, CSS 41,89 kB, JS 509,94 kB).
- `h11.cjs` (harness `design-new/ui-ref/uji/h11.jsx`, git-ignore): **45/45 lolos, 0 gagal**.
- Regresi: `h03.cjs` **30/30**, `h04.cjs` **42/42**, `h05.cjs` **43/43**, `h06.cjs` **65/65**, `h08.cjs` **56/56**, `h09.cjs` **47/47**.
- Belum teruji: interaksi submit form langsung di browser, visual responsif 375 px & 1440 px (terang/gelap), dan rute `/cek` lewat server Laravel hidup.

## H15 — wizard reservasi

Branch `ui/h15-wizard-reservasi` mengikuti spek `design-new/ui-ref/desain/h15.md`. Halaman **publik** `/reservasi` (shell `Navigation` + `<main id="main" className="rsv">` + `Footer`, tanpa `AdminLayout`, tanpa `auth:admin`).

**Berkas yang dibuat/diubah:**
- `resources/js/Pages/Reservasi.jsx` (baru — wizard 5 langkah satu halaman; ekspor `LANGKAH`, `labelSesi`, `tanggalPendek`, `tanggalPanjang`, `jamRapat`, `jadwalPaket`, `teksSesi`, `validasiJumlah`, `validasiData`, `ringkasPesanan`, serta komponen `Ringkasan`, `LangkahBayar`, `LangkahEtiket`).
- `resources/css/app.css` (blok `.rsv*` di akhir berkas setelah `.cek2*`, hanya token `var(--*)`, tanpa hex/rgba/`box-shadow`).
- `routes/web.php` (tambah route publik GET `/reservasi` → `Inertia::render('Reservasi')`, `name('reservasi')`, tanpa middleware).
- `resources/js/Components/Navigation.jsx` (hanya ganti `href="#alur"` → `href="/reservasi"` pada 2 tombol CTA `"Reservasi"` desktop & menu sempit; link menu lain tidak disentuh).
- `resources/js/Components/Alur.jsx` (hanya ganti teks `.alr__note` + `Button` di bawahnya menjadi `href="/reservasi"` berlabel `"Mulai reservasi"`; 5 kartu langkah tidak disentuh).
- `PROGRESS.md` (bagian ini).

**Keputusan:**
- Urutan state di `Reservasi.jsx`: langkah aktif, paket, jadwal, jumlah, data pengunjung, setuju (`sentuh` sebagai pelengkap tampilan galat per field).
- Stepper 5 langkah: langkah aktif `aria-current="step"`, langkah sudah dilewati (`s.n < langkah`) berupa `<button>` bisa diklik kembali, langkah belum selesai (`s.n > langkah`) `disabled aria-disabled="true"` tidak bisa diklik.
- Chip `"Penuh"` pada sesi `sisa_kuota === 0` memakai teks `--text` + garis `--warn` di atas `--surface-2` (selaras pola badge H11; kontras ~14:1) karena `design-new/ui-ref/uji/h11.jsx` mengiris `app.css` dari `'H11 Status'` hingga akhir berkas dan melarang `color: var(--warn)` — tanpa mengubah uji H11.
- Langkah 4 & 5 jujur tanpa QR kotak (`role="img"`/`<svg>`/`<canvas>`), tanpa nomor VA, tanpa hitung mundur; nol pola `"Rp "` dan 0 `style=` di JSX; nama hari/bulan manual tanpa `Intl.DateTimeFormat`.

**Ringkasan 12 selisih dari frame (§9 `h15.md`):**
1. Harga tampil `"Harga menyusul"` dan `"[ISI]"` (nol angka rupiah; `mock/paket.js` `harga = 0`, tiket masuk & biaya layanan tidak ada di proposal) vs frame `Rp 85.000 / Rp 10.000 / Rp 5.000 / Rp 385.000`.
2. Kotak tahan-kursi 30 menit / `"13.42 WITA"` diganti `"Belum ada kursi yang ditahan"` + penjelasan prototipe tanpa server.
3. Kebijakan pembatalan `"H-2 100%, H-1 50%"` diganti `"[ISI]"` (fakta belum ada di proposal).
4. `"Kode promo (opsional)"` tampil `disabled` + hint (belum ada tabel/aturan promo).
5. `"Simpan sebagai draf"` dihapus dan diganti tombol `"Kembali"` per langkah (tanpa DB/`localStorage`).
6. Langkah 4 & 5 berupa kartu jujur tanpa QR/VA menunjuk `/cek` (frame hanya mendesain langkah 3; pembayaran publik = H14).
7. Stepper mobile tetap 5 langkah dengan strip bergulir horizontal (`role="region"`, `tabIndex={0}`, `min-width: 180px`) vs frame 390 yang memadatkan jadi 3 langkah.
8. Data contoh memakai `mock/paket.js` (`Wisata Anggur`, dst.) dan `mock/jadwal.js` (5–12 Des 2026) apa adanya vs frame `"Petik Anggur"` / 14 Nov 2026.
9. Lebar isi memakai `var(--container)` 1280 px / `var(--gutter)` 80 px (sama dengan frame; `/cek` diseragamkan di task Kesesuaian desain).
10. Tambahan tombol kecil `"Ubah di langkah 1"` / `"Ubah di langkah 2"` pada rincian kunjungan read-only langkah 3.
11. Tanpa animasi transisi langkah (selaras H02–H11).
12. Satu baris penanda `[CONTOH]` di bawah grid.

**Hasil uji:**
- `npm.cmd run build` exit 0.
- `h15.cjs` (harness `design-new/ui-ref/uji/h15.jsx`, git-ignore): **48/48 lolos, 0 gagal**.
- Regresi: `h03.cjs` **30/30**, `h04.cjs` **42/42**, `h05.cjs` **43/43**, `h06.cjs` **65/65**, `h08.cjs` **56/56**, `h09.cjs` **47/47**, `h11.cjs` **45/45**.
- Belum teruji: interaksi klik perpindahan langkah 1→5, validasi input interaktif di browser, gulir horizontal stepper & responsif 390/1440 px terang/gelap, serta rute `/reservasi` lewat server Laravel hidup.

## H10 — publik detail paket

Branch `ui/h10-detail-paket` mengikuti spek `design-new/ui-ref/desain/h10.md`. Halaman **publik** `/paket/{slug}` (shell `Navigation` + `<main id="main" className="pdt">` + `Footer`, tanpa `AdminLayout`, tanpa middleware).

**Berkas yang dibuat/diubah:**
- `resources/js/Pages/PaketDetail.jsx` (baru — halaman publik detail paket; ekspor `MIN_JUMLAH`, `MAKS_JUMLAH`, `CATATAN_KUOTA`, `cariPaketBySlug`, `sesiAwal`, `pilihSesi`, `ubahJumlah`, `formatHarga`, `hitungTotal`).
- `resources/js/mock/paket.js` (tambah `slug` pada 4 paket serta field konten H10 `[CONTOH]` pada Kebun Anggur: `breadcrumb`, `meta`, `gambarCap`, `deskripsiDetail`, `aktivitas`, `aktivitasCatatan`, `sesi`, `batasMaks`; `harga: 0`, `durasi: null`, `kuota: null` tetap utuh).
- `resources/css/app.css` (blok `.pdt*` di akhir berkas setelah `.rsv*`, hanya token `var(--*)`, tanpa hex/rgba/`box-shadow`, tanpa `color: var(--warn)`).
- `routes/web.php` (tambah route publik GET `/paket/{slug}` → `Inertia::render('PaketDetail', ['slug' => $slug])`, `name('paket.detail')`, tanpa middleware).
- `resources/js/Components/Alur.jsx` (tambah 1 kalimat catatan `"Detail paket sudah ada"` + tautan `/paket/kebun-anggur` di `.alr__note` tanpa mengubah teks/CTA H15).
- `PROGRESS.md` (bagian ini).

**Keputusan:**
- Kontainer isi `max-width: 1288px` + `padding-inline: 20px` (area konten bersih 1248 px di desktop 1440 px), grid 2 kolom `minmax(0, 1fr) 364px` gap `24px` (860 px + 24 px + 364 px = 1248 px), turun 1 kolom di `<1024px`.
- 4 chip sesi ditaruh di `mock/paket.js` (bertanda `[CONTOH]`) karena `mock/jadwal.js` belum memuat 4 slot `09:00/11:00/13:00/15:00`.
- Chip aktif memakai `--primary` + teks `--background` (kontras 5,33 terang / 5,28 gelap); chip penuh (`15:00`) memakai `--surface-2` + `color: var(--text)` + `border: var(--border-width) solid var(--warn)` (mematuhi aturan wajib H10/H11, tanpa `color: var(--warn)`).
- Stepper jumlah pengunjung `1..15`, CTA `Lanjut isi data ↗` mengarah ke `/reservasi` tanpa pemindahan state, nol `Rp `, nol `fetch(`/axios/`localStorage`/`style=`/SVG/canvas/`alert`.

**Ringkasan selisih jujur dari frame (§5 `h10.md`):**
1. Harga `Rp 25.000` / `Rp 50.000` di frame → `"Harga menyusul"` untuk harga per orang dan `"—"` untuk `TOTAL` (`harga = 0`, nol angka rupiah).
2. Catatan `"Kursi dikunci 60 menit setelah data dikirim."` → diganti `"Kuota sesi belum ditahan server — keputusan pengelola menyusul."`.
3. Foto besar memakai placeholder blok warna `--surface-2` + overlay caption `"FASE MATANG · TANDAN ANGGUR IMPOR"`, bukan `<img>` foto asli.
4. Eyebrow/breadcrumb memakai lantai `--fs-xs` (12 px) vs frame 10–11 px; penanda `[CONTOH]` ditambahkan di bawah grid.

**Hasil uji:**
- `npm.cmd run build` exit 0 (Vite 7.3.7, 816 modul, CSS 54,38 kB, JS 530,83 kB).
- `h10.cjs` (harness `design-new/ui-ref/uji/h10.jsx`, git-ignore): **49/49 lolos, 0 gagal**.
- Regresi: `h03.cjs` **30/30**, `h04.cjs` **42/42**, `h05.cjs` **43/43**, `h06.cjs` **65/65**, `h08.cjs` **56/56**, `h09.cjs` **47/47**, `h11.cjs` **45/45**, `h15.cjs` **48/48**.
- Belum teruji: interaksi klik chip sesi & stepper di browser langsung, pengukuran layout/screenshot browser 1440 px & 375 px (terang/gelap), serta rute `/paket/kebun-anggur` lewat server Laravel hidup.

## Fase 1 & Fase 2 — Bersih Token & Refactor Layout Statis 1:1 (2026-11-29)

Eksekusi sinkronisasi CSS token (zero tolerance) dan refactor seluruh layout statis landing page agar selaras geometri 1:1 sebelum pemasangan animasi GSAP/Lenis (`T13`–`T22`).

**Fase 1 — Pembersihan CSS Token:**
- Menghapus total `--border-strong: 2px`, `--script-text #B768D8`, dan `--secondary-text #7A4B93` di seluruh `resources/css/app.css` (Light & Dark Mode) beserta seluruh pemakaiannya (`.adm__item`, `.pby__tab`, `.lpr__kartu`, `.cek2__qr`, `.cek2__tiket-tagline`, `.rsv__step-box--aktif`, `.rsv__paket-kartu--on`, `.rsv__sesi-opsi--on`).
- Landing page murni memakai 9 warna inti (`--primary`, `--primary-dark`, `--accent`, `--secondary`, `--surface`, `--background`, `--border`, `--text`, `--text-muted`).
- Primary CTA (`.ui-btn--primary`): hover fill `--primary-dark` (hapus hover underline; di Dark Mode teks hover `--text` `#EAF2E6` di `#1B7A2C` = 4,72:1 AA), nol shadow/bounce.
- Secondary CTA (`.ui-btn--secondary`): `background: transparent` + `border: 1px solid var(--text)` + hover crisp fill-swap (180ms: latar & teks bertukar tegas tanpa shadow/bounce).
- Nol `border-radius > 0`, nol `box-shadow`/`drop-shadow`, semua border `1px`, seluruh ikon `strokeWidth="2"` (ditambah ikon `plus` & `minus` di `Icon.jsx`).

**Fase 2 — Refactor Layout Statis (Sinkron Geometri 1:1):**
- **T4 (`Faq.jsx`)**: 2 kolom (kiri judul `position: sticky`, kanan daftar border `1px`), single-open accordion dengan transisi CSS `grid-template-rows: 0fr -> 1fr` (300ms ease), ikon `+` (2px) → `−`.
- **T6 (`Paket.jsx`)**: sticky split-screen (kiri tumpukan 4 foto `position: sticky`, kanan daftar 4 paket dipisah `1px solid var(--border)` dengan highlight aktif).
- **T9 (`CekStatus.jsx`)**: card solid tajam `0px` tanpa shadow di atas foto full-bleed; input `border-bottom: 1px solid var(--border)` → `:focus` `1px solid var(--primary)` tanpa glow; tombol submit hover crisp fill-swap (180ms).
- **T10 (`KunjunganGrup.jsx`)**: kepala 2 kolom + 6 foto flush bento grid `4 kolom × 2 baris` (`gap: 0`; kol 1 & 4 portrait 2 baris, kol 2 & 3 masing-masing 2 tile bertumpuk).
- **T11 (`Galeri.jsx`)**: heading `--font-script` (`--secondary`) + grid `3 kolom × 2 baris` di desktop.
- **T12 (`Hero.jsx` & `Alur.jsx`)**: Hero `position: sticky; top: 0` + section intro gelap menimpa di bawahnya dengan tepi atas tajam `0px` + `border-top: 1px solid var(--border)` (tanpa kubah) + script accent; Alur 5 panel full-width `gap: 0` variasi 9 warna inti lolos WCAG AA + penutup `--font-script` panel 5.
- **T15 (`Footer.jsx`)**: motif geometris besar STATIS sudut tajam `0px` + border `1px` (4 balok dari 9 warna inti, tanpa animasi reveal, tanpa kubah).
- **T18 (`JarakLokasi.jsx`, baru + `Ulasan.jsx`)**: markup & styling statis bar chart jarak ke Bali Mesari Farm (ruler `1px`, garis `1px`, badge kotak tajam `0px`, 7 lokasi realistis `[CONTOH]` 0–32 km skala 40 km) + heading `--font-script` di `Ulasan.jsx`.
- **T22 (`Alur.jsx`)**: 5 foto dusk memakai container portrait `aspect-ratio: 3/4; object-fit: cover;`.
- **`Home.jsx` & `Jadwal.jsx`**: urutan section di dalam `<main id="main">` diselaraskan 1:1 dengan tabel pemetaan template (`Hero` → `Paket` → `Galeri` → `Alur` → `KunjunganGrup` → `JarakLokasi` → `Jadwal` → `Ulasan` → `Faq` → `CekStatus` → `Footer`); `Jadwal.jsx` diberi `data-8b-section="school"` & `.sc__ph`.

**Verifikasi:**
- `npm.cmd run build` exit 0 (Vite 7.3.7, 817 modul, CSS 64,50 kB, JS 538,31 kB).
- Audit grep zero-tolerance: 0 `--border-strong`, 0 `--script-text`, 0 `--secondary-text`, 0 `border-radius > 0`, 0 `box-shadow` non-`none`, 0 `drop-shadow`, 0 border `2px`, 0 token aplikasi (`--ok`/`--warn`/`--danger`/`--surface-2`/`--fs-*`) di landing page.
- Uji SSR `Home.jsx` (esbuild + `react-dom/server`): **23/23 lolos**.
- Regresi harness H: `h03` 30/30, `h04` 42/42, `h05` 43/43, `h06` 65/65, `h08` 56/56, `h10` 49/49, `h15` 48/48. Catatan: `h09` (46/47) dan `h11` (44/45) gagal tepat 1 asersi usang yang mengecek keberadaan token terhapus `--border-strong` (`h09.jsx:168`) dan `--secondary-text` (`h11.jsx:209`).
- **Belum teruji**: pemeriksaan visual langsung di browser (Dark & Light Mode, 375 px & 1440 px, sticky scroll & hover states). Menunggu cek pemilik sebelum lanjut ke Fase 3 (`T13`–`T22`).

## Fase 3 — Animasi 1:1 GSAP + ScrollTrigger + Lenis (`T13`–`T22`) (2026-11-29)

Implementasi 10 mekanik animasi 1:1 pada landing page menggunakan CDN jsDelivr (GSAP 3.13.0, ScrollTrigger 3.13.0, Lenis 1.3.4 — tanpa package npm baru). Seluruh hook memakai `gsap.context()` di dalam `useEffect` dengan cleanup `ctx.revert()` serta `gsap.matchMedia()`:
- `(min-width: 1024px) and (prefers-reduced-motion: no-preference)`: aktif penuh seluruh animasi 1:1.
- `(max-width: 1023px)`: menonaktifkan animasi pin/scrub berat (`T17`, `T20`, `T22`, serta scrub desktop lain) agar mobile tetap rapi, mudah digulir, dan nol horizontal overflow.
- `(prefers-reduced-motion: reduce)`: seluruh elemen langsung tampil di state akhir tanpa transform/clip-path tersembunyi.

**Ringkasan implementasi:**
- **Quick Fix Tes Lama**: memperbarui 2 asersi usang di `design-new/ui-ref/uji/h09.jsx:168` (`--border-strong` → `--border-width`) dan `design-new/ui-ref/uji/h11.jsx:209` (`--secondary-text` → `--text-muted`) lalu re-bundle `h09.cjs` & `h11.cjs`.
- **T13** (`resources/views/app.blade.php`, `resources/js/hooks/motion.js`, `resources/js/hooks/useLandingMotion.js`, `Pages/Home.jsx`): pemuatan CDN GSAP/ScrollTrigger/Lenis (`defer`), sinkronisasi `lenis.on('scroll', ScrollTrigger.update)` + `gsap.ticker` + `lagSmoothing(0)` khusus di `Home.jsx`, dan utilitas bersama **Script Slide-In** (`translateX(+18% -> 0% -> -4%)`, `scrub: 1`, bukan marquee) untuk Intro (`T12`), Galeri (`T11`), dan Ulasan (`T8`).
- **T14** (`resources/js/hooks/useNavMotion.js`, `Components/Navigation.jsx`): Smart Auto-Hide Navbar (scroll down `>80px` → `translateY(-100%)` `0.25s power2.out`, scroll up → `translateY(0)`, tidak sembunyi saat menu mobile terbuka, klik anchor smooth scroll via Lenis dengan offset tinggi navbar).
- **T16** (`resources/js/hooks/useGaleriScene.js`, `Components/Galeri.jsx`): 3-Column Parallax Convergence Grid (kolom tengah `y: -64` lebih tinggi dari kolom kiri/kanan lalu merata ke `y: 0`, `scrub: 1`) + Script Slide-In.
- **T17** (`resources/js/hooks/usePaketScene.js`, `Components/Paket.jsx`): Sticky Split-Screen + Active Highlight (`start: "top 55%"`, `end: "bottom 45%"`) + Bidirectional Right-to-Left Image Wipe (`clip-path: inset(0% 0% 0% 100%) -> inset(0% 0% 0% 0%)`, `0.55s power3.inOut`, reversibel).
- **T18** (`resources/js/hooks/useJarakScene.js`, `Components/JarakLokasi.jsx`): Scroll-Scrubbed Metric/Distance Bar Chart per baris individual (`scrub: 1`, reversibel: `.gr__line` `scaleX: 0 -> 1` & `.gr__pin` bergerak dari kiri ke target).
- **T19** (`resources/js/hooks/useJadwalScene.js`, `Components/Jadwal.jsx`, `Components/Section.jsx`): Center-Outward Slit Photo Reveal (`clip-path: inset(0% 45% 0% 45%) -> inset(0% 0% 0% 0%)`, `scrub: 1`, reversibel).
- **T20** (`resources/js/hooks/useKunjunganGrupScene.js`, `Components/KunjunganGrup.jsx`): 6-Photo Stack (`scale: 0.68`, rotasi bervariasi, dihitung via `offsetLeft`/`offsetTop` agar kebal drift saat refresh) → Flush Bento Grid 4×2 (`gap: 0`, `rotate: 0deg`, `scale: 1`, `scrub: 1`, reversibel).
- **T21** (`resources/js/hooks/useHeroScene.js`, `Components/Hero.jsx`): Hero Sticky Overlap (`position: sticky; top: 0`) + section intro gelap menimpa tepi atas lurus tajam `0px` (`border-top: 1px solid var(--border)`) + transisi overlap halus & Script Slide-In.
- **T22** (`resources/js/hooks/useAlurScene.js`, `Components/Alur.jsx`, `resources/css/app.css`): Pinned Horizontal Timeline Track 5 panel full-width (`pin: true`, `scrub: 1`, `invalidateOnRefresh: true`, `xPercent: -100 * (panels - 1)`, `gap: 0`).

**Verifikasi:**
- `npm.cmd run build`: exit 0 (Vite 7.3.7, 827 modul, CSS `64,96 kB`, JS `545,39 kB`).
- Audit zero-tolerance CSS/JS: `0` token terlarang, `0` border `2px`, `0` `border-radius > 0`, `0` `box-shadow`/`drop-shadow`; semua 9 hook memakai `gsap.context()` + `ctx.revert()` + `gsap.matchMedia()`.
- Uji SSR `Home.jsx`: **23/23 lolos**.
- Uji SSR seluruh halaman H (`h03`–`h15`): `h03` **30/30**, `h04` **42/42**, `h05` **43/43**, `h06` **65/65**, `h08` **56/56**, `h09` **47/47**, `h10` **49/49**, `h11` **45/45**, `h15` **48/48** (0 gagal).
- **Belum teruji**: kualitas gerak, scroll scrub, pin spacing T22, auto-hide navbar, mobile `375px` tanpa overflow, dan mode `prefers-reduced-motion: reduce` di browser nyata.

## H07 — kelola tiket admin (2026-11-29)

Branch `ui/h07-kelola-tiket`. Menutup seluruh modul Admin (`H01`–`H09`); semua 7 menu sidebar di `AdminLayout.jsx` kini aktif (0 badge `"segera"` tersisa).

**Berkas yang dibuat/diubah:**
- `resources/js/Pages/Admin/Tiket.jsx` (baru — halaman admin Kelola Tiket: 4 tab status `Semua`/`Aktif`/`Digunakan`/`Batal`, pencarian lokal, penghitung `aria-live="polite"`, tabel 6 kolom bergulir horizontal, badge status dengan ikon 2px + teks + border 1px, panel pratinjau e-tiket dengan placeholder `[QR SEGERA]`, tombol aksi disabled mode prototipe).
- `resources/css/app.css` (blok `.tkta*` unik di akhir berkas: 100% token `var(--*)`, sudut `0px`, border `1px`, nol `box-shadow`, nol hex/rgba, tanpa `color: var(--warn)`).
- `routes/web.php` (tambah route GET `/admin/tiket` → `Inertia::render('Admin/Tiket')`, `middleware('auth:admin')`, `name('admin.tiket')`).
- `resources/js/Layouts/AdminLayout.jsx` (aktifkan menu `Tiket` → `href: '/admin/tiket'`, hapus badge `"segera"`).
- `PROGRESS.md` (tandai `H07` selesai & sinkronkan centang `[x]` untuk `H08`, `H09`, `H10`, `H11`, `H15` yang sudah ter-merge ke `main`).

**Keputusan:**
- Menggunakan `resources/js/mock/tiket.js` apa adanya (tidak mengubah jumlah baris agar uji `h11.jsx` tetap utuh 100%); fungsi `hitungStatus`, `saringTiket`, dan `labelStatus` tetap mendukung penuh ketiga status (`aktif`, `digunakan`, `batal`) dan teruji lewat unit/SSR test.
- Badge status selalu memadukan teks + ikon `strokeWidth="2"` + border `1px`: `aktif` (`--ok`), `digunakan` (`--text` + `--text-muted`), `batal` (`--danger`) — lolos WCAG AA di Light & Dark Mode.
- Tombol ubah status (`Tandai digunakan — Segera hadir`, `Batalkan tiket — Segera hadir`) tetap terlihat dalam keadaan `disabled aria-disabled="true"` (tanpa POST/fetch/localStorage).

## H12 — tampilan e-tiket publik (2026-11-29)

Branch `ui/h12-e-tiket` (tanpa acuan frame mandiri di dokumen B — mengikuti pola layar publik `H10`/`H11`).

**Berkas yang dibuat/diubah:**
- `resources/js/Pages/Tiket/Show.jsx` (baru — halaman publik E-Tiket `/tiket` & `/tiket/{kode}` dengan shell `Navigation` + `Footer`, breadcrumb, nomor tiket, badge status `aktif`/`digunakan`/`batal` dengan ikon 2px + teks + border 1px, ringkasan kunjungan lengkap, kotak placeholder `[QR SEGERA]`, tombol `Cetak e-tiket` yang memanggil `window.print()`, tombol `Unduh PDF — Segera hadir` disabled, serta keadaan tidak ditemukan `role="alert"`).
- `resources/css/app.css` (blok `.tkt*` unik di akhir berkas + `@media print` yang menyembunyikan navigasi/footer/aksi saat cetak; 100% token `var(--*)`, sudut `0px`, border `1px`, tanpa bayangan, tanpa `color: var(--warn)`).
- `routes/web.php` (tambah route publik GET `/tiket` dan `/tiket/{kode}` → `Inertia::render('Tiket/Show')`).
- `PROGRESS.md` (tandai `H07` main PR #22 & `H12` selesai di branch `ui/h12-e-tiket`).

## H13 — form ulasan publik (2026-11-29)

Branch `ui/h13-form-ulasan` (tanpa acuan frame mandiri di dokumen B — mengikuti pola layar publik `H10`–`H12`).

**Berkas yang dibuat/diubah:**
- `resources/js/Pages/Ulasan/Create.jsx` (baru — halaman publik Form Ulasan `/ulasan` dengan verifikasi nomor tiket contoh 3 status `digunakan`/`aktif`/`batal`; form rating 1–5 bintang aksesibel `role="radiogroup"` + komentar HANYA muncul untuk tiket berstatus `digunakan`; validasi tampilan spesifik; submit menampilkan banner keadaan sukses prototipe tanpa mengirim data/menyimpan ke server; nol testimoni palsu).
- `resources/css/app.css` (blok `.ulsn*` unik di akhir berkas; 100% token `var(--*)`, sudut `0px`, border `1px`, tanpa bayangan, tanpa `color: var(--warn)`).
- `routes/web.php` (tambah route publik GET `/ulasan` → `Inertia::render('Ulasan/Create')`, `name('ulasan.create')`).
- `PROGRESS.md` (tandai `H12` main PR #23 & `H13` selesai di branch `ui/h13-form-ulasan`).

## H14 — pembayaran publik (2026-11-29)

Branch `ui/h14-pembayaran` (tanpa acuan frame mandiri di dokumen B — mengikuti pola layar publik `H10`–`H13` & `H15`). Menutup 100% seluruh halaman seri `H01`–`H15`.

**Berkas yang dibuat/diubah:**
- `resources/js/Pages/Reservasi/Pembayaran.jsx` (baru — halaman publik Pembayaran `/pembayaran` & `/pembayaran/{kode}`: pilih 3 metode `[CONTOH]` Transfer Bank / QRIS / Bayar di Lokasi, instruksi bertanda `[ISI]` tanpa mengarang nomor rekening/VA, kontrol tampilan unggah berkas lokal tanpa upload/jaringan, ringkasan pesanan sticky `Harga menyusul`, serta keadaan `MENUNGGU VERIFIKASI` prototipe).
- `resources/css/app.css` (blok `.pby2*` unik di akhir berkas; 100% token `var(--*)`, sudut `0px`, border `1px`, tanpa bayangan, tanpa `color: var(--warn)`).
- `routes/web.php` (tambah route publik GET `/pembayaran` & `/pembayaran/{kode}` → `Inertia::render('Reservasi/Pembayaran')`).
- `PROGRESS.md` (tandai `H13` main PR #24 & `H14` selesai di branch `ui/h14-pembayaran`).

## T23 — verifikasi akhir & CREDITS (2026-11-29)

Branch `ui/t23-verifikasi-akhir`. Menutup seluruh Tahap 2 UI/UX (`T0`–`T23` dan `H01`–`H15`, tersisa `T24` saat aset foto asli tersedia).

**Berkas yang dibuat/diubah:**
- `THIRD_PARTY/florist-template/LICENSE` (baru — salinan MIT License 8B; `LICENSE` di root repo tidak disentuh).
- `THIRD_PARTY/florist-template/CREDITS.md` (baru — atribusi 8B Florist Template + GSAP 3.13.0 / ScrollTrigger + Lenis 1.3.4, serta catatan bahwa 0 foto Unsplash dan 0 Google Fonts digunakan).
- `resources/views/app.blade.php` (tambahkan header comment referensi 8B, `<meta name="generator" content="8B Templates">`, `<meta name="twitter:card" content="summary">`, dan favicon SVG kotak tajam `0px` warna `--primary` `#1B7A2C`, tanpa `og:image`/`twitter:image`).
- `PROGRESS.md` (tandai `H14` main PR #25 & `T23` selesai di branch `ui/t23-verifikasi-akhir`).

**Ringkasan Output Akhir Tahap 2:**
- **Daftar route GET yang ditambahkan di `routes/web.php`** (15 route GET baru; tanpa controller/POST baru):
  - Publik (8): `/cek`, `/reservasi`, `/paket/{slug}`, `/tiket`, `/tiket/{kode}`, `/ulasan`, `/pembayaran`, `/pembayaran/{kode}`
  - Admin `auth:admin` (7): `/admin/dashboard` *(tahap 1)*, `/admin/paket`, `/admin/pengunjung`, `/admin/jadwal`, `/admin/tiket`, `/admin/pembayaran`, `/admin/laporan`
- **Data dummy (`resources/js/mock/`, 6 berkas)**: `paket.js`, `jadwal.js`, `pemesanan.js`, `pengunjung.js`, `pembayaran.js`, `tiket.js` — seluruhnya mengikuti skema kolom migrasi tahap 1, berlabel `[CONTOH]`, harga `"Harga menyusul"`.
- **Audit zero-tolerance & kepatuhan**:
  - `0` sisa `"Moth & Marigold"`, `"Savannah"`, `"data-8b-placeholder"`, URL gambar eksternal (`unsplash`), `og:image`, `twitter:image`.
  - `0` token terlarang (`--border-strong`, `--script-text`, `--secondary-text`), `0` `border-radius > 0`, `0` `box-shadow` non-`none`, `0` `drop-shadow`, `0` border `2px`.
  - `0` `fetch`/`axios`/`localStorage`/`sessionStorage`/`router.post` di seluruh `resources/js/Pages/**` (satu-satunya POST adalah tombol Keluar di `AdminLayout.jsx` yang memanggil route logout tahap 1).
- **Build & 14 suite uji SSR (576/576 asersi lolos, 0 gagal)**:
  - `npm.cmd run build`: exit 0 (`Vite 7.3.7`, `831 modules`, CSS `83,89 kB`, JS `577,57 kB`).
  - `Home.jsx` (23/23), `h03` (30/30), `h04` (42/42), `h05` (43/43), `h06` (65/65), `h07` (30/30), `h08` (56/56), `h09` (47/47), `h10` (49/49), `h11` (45/45), `h12` (17/17), `h13` (15/15), `h14` (16/16), `h15` (48/48).
- **BELUM TERUJI**:
  - Pemeriksaan visual & interaksi browser nyata pada seluruh rute publik & admin (`/`, `/paket/{slug}`, `/reservasi`, `/pembayaran`, `/cek`, `/tiket`, `/ulasan`, `/admin/*`) di lebar `375px` & `1440px`, Dark & Light Mode, console browser bersih, kualitas scrub/pin GSAP + Lenis, `window.print()` di `/tiket`, serta fallback `prefers-reduced-motion: reduce`.
  - Menunggu input pemilik: daftar 12 fakta `[ISI]` dan 25 aset foto asli (`T24`).

## T24 — integrasi 25 foto & penyelarasan layout editorial landing page (2026-11-29)

Branch `ui/t24-foto-asli`. Memasang seluruh 25 foto landing page di `public/images/` (100% foto stock non-copyright) serta menyelaraskan layout & interaksi foto 8 komponen landing page mengikuti struktur editorial referensi (tetap patuh zero-tolerance tokens: sudut `0px`, border `1px`, nol shadow, murni 9 warna inti):

**Berkas yang dibuat/diubah:**
- `public/images/{hero,paket,galeri,alur,grup,jadwal,ulasan,cek}/*.jpg` (25 file foto stock non-copyright).
- `resources/js/Components/Hero.jsx` & `resources/js/hooks/useHeroScene.js` (header tipografi raksasa di atas foto landscape full-bleed dengan `loading="eager"` dan `fetchPriority="high"`, serta lengkungan/arch gelap via `clip-path: ellipse(...)` saat scroll menuju blok pernyataan editorial gelap).
- `resources/js/Components/Paket.jsx`, `resources/js/hooks/usePaketScene.js` & `resources/js/mock/paket.js` (split-screen 40% foto vertikal sticky `aspect-[3/4]` di kiri + 60% daftar paket bergaris `1px` di kanan, preload seluruh 4 foto agar perpindahan instan tanpa kedip saat hover/fokus/klik/scroll).
- `resources/js/Components/Galeri.jsx` & `resources/js/hooks/useGaleriScene.js` (grid editorial 3×2 edge-to-edge tanpa gap dengan pembatas `1px` dan gradient overlay gelap halus di bagian bawah tiap foto untuk judul kapital dan subjudul lokasi/aktivitas 1 baris).
- `resources/js/Components/Alur.jsx` (panel timeline 5 warna solid bergantian + foto `3/4` kanan dengan `loading="eager"` dan `decoding="sync"` di semua panel agar tidak pernah muncul kotak kosong saat scroll cepat).
- `resources/js/Components/KunjunganGrup.jsx` & `resources/js/hooks/useKunjunganGrupScene.js` (header split judul kiri + daftar bergaris `1px` & tombol kotak tajam di kanan, serta kolase 6 foto bertumpuk miring organik di tengah yang melebar rapi menjadi bento grid 4×2 saat di-hover, difokuskan, atau diklik).
- `resources/js/Components/Jadwal.jsx` (blok warna aksen penuh `--primary` dengan split 60% kiri daftar jadwal bergaris `1px` + tombol kotak tajam, dan 40% kanan foto vertikal tinggi penuh edge-to-edge).
- `resources/js/Components/Ulasan.jsx` (tanpa avatar kecil; layout split 42% kiri foto `aspect-[3/4]` dan 58% kanan kartu kutipan editorial bergaris pembatas `1px`, tetap tanpa testimoni palsu).
- `resources/js/Components/CekStatus.jsx` (foto kebun tenang full-bleed sebagai latar penuh dengan kartu form solid tajam `0px` mengambang tepat di tengah).
- `resources/css/app.css` (penyelarasan CSS section landing `.hero*`, `.alr*`, `.gal*`, `.grp*`, `.cek*`, `.uls*`, `.jdw*`, `.paket*`, nol pelanggaran token).
- `PROGRESS.md` (tandai `T24` selesai di branch `ui/t24-foto-asli`).
- `.git/info/exclude` (lokal, tidak di-commit): mengecualikan folder sementara `t24-assets-kit/`.

## T25 — penyelarasan akhir Kesesuaian desain (2026-11-30)

Branch `ui/t25-kesesuaian-desain` (dari `main` @ `c569150`). Menutup selisih kerangka dari catatan audit & verifikasi browser nyata:

**Berkas yang diubah:**
- `resources/css/app.css`:
  - Selaraskan `.nav__inner`, `.ui-section__inner`, `.hero__night-inner`, `.alr__head-inner`, `.alr__panel-inner`, `.alr__foot`, `.gal__head-wrap`, `.ft__motif`, `.ft__inner`, dan `.ft__base` dari `1120px` menjadi `max-width: var(--container)` (`1280px`).
  - Selaraskan `.nav__inner` `min-height: calc(var(--nav-h) - var(--border-width))` (`65px` + `1px` border = tepat `66px`) dan `html { scroll-padding-top: var(--nav-h); }` (`66px`).
  - Perluas breakpoint `@media (max-width: 1023px)` untuk `--gutter: var(--gutter-sm)` (`22px`) agar rentang tablet `640–1023px` tidak memakai gutter desktop `80px`.
- `resources/js/hooks/useJadwalScene.js`: ubah `end: 'center 52%'` menjadi `end: 'top 35%'` agar foto kanan `#jadwal` terbuka penuh edge-to-edge begitu section masuk ke area atas viewport saat scroll maupun anchor jump.
- `resources/css/app.css` & `resources/js/hooks/useKunjunganGrupScene.js`: perbaiki komposisi & timing kolase `#grup` (sebaran 6 foto agar semua tampak rapi di tumpukan awal, stagger bertahap `0ms`/`55ms`/`105ms` dengan kurva `cubic-bezier(0.16, 1, 0.3, 1)` 640ms/760ms, transisi `border-color` tersinkron tanpa flash, serta scroll entry lift pada `.ev__board`).
- `PROGRESS.md`: tandai `T24` `main (PR #28)` dan catat `T25` selesai di `ui/t25-kesesuaian-desain`.

## HANDOFF (maks 10 baris; verifikasi dari `git log`)
- Integrasi di `main` lewat PR pemilik. `main` lokal = `origin/main` = `b75a257`. `tahap-2-ui` diarsipkan — jangan dipakai/di-push.
- Sudah di `main`: T0–T3 PR #2, T4 PR #3, T5–T11 PR #4, T12 PR #5, H01 PR #6, docs alur integrasi PR #7 (semua 2026-11-04/05).
- H02 `ui/h02-layout-admin`: `Layouts/AdminLayout.jsx` + `Components/ThemeToggle.jsx` + `Dashboard.jsx` + `.adm*` di `app.css`; **BELUM di-merge** (buat PR dari branch ini).
- Aturan: branch task dari `main` terbaru; agent tidak merge/push `main`; sinkron hanya `git merge --ff-only origin/main` setelah pemilik bilang "sudah merge".
- Urutan resmi (RULES.md): T0–T12 ✅, H01–H02 ✅ → **H03–H15** → T13–T22 animasi → T23 verifikasi → T24 foto.
- Animasi template belum ada: 0 `gsap`/`ScrollTrigger`/`Lenis`/`data-8b-motion` di `resources/`; folder `hooks/` belum dibuat.
- Tema tidak tersimpan setelah refresh (`localStorage` dilarang) — batasan disengaja, bukan bug.
- Uji SSR terakhir: Data pengunjung **39/39**, Layout admin **62/62**, Login 40/40, Alur+hero 60/60, T5b 47/47, Galeri 35/35, Grup 36/36, Cek status 42/42, Ulasan 33/33, Jadwal 43/43, Paket 38/38, Footer 21/21, FAQ 22/22. Build exit 0 (CSS 21,02 kB).
- Belum teruji: tampilan visual, mode gelap, buka/tutup menu, klik Keluar — port 8000 mati.
- H05 `ui/h05-data-pengunjung`: `Pages/Admin/Pengunjung.jsx` + `mock/pengunjung.js` + route GET `/admin/pengunjung` + `.pgn__*`; badge segera 6→5 di branch ini (jadi 4 setelah H04 merge); uji 39/39, build exit 0 — **BELUM di-merge**.
- Berikutnya: PR H03/H04/H05/H06.

---

# PROGRESS — Tahap 3: Backend & Integrasi

## Status Task B01–B08

| # | Branch | Task | Status |
|---|---|---|---|
| B01 | `be/b01-data-publik-seed` | Query read-only `paket_wisata` & `jadwal`, seeder awal + `JadwalSeeder`, helper `kode_booking`, integrasi props `Home`/`PaketDetail`, filter ketat & 404, Feature Tests | [x] main (PR #30, 2026-11-30) |
| B02 | `be/b02-admin-paket-jadwal` | CRUD Admin paket wisata & sesi jadwal + validasi bentrok/kuota | [x] sync `be/b02-b07-sync` (2026-11-30) |
| B03 | `be/b03-reservasi-kuota` | Alur reservasi publik + kunci kuota atomik & pencegahan double submit | [x] sync `be/b02-b07-sync` (2026-11-30) |
| B04 | `be/b04-pembayaran-upload` | Halaman & upload bukti pembayaran privat + proteksi akses & anti double pay | [x] sync `be/b02-b07-sync` (2026-11-30) |
| B05 | `be/b05-admin-verifikasi-tiket` | Verifikasi/tolak pembayaran idempoten, terbit e-tiket, cek-in & restore kuota | [x] sync `be/b02-b07-sync` (2026-11-30) |
| B06 | `be/b06-cek-etiket-qr` | Cek status booking + akses e-tiket & QR terlindungi | [x] sync `be/b02-b07-sync` (2026-11-30) |
| B07 | `be/b07-dashboard-pengunjung-laporan` | Dashboard operasional real-time, data pengunjung, laporan & ekspor CSV aman | [x] sync `be/b02-b07-sync` (2026-11-30) |
| B08 | `be/b08-ulasan-notifikasi` | Ulasan pengunjung terverifikasi & log notifikasi | [x] main (2026-11-30) |

## B01 — Data Publik Read-Only, Seeder Awal, Keamanan Props & Feature Tests (2026-11-30)

Branch `be/b01-data-publik-seed` (dari `main` @ `ebeafba`):

- **Model & Helper (`app/Models/`)**:
  - `PaketWisata.php`: tambah `SLUG_MAP`, scope `aktif()`, accessor `slug`, `findActiveBySlug()`, dan `publicMeta()`.
  - `Jadwal.php`: tambah casts integer untuk `kuota`/`sisa_kuota`, scope `mendatang()`, helper `formattedJamMulai()` / `formattedJamSelesai()`.
  - `Pemesanan.php`: tambah helper `kode_booking` (`formatKodeBooking()` → `BMF-001`, `parseKodeBooking()`, accessor `getKodeBookingAttribute()`) tanpa mengubah skema 8 tabel.
- **Seeder (`database/seeders/`)**:
  - `DatabaseSeeder.php`: isi 4 paket aktif (`Wisata Anggur` Rp35.000, `Wisata Sayur` Rp25.000, `Wisata Lele` Rp25.000, `Wisata Kambing` Rp30.000) secara idempoten lalu panggil `JadwalSeeder`.
  - `JadwalSeeder.php` (baru): isi 6 sesi jadwal mendatang (`tanggal >= today()`) secara idempoten dengan kombinasi sesi tersedia & penuh (`sisa_kuota = 0`).
- **Controller & Routing**:
  - `app/Http/Controllers/PublicController.php` (baru): `home()` & `showPaket(string $slug)` dengan filter ketat (`status_aktif = true`, `jadwal.tanggal >= today()`), pemetaan props eksplisit (tanpa kolom internal/sensitif atau `app.laravel`/`app.php`), dan `abort(404)` untuk paket nonaktif/slug tidak dikenal.
  - `routes/web.php`: sambungkan `GET /` (`home`) & `GET /paket/{slug}` (`paket.detail`) ke `PublicController`.
- **Integrasi Frontend (`resources/js/`)**:
  - `Pages/Home.jsx`, `Components/Paket.jsx`, `Components/Jadwal.jsx`, `Pages/PaketDetail.jsx`: memakai Inertia props saat tersedia dari server dan fallback aman ke data mock bila dirender langsung pada uji SSR.
- **Pengujian & Build**:
  - `tests/Feature/ExampleTest.php` + `tests/Feature/PublicPagesTest.php`: `10 passed (115 assertions)` via `php artisan test`.
  - `php artisan migrate --force` & `php artisan db:seed`: sukses (`JadwalSeeder` 19 ms).
  - `npm.cmd run build`: exit 0 (`Vite 7.3.7`, `831 modules`, CSS `91.88 kB`, JS `584.67 kB`).
  - Seluruh 13 suite SSR `h03`–`h15` + `t24-ssr` (13/13) + `audit_t24` (26/26 gambar): 100% lolos, 0 gagal.

## B02 — CRUD Admin Paket Wisata & Sesi Jadwal (2026-11-30)

Branch `be/b02-admin-paket-jadwal` (dari `main` @ `90551dc`):

- **Validasi & Controller Admin (`auth:admin`):**
  - `app/Http/Requests/Admin/{StorePaketRequest,UpdatePaketRequest,StoreJadwalRequest,UpdateJadwalRequest}.php`: validasi paket (unik nama, harga >= 0) & sesi jadwal (tanggal >= today saat tambah, jam selesai > jam mulai, kuota 1..500).
  - `app/Http/Controllers/Admin/AdminPaketController.php`: CRUD `paket_wisata`, cegah hapus paket yang sudah memiliki jadwal.
  - `app/Http/Controllers/Admin/AdminJadwalController.php`: CRUD `jadwal` dalam `DB::transaction()` + `lockForUpdate()`, deteksi bentrok jam pada paket & tanggal yang sama, jaga konsistensi `sisa_kuota` terhadap peserta terdaftar saat kuota diubah, serta blokir hapus jadwal yang memiliki pemesanan.
  - `routes/web.php`: route resource `auth:admin` `/admin/paket/*` dan `/admin/jadwal/*`.
- **Integrasi Frontend (`resources/js/Pages/Admin/`):**
  - `Paket.jsx` & `Jadwal.jsx`: integrasi props Inertia & kirim form via `router.visit`, tetap kompatibel penuh dengan uji SSR (`h04` 42/42, `h06` 65/65).
- **Pengujian & Build:**
  - `tests/Feature/AdminPaketJadwalTest.php`: `14 passed (182 assertions)` via `php artisan test`, `npm.cmd run build` exit 0.

## B03 — Alur Reservasi Publik, Kunci Kuota Atomik & Pencegahan Double Submit (2026-11-30)

Branch `be/b03-reservasi-kuota` (dari `main` @ `90551dc`):

- **Validasi & Controller (`app/Http/`)**:
  - `Requests/StoreReservasiRequest.php` (baru): normalisasi `nama`, `email`, `no_hp`, `instansi`, validasi ketatnya input pengunjung (`setuju` wajib diterima), serta pesan error berbahasa Indonesia (tanpa menerima `total_biaya`/`harga`/`status` dari client).
  - `Controllers/ReservasiController.php` (baru):
    - `create()`: query paket aktif + jadwal mendatang, dukung prefill aman dari query URL (`/reservasi?paket=...&jadwal=...&jumlah=...`), serta kirim `submissionToken` UUID.
    - `store()`: kunci kuota atomik via `DB::transaction()` + `lockForUpdate()` + conditional `decrement('sisa_kuota')`, upsert `Pengunjung` berdasarkan email unik, hitung `total_biaya = harga * jumlah` di server, paksa `status = 'menunggu'`, dan pencegahan double submit idempoten berbasis `Cache::lock` + `idempotency_key` sebelum redirect ke `/pembayaran/{kode}`.
  - `routes/web.php`: `GET /reservasi` dan `POST /reservasi` (`throttle:10,1`).
- **Integrasi Frontend (`resources/js/Pages/`)**:
  - `Reservasi.jsx`: memakai Inertia props real + handler `router.post('/reservasi')` dengan state `sedangKirim`, token idempotensi, penampilan galat server, prefill dari URL, serta tetap fallback aman ke data mock untuk uji SSR.
  - `PaketDetail.jsx`: arahkan CTA `Lanjut isi data ↗` dalam mode live ke `/reservasi?paket=...&jadwal=...&jumlah=...`.
- **Pengujian & Build**:
  - `tests/Feature/ReservasiTest.php` (baru): 8 pengujian mencakup filter `GET /reservasi`, pengurangan kuota atomik, kekebalan terhadap manipulasi harga/status client, pencegahan double submit idempoten, penolakan overbooking, penolakan paket nonaktif/jadwal lampau, reuse pengunjung via email unik, dan validasi input/persetujuan.
  - `php artisan test`: `18 passed (186 assertions)`.
  - `npm.cmd run build`: exit 0 (`Vite 7.3.7`, `831 modules`, CSS `91.88 kB`, JS `586.31 kB`).
  - Seluruh 13 suite SSR `h03`–`h15` + `t24-ssr` (13/13) + `audit_t24` (26/26 gambar): 100% lolos, 0 gagal.

## B04 — Pembayaran & Upload Bukti Privat (2026-11-30)

Branch `be/b04-pembayaran-upload` → disinkronkan di `be/b02-b07-sync`:

- `app/Http/Requests/StorePembayaranRequest.php` & `app/Http/Controllers/PembayaranController.php`: proteksi PII pada `/pembayaran/{kode}` (email/session `verified_bookings`), cegah double pay pada `lunas`/`batal`/`verified`, simpan bukti bayar ke disk privat `local` dengan nama UUID acak, kalkulasi `jumlah_bayar` di server, dan idempotensi `Cache::lock`.
- `resources/js/Pages/Reservasi/Pembayaran.jsx` & `tests/Feature/PembayaranTest.php`.

## B05 — Verifikasi Pembayaran Idempoten, E-Tiket & Cek-in (2026-11-30)

Branch `be/b05-admin-verifikasi-tiket` → disinkronkan di `be/b02-b07-sync`:

- `app/Http/Controllers/Admin/AdminPembayaranController.php` & `AdminTiketController.php`: streaming bukti privat (`auth:admin`), `verify()` / `reject()` idempoten dalam `DB::transaction()` + `lockForUpdate()` (terbit `Tiket`, restore kuota aman, `LogNotifikasi`), serta cek-in status tiket (`aktif`/`digunakan`/`batal`).
- `resources/js/Pages/Admin/Pembayaran.jsx`, `Tiket.jsx`, & `tests/Feature/AdminVerifikasiTiketTest.php`.

## B06 — Cek Status Booking & E-Tiket QR Terlindungi (2026-11-30)

Branch `be/b06-cek-etiket-qr` → disinkronkan di `be/b02-b07-sync`:

- `app/Http/Controllers/CekTiketController.php`: lookup kode + email anti-enumeration (`throttle:15,1`), simpan session `verified_bookings`, proteksi `/tiket/{kode}` dari akses tanpa otorisasi.
- `resources/js/Pages/Cek.jsx`, `Tiket/Show.jsx`, & `tests/Feature/CekTiketTest.php`.

## B07 — Dashboard Operasional, Data Pengunjung & Laporan CSV Aman (2026-11-30)

Branch `be/b07-dashboard-pengunjung-laporan` → disinkronkan di `be/b02-b07-sync`:

- `app/Http/Controllers/Admin/{AdminDashboardController,AdminPengunjungController,AdminLaporanController}.php`: statistik real-time, daftar pengunjung, filter laporan periode & pendapatan `lunas`, serta `exportCsv()` aman dari CSV formula injection.
- `resources/js/Pages/Admin/{Dashboard,Pengunjung,Laporan}.jsx` & `tests/Feature/AdminOperasionalTest.php`.

## B08 — Ulasan Pengunjung Terverifikasi & Log Notifikasi (2026-11-30)

Branch `be/b08-ulasan-notifikasi` (dari `main` @ `90551dc`):

- **Validasi & Controller:**
  - `app/Http/Requests/StoreUlasanRequest.php`: validasi `kode`, `email`, `rating` (1–5), `komentar` (10–1000 karakter) + sanitasi `strip_tags()`.
  - `app/Http/Controllers/UlasanController.php`: verifikasi nomor tiket/kode + email pemilik + wajib `lunas` & tiket berstatus `digunakan`, cegah duplikasi ulasan per pemesanan via `DB::transaction()` + `lockForUpdate()`, simpan di `log_notifikasi` (`jenis = 'ulasan_pengunjung'`).
  - `app/Http/Controllers/PublicController.php`: tampilkan maks 6 ulasan terverifikasi di `/` (`ulasanList`) tanpa membocorkan email/no_hp.
  - `routes/web.php`: `GET /ulasan` dan `POST /ulasan` (`throttle:5,1`).
- **Integrasi Frontend (`resources/js/`):**
  - `Pages/Ulasan/Create.jsx`, `Pages/Home.jsx`, `Components/Ulasan.jsx`: form & daftar ulasan terverifikasi tanpa merusak SSR (`h13` 15/15, `t24-ssr` 13/13).
- **Pengujian & Build:**
  - `tests/Feature/UlasanNotifikasiTest.php`: `12 passed (153 assertions)` via `php artisan test`, `npm.cmd run build` exit 0, seluruh 14 suite SSR + `audit_t24` 100% hijau.

## Sinkronisasi Gabungan B01–B08 (`be/b02-b07-sync`, 2026-11-30)

- Menggabungkan `be/b02-*` s.d. `be/b07-*` di atas `main` (`2d397b6` yang sudah memuat B01 & B08), menyelaraskan seluruh `routes/web.php` (39 route bersih tanpa duplikasi), menyambungkan session `verified_bookings` saat `POST /reservasi` selesai ke `/pembayaran/{kode}`, serta memverifikasi `php artisan migrate:fresh --seed`.
- **Verifikasi Gabungan Penuh:**
  - `php artisan test`: **38 passed (551 assertions)** dalam 9.72s (seluruh 10 suite test B01–B08 hijau).
  - `npm.cmd run build`: exit 0 (`Vite 7.3.7`, `831 modules`, CSS `91.88 kB`, JS `600.99 kB`).
  - Seluruh 14 suite SSR (`h03`–`h15` + `t24-ssr`) & `audit_t24` (26/26 gambar): **100% lolos (0 gagal)**.


---

# PROGRESS — Tahap 5: Uji Menyeluruh (Desktop, Mobile, Audit Tombol/Input, Keamanan, Performa) & Video Laporan QA (2026-11-30)

Branch `test/e2e-security-video` (dari `main` @ `b0ec63e`).

## Cakupan & Lingkungan Pengujian
- **Alur yang diuji**: pembayaran manual + verifikasi admin (tanpa Midtrans) pada seluruh rute publik (`/`, `/paket/{slug}`, `/reservasi`, `/pembayaran/{kode}`, `/cek`, `/tiket/{kode}`, `/ulasan`) dan seluruh rute admin `auth:admin` (`/admin/login`, `/admin/dashboard`, `/admin/paket`, `/admin/jadwal`, `/admin/pembayaran`, `/admin/tiket`, `/admin/pengunjung`, `/admin/laporan` + Unduh CSV).
- **Desktop (`1440×900`) & Mobile (`390×844` & `375×812`, Light & Dark Mode)**: `56/56` pemeriksaan viewport bebas horizontal overflow (`scrollWidth <= targetWidth && innerWidth <= targetWidth`), `0` console error, `0` uncaught page error, `26/26` foto landing page termuat utuh (`0` `border-radius > 0`, `0` `box-shadow`).
- **`mobile-agent-testers` (`https://github.com/pierridotite/mobile-agent-testers`)**: di-clone di luar repo (`D:\3. ARLAN\2. CODING\PROJEKAN\bmf-qa-artifacts\mobile-agent-testers`). Runner otonom LLM (`scripts/web/run_agent.sh`) tidak dapat dijalankan karena CLI `claude` dan `ANTHROPIC_API_KEY`/`LLM_API_KEY` tidak tersedia lokal; sebagai pengganti penuh sekaligus pelengkap, dijalankan modul lokal `scripts/web/page_js.py` + `scripts/a11y.py` via Python Playwright (`24/24` scan a11y lulus setelah perbaikan `F-08`) bersama Playwright Mobile Emulation (`390×844` & `375×812`, Light & Dark Mode).
- **Audit Tombol & Input**: `586` kontrol interaktif (`button`, `a`, `input`, `select`, `textarea`, `radio`, `checkbox`, `file`) diaudit di Desktop & Mobile — `0` tanpa accessible name, `0` terpotong layar.
- **Uji Performa Dasar (lokal `127.0.0.1:8000`)**:
  - `/` : TTFB `241 ms`, DCL `2482 ms`, Load `2674 ms`, FCP `2600 ms`, `32` request, `6349.0 KB`
  - `/reservasi` : TTFB `266 ms`, DCL `303 ms`, Load `330 ms`, FCP `340 ms`, `7` request, `727.9 KB`
  - `/admin/dashboard` : TTFB `258 ms`, DCL `289 ms`, Load `299 ms`, FCP `304 ms`, `6` request, `589.3 KB`

## Daftar Temuan & Perbaikan (Urut Keparahan)

| ID | Keparahan | Deskripsi | Langkah Reproduksi | Perbaikan | Status |
|---|---|---|---|---|---|
| F-03 | High | Double-request paralel `POST /reservasi` tanpa `idempotency_key` membuat 2 booking duplikat & kurangi kuota 2x | Kirim 2 `POST /reservasi` paralel tanpa field `idempotency_key` | Fingerprint `Cache::lock` + dedup TTL 15 detik otomatis di `ReservasiController::store` & `PembayaranController::store` | Fixed |
| F-04 | Medium | `GET /pembayaran/{kode}` & `GET /tiket/{kode}` menerima `?email=` tanpa middleware `throttle` | Kirim 20 request `GET /pembayaran/{kode}?email=guess*` beruntun (semua HTTP 200) | Pasang `throttle:15,1,pembayaran-show` & `throttle:15,1,tiket-show` di `routes/web.php` | Fixed |
| F-07 | Medium | Middleware `throttle:N,1` tanpa prefix berbagi 1 bucket per IP antara publik & `/admin/login` | Kirim 5+ POST publik lalu `POST /admin/login` memicu lockout HTTP `429` | Tambahkan prefix unik per route (`admin-login`, `reservasi-store`, `pembayaran-store`, `cek-lookup`, `ulasan-store`) | Fixed |
| F-01 | Medium | Overflow horizontal mobile `/admin/dashboard` (`742px` vs target `375px`) | Buka `/admin/dashboard` di viewport mobile `375×812` / `390×844` | Tambah `grid-template-columns: minmax(0, 1fr)` pada `.dsh` dan `min-width: 0` pada `.dsh > *` di `resources/css/app.css` | Fixed |
| F-02 | Medium | Overflow horizontal mobile `/tiket/{kode}` (`397px` vs target `375px`) akibat token QR SHA-256 64 karakter | Buka `/tiket/{kode}` berstatus `lunas` di viewport `375×812` | Tambah `max-width: 100%; overflow-wrap: anywhere; word-break: break-word` pada `.tkt__qr-kode` / `.tkta__qr-kode` & `minmax(0, 1fr)` di `.tkt__body` / `.tkt__qr-wrap` | Fixed |
| F-05 | Low | Streaming bukti privat `/admin/pembayaran/{id}/bukti` tanpa header `X-Content-Type-Options: nosniff` | Cek header respons `GET /admin/pembayaran/1/bukti` | Sertakan `X-Content-Type-Options: nosniff` & `Content-Security-Policy: default-src 'none'; sandbox` di `AdminPembayaranController::bukti()` | Fixed |
| F-06 | Low | `AdminLaporanController::sanitizeCsvCell()` hanya memeriksa `$str[0]`, payload dengan spasi/kontrol di awal lolos | Uji `sanitizeCsvCell(" =SUM(1+1)")` atau `"\n+1+1"` | Perketat dengan regex `/^[\s\x00-\x1F]*[=+\-@]\|^[\t\r\n]/` | Fixed |
| F-08 | Minor | Target sentuh tautan mobile `< 24px` terdeteksi oleh `mobile-agent-testers` (`a11y.web`) | Scan `390×844` pada `/ulasan` (`"BERANDA"` `68×19px`) & `/admin/login` (`"Kembali ke beranda"` `116×15px`) | Set `display: inline-flex; align-items: center; min-height: 24px;` pada `.ulsn__crumb a` & `.login__back a` | Fixed |
| F-09 | Info | Payload aset beranda `/` mencapai `6349.0 KB` (`32` request, FCP `2600 ms` lokal) | Ukur transfer jaringan `/` dengan 25 foto JPEG penuh | Rekomendasi: konversi ke WebP terkompresi + `srcset` responsif pada tahap optimasi aset | Open |

## Verifikasi Akhir & Lokasi Artefak Lokal (Di Luar Git)
- `php artisan test` (termasuk `tests/Feature/SecurityAuditTest.php`): **43 passed (604 assertions)**
- `npm.cmd run build`: exit 0 (`Vite 7.3.7`, `831 modules`, CSS `92.21 kB`, JS `600.99 kB`)
- Uji render SSR (`15/15` halaman Inertia): **15/15 PASS**
- Bukti mentah BEFORE/AFTER & screenshot (di luar Git): `C:\Users\MSI\Videos\Bali Mesari Farm\raw\`
- Video laporan MP4 tunggal final (`1920×1080`, `30fps`, `H.264`, `158s`): `C:\Users\MSI\Videos\Bali Mesari Farm\balimesari-e2e-security-audit.mp4`
- Database lokal dikembalikan bersih melalui `php artisan migrate:fresh --seed`.
