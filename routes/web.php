<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('Home', [
        'app' => [
            'laravel' => app()->version(),
            'php' => PHP_VERSION,
        ],
    ]);
})->name('home');
