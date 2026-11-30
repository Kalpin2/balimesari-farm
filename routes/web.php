<?php

use App\Http\Controllers\AdminAuthController;
use App\Http\Controllers\CekTiketController;
use App\Http\Controllers\PublicController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', [PublicController::class, 'home'])->name('home');

Route::get('/cek', [CekTiketController::class, 'cekIndex'])->name('cek');
Route::post('/cek', [CekTiketController::class, 'cekLookup'])
    ->middleware('throttle:15,1')
    ->name('cek.lookup');

Route::get('/reservasi', function () {
    return Inertia::render('Reservasi');
})->name('reservasi');

Route::get('/paket/{slug}', [PublicController::class, 'showPaket'])->name('paket.detail');

Route::get('/tiket', [CekTiketController::class, 'showTiket'])->name('tiket.index');
Route::get('/tiket/{kode}', [CekTiketController::class, 'showTiket'])->name('tiket.show');

Route::get('/ulasan', function () {
    return Inertia::render('Ulasan/Create');
})->name('ulasan.create');

Route::get('/pembayaran', function () {
    return Inertia::render('Reservasi/Pembayaran', [
        'kode' => 'BMF-001',
    ]);
})->name('pembayaran.show');

Route::get('/pembayaran/{kode}', function (string $kode) {
    return Inertia::render('Reservasi/Pembayaran', [
        'kode' => $kode,
    ]);
})->name('pembayaran.kode');

Route::middleware('guest:admin')->group(function () {
    Route::get('/admin/login', [AdminAuthController::class, 'create'])->name('login');
    Route::post('/admin/login', [AdminAuthController::class, 'store'])
        ->middleware('throttle:5,1')
        ->name('login.store');
});

Route::post('/admin/logout', [AdminAuthController::class, 'destroy'])
    ->middleware('auth:admin')
    ->name('logout');

Route::get('/admin/dashboard', function () {
    return Inertia::render('Admin/Dashboard');
})->middleware('auth:admin')->name('admin.dashboard');

Route::get('/admin/paket', function () {
    return Inertia::render('Admin/Paket');
})->middleware('auth:admin')->name('admin.paket');

Route::get('/admin/pengunjung', function () {
    return Inertia::render('Admin/Pengunjung');
})->middleware('auth:admin')->name('admin.pengunjung');

Route::get('/admin/jadwal', function () {
    return Inertia::render('Admin/Jadwal');
})->middleware('auth:admin')->name('admin.jadwal');

Route::get('/admin/tiket', function () {
    return Inertia::render('Admin/Tiket');
})->middleware('auth:admin')->name('admin.tiket');

Route::get('/admin/pembayaran', function () {
    return Inertia::render('Admin/Pembayaran');
})->middleware('auth:admin')->name('admin.pembayaran');

Route::get('/admin/laporan', function () {
    return Inertia::render('Admin/Laporan');
})->middleware('auth:admin')->name('admin.laporan');
