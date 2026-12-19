<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (function_exists('header_remove')) {
            @header_remove('X-Powered-By');
        }
        $response->headers->remove('X-Powered-By');

        if (! config('app.debug') || app()->environment('production')) {
            $response->headers->remove('X-Inertia-Devtools-Id');
            $response->headers->remove('X-Inertia-Devtools-Parent-Out');
        }

        if (! $response->headers->has('X-Frame-Options')) {
            $response->headers->set('X-Frame-Options', 'SAMEORIGIN');
        }
        if (! $response->headers->has('X-Content-Type-Options')) {
            $response->headers->set('X-Content-Type-Options', 'nosniff');
        }
        if (! $response->headers->has('Referrer-Policy')) {
            $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        }
        if (! $response->headers->has('Permissions-Policy')) {
            $response->headers->set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
        }

        if ($request->isSecure() || (app()->environment('production') && str_starts_with((string) config('app.url'), 'https://'))) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        // Preserve stricter per-route CSP headers (e.g. proof downloads with "default-src 'none'; sandbox").
        if (! $response->headers->has('Content-Security-Policy')) {
            $response->headers->set('Content-Security-Policy', $this->buildCsp());
        }

        return $response;
    }

    private function buildCsp(): string
    {
        $isLocal = app()->environment('local');
        $midtransSnapOrigins = 'https://app.sandbox.midtrans.com https://app.midtrans.com';
        $midtransApiOrigins = 'https://api.sandbox.midtrans.com https://api.midtrans.com';

        $scriptSrc = "'self' {$midtransSnapOrigins}";
        $styleSrc = "'self' 'unsafe-inline'";
        $imgSrc = "'self' data: blob: {$midtransSnapOrigins}";
        $fontSrc = "'self' data:";
        $connectSrc = "'self' {$midtransSnapOrigins} {$midtransApiOrigins}";
        $frameSrc = "'self' {$midtransSnapOrigins}";

        if ($isLocal) {
            $viteHttp = 'http://localhost:5173 http://127.0.0.1:5173';
            $viteWs = 'ws://localhost:5173 ws://127.0.0.1:5173';
            $scriptSrc .= " 'unsafe-inline' 'unsafe-eval' {$viteHttp}";
            $styleSrc .= " {$viteHttp}";
            $connectSrc .= " {$viteHttp} {$viteWs}";
            $fontSrc .= " {$viteHttp}";
        }

        $directives = [
            "default-src 'self'",
            "base-uri 'self'",
            "object-src 'none'",
            "frame-ancestors 'self'",
            "form-action 'self'",
            "script-src {$scriptSrc}",
            "style-src {$styleSrc}",
            "img-src {$imgSrc}",
            "font-src {$fontSrc}",
            "connect-src {$connectSrc}",
            "frame-src {$frameSrc}",
            "worker-src 'self' blob:",
            "media-src 'self' blob: mediastream:",
        ];

        return implode('; ', $directives);
    }
}
