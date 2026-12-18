<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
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
        if (
            str_starts_with((string) config('app.url'), 'https://')
            || request()->header('x-forwarded-proto') === 'https'
        ) {
            URL::forceScheme('https');
        }

        RateLimiter::for('ulasan-lookup', function (Request $request) {
            $kode = trim((string) $request->query('kode', ''));
            $email = trim((string) $request->query('email', ''));
            if ($kode === '' && $email === '') {
                return Limit::none();
            }

            return Limit::perMinute(15)->by('ulasan-lookup:'.$request->ip());
        });

        RateLimiter::for('admin-login', function (Request $request) {
            $username = strtolower(trim((string) $request->input('username', '')));
            $limits = [
                Limit::perMinute(5)->by('admin-login:ip:'.$request->ip()),
            ];

            if ($username !== '') {
                $limits[] = Limit::perMinute(5)->by('admin-login:user:'.$username);
            }

            return $limits;
        });
    }
}
