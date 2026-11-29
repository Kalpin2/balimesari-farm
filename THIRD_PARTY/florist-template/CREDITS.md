# Credits — Third-Party Template & Libraries

Atribusi pihak ketiga untuk implementasi UI/UX Tahap 2 **Bali Mesari Farm**.

## Desain Referensi Template
- **8B Florist Website Template** — https://8b.com/ (Source: https://github.com/8bsite/florist-website-template)
  - Lisensi: MIT License (lihat `LICENSE` di folder ini).
  - Dipakai sebagai referensi struktur section dan koreografi animasi scroll (ditulis ulang seluruhnya sebagai komponen React/Inertia + CSS tokens Bali Mesari Farm).

## Library Animasi (CDN jsDelivr)
Dimuat melalui `resources/views/app.blade.php` khusus untuk halaman beranda (`Home.jsx`):
- **GSAP 3.13.0** & **ScrollTrigger 3.13.0** — GreenSock Standard "No Charge" License (https://gsap.com/standard-license)
  - `https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js`
  - `https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/ScrollTrigger.min.js`
- **Lenis 1.3.4** — darkroom.engineering, MIT License (https://github.com/darkroomengineering/lenis)
  - `https://cdn.jsdelivr.net/npm/lenis@1.3.4/dist/lenis.min.js`

## Catatan Aset Foto & Font
- **Foto Unsplash bawaan template (27 foto)**: **TIDAK digunakan**. Seluruh slot foto memakai kontainer placeholder `Photo.jsx` hingga aset foto asli Bali Mesari Farm dipasang pada task `T24`.
- **Google Fonts bawaan template**: **TIDAK digunakan**. Seluruh tipografi memakai font sistem (`Arial`, `Georgia`, `Segoe Script`).
