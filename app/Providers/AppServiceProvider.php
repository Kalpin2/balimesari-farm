<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('ulasan-lookup', function (Request $request) {
            $kode = trim((string) $request->query('kode', ''));
            $email = trim((string) $request->query('email', ''));
            if ($kode === '' && $email === '') {
                return Limit::none();
            }

            return Limit::perMinute(15)->by('ulasan-lookup:'.$request->ip());
        });
    }
}
