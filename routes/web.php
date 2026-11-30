<?php

use App\Http\Controllers\AdminAuthController;
use App\Http\Controllers\Admin\AdminPembayaranController;
use App\Http\Controllers\Admin\AdminTiketController;
use App\Http\Controllers\PublicController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', [PublicController::class, 'home'])->name('home');

Route::get('/cek', function () {
    return Inertia::render('Cek');
})->name('cek');

Route::get('/reservasi', function () {
    return Inertia::render('Reservasi');
})->name('reservasi');

Route::get('/paket/{slug}', [PublicController::class, 'showPaket'])->name('paket.detail');

Route::get('/tiket', function () {
    return Inertia::render('Tiket/Show', [
        'kode' => 'BMF-003',
    ]);
})->name('tiket.index');

Route::get('/tiket/{kode}', function (string $kode) {
    return Inertia::render('Tiket/Show', [
        'kode' => $kode,
    ]);
})->name('tiket.show');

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

Route::get('/admin/tiket', [AdminTiketController::class, 'index'])
    ->middleware('auth:admin')->name('admin.tiket');
Route::patch('/admin/tiket/{tiket}/status', [AdminTiketController::class, 'updateStatus'])
    ->middleware('auth:admin')->name('admin.tiket.status');

Route::get('/admin/pembayaran', [AdminPembayaranController::class, 'index'])
    ->middleware('auth:admin')->name('admin.pembayaran');
Route::get('/admin/pembayaran/{pembayaran}/bukti', [AdminPembayaranController::class, 'bukti'])
    ->middleware('auth:admin')->name('admin.pembayaran.bukti');
Route::post('/admin/pembayaran/{pembayaran}/verify', [AdminPembayaranController::class, 'verify'])
    ->middleware('auth:admin')->name('admin.pembayaran.verify');
Route::post('/admin/pembayaran/{pembayaran}/reject', [AdminPembayaranController::class, 'reject'])
    ->middleware('auth:admin')->name('admin.pembayaran.reject');

Route::get('/admin/laporan', function () {
    return Inertia::render('Admin/Laporan');
})->middleware('auth:admin')->name('admin.laporan');
