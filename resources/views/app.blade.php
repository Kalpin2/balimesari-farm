<!DOCTYPE html>
<!--
  Desain UI/UX Bali Mesari Farm — diadaptasi dari referensi 8B Florist Template (MIT License).
  Lihat THIRD_PARTY/florist-template/LICENSE dan CREDITS.md.
-->
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="description" content="Reservasi kunjungan agrowisata Bali Mesari Farm di Kesiman, Denpasar Timur — kebun anggur, sayur, kolam lele, dan peternakan kambing.">
        <meta property="og:type" content="website">
        <meta property="og:locale" content="id_ID">
        <meta property="og:title" content="Bali Mesari Farm — Agrowisata & Reservasi Kunjungan">
        <meta property="og:description" content="Pesan tiket kunjungan agrowisata keluarga dan edukasi di Kelurahan Kesiman, Denpasar Timur.">
        <meta name="twitter:card" content="summary">
        <link rel="icon" href="data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2064%2064'%3E%3Crect%20width%3D'64'%20height%3D'64'%20fill%3D'%231B7A2C'%2F%3E%3Ctext%20x%3D'32'%20y%3D'45'%20font-family%3D'Arial%2CHelvetica%2Csans-serif'%20font-size%3D'36'%20font-weight%3D'800'%20text-anchor%3D'middle'%20fill%3D'%23FDFDFB'%3EB%3C%2Ftext%3E%3C%2Fsvg%3E">
        <title inertia>{{ config('app.name', 'Laravel') }}</title>
        <script src="https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js" defer></script>
        <script src="https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/ScrollTrigger.min.js" defer></script>
        <script src="https://cdn.jsdelivr.net/npm/lenis@1.3.4/dist/lenis.min.js" defer></script>
        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.jsx'])
        @inertiaHead
    </head>
    <body>
        @inertia
    </body>
</html>
