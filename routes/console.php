<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::call(function (): void {
    Cache::put(
        'bmf:scheduler:last_heartbeat',
        now()->timezone('Asia/Makassar')->toIso8601String(),
        now()->timezone('Asia/Makassar')->addDays(7)
    );
})->name('scheduler-heartbeat')->everyMinute();

Schedule::command('reservasi:expire-unpaid')
    ->everyFiveMinutes()
    ->withoutOverlapping();

Schedule::command('midtrans:reconcile')
    ->everyFifteenMinutes()
    ->withoutOverlapping();
