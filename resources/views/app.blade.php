<!DOCTYPE html>
<!--
  Desain UI/UX Bali Mesari Farm — diadaptasi dari referensi 8B Florist Template (MIT License).
  Lihat THIRD_PARTY/florist-template/LICENSE dan CREDITS.md.
-->
@php
    $seo = $page['props']['seo'] ?? app(\App\Services\SeoService::class)->forDefault(request());
@endphp
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title inertia>{{ $seo['title'] ?? config('app.name', 'Bali Mesari Farm') }}</title>
        <meta inertia="description" name="description" content="{{ $seo['description'] ?? '' }}">
        <meta inertia="robots" name="robots" content="{{ $seo['robots'] ?? 'index, follow' }}">
        @if (! empty($seo['canonical']))
            <link inertia="canonical" rel="canonical" href="{{ $seo['canonical'] }}">
        @endif
        <meta inertia="og:type" property="og:type" content="{{ $seo['ogType'] ?? 'website' }}">
        <meta inertia="og:site_name" property="og:site_name" content="{{ $seo['siteName'] ?? 'Bali Mesari Farm' }}">
        <meta inertia="og:locale" property="og:locale" content="id_ID">
        <meta inertia="og:title" property="og:title" content="{{ $seo['ogTitle'] ?? ($seo['title'] ?? '') }}">
        <meta inertia="og:description" property="og:description" content="{{ $seo['ogDescription'] ?? ($seo['description'] ?? '') }}">
        @if (! empty($seo['ogUrl']))
            <meta inertia="og:url" property="og:url" content="{{ $seo['ogUrl'] }}">
        @endif
        @if (! empty($seo['ogImage']))
            <meta inertia="og:image" property="og:image" content="{{ $seo['ogImage'] }}">
        @endif
        <meta inertia="twitter:card" name="twitter:card" content="{{ $seo['twitterCard'] ?? 'summary_large_image' }}">
        <meta inertia="twitter:title" name="twitter:title" content="{{ $seo['ogTitle'] ?? ($seo['title'] ?? '') }}">
        <meta inertia="twitter:description" name="twitter:description" content="{{ $seo['ogDescription'] ?? ($seo['description'] ?? '') }}">
        @if (! empty($seo['ogImage']))
            <meta inertia="twitter:image" name="twitter:image" content="{{ $seo['ogImage'] }}">
        @endif
        @if (! empty($seo['preloadImage']))
            <link inertia="preload-lcp" rel="preload" as="image" href="{{ $seo['preloadImage'] }}" @if (! empty($seo['preloadImageType'])) type="{{ $seo['preloadImageType'] }}" @endif fetchpriority="high">
        @endif
        <link rel="icon" href="data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2064%2064'%3E%3Crect%20width%3D'64'%20height%3D'64'%20fill%3D'%231B7A2C'%2F%3E%3Ctext%20x%3D'32'%20y%3D'45'%20font-family%3D'Arial%2CHelvetica%2Csans-serif'%20font-size%3D'36'%20font-weight%3D'800'%20text-anchor%3D'middle'%20fill%3D'%23FDFDFB'%3EB%3C%2Ftext%3E%3C%2Fsvg%3E">
        @if (! empty($seo['jsonLdJson']))
            <script inertia="json-ld" type="application/ld+json">{!! $seo['jsonLdJson'] !!}</script>
        @endif
        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.jsx'])
        @inertiaHead
    </head>
    <body>
        @inertia
    </body>
</html>
