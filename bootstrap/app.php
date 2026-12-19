<?php

use App\Http\Middleware\EnsureSuperadmin;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SecurityHeaders;
use App\Services\SeoService;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $trustedProxies = trim((string) env('TRUSTED_PROXIES', ''));
        if ($trustedProxies !== '') {
            $middleware->trustProxies(
                at: $trustedProxies === '*'
                    ? '*'
                    : array_values(array_filter(array_map('trim', explode(',', $trustedProxies))))
            );
        }

        $middleware->alias([
            'superadmin' => EnsureSuperadmin::class,
        ]);

        $middleware->validateCsrfTokens(except: [
            'api/webhooks/midtrans',
        ]);

        $middleware->append(SecurityHeaders::class);

        $middleware->web(append: [
            HandleInertiaRequests::class,
        ]);

        $middleware->redirectGuestsTo(fn () => route('login'));
        $middleware->redirectUsersTo(fn () => route('admin.dashboard'));
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->respond(function (Response $response, Throwable $exception, Request $request): Response {
            if ($response->getStatusCode() === 419) {
                $message = 'Halaman terlalu lama dibuka, silakan muat ulang dan coba lagi.';

                if ($request->expectsJson() || $request->is('api/*')) {
                    return response()->json(['message' => $message], 419);
                }

                return redirect()->back()->with('error', $message);
            }

            if ($response->getStatusCode() === 404 && ! $request->expectsJson()) {
                $seo = app(SeoService::class)->forNoIndex(
                    $request,
                    'Halaman Tidak Ditemukan (404) — Bali Mesari Farm',
                    'Halaman yang Anda cari tidak tersedia atau telah dipindahkan di Bali Mesari Farm.'
                );

                return Inertia::render('Errors/NotFound', [
                    'status' => 404,
                    'seo' => $seo,
                ])
                    ->toResponse($request)
                    ->setStatusCode(404);
            }

            return $response;
        });
    })->create();
