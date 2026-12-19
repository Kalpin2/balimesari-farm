<?php

use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AdminJadwalController;
use App\Http\Controllers\Admin\AdminLaporanController;
use App\Http\Controllers\Admin\AdminPaketController;
use App\Http\Controllers\Admin\AdminPembayaranController;
use App\Http\Controllers\Admin\AdminPengunjungController;
use App\Http\Controllers\Admin\AdminTiketController;
use App\Http\Controllers\Admin\AdminTrashController;
use App\Http\Controllers\AdminAuthController;
use App\Http\Controllers\CekTiketController;
use App\Http\Controllers\MidtransPaymentController;
use App\Http\Controllers\PembayaranController;
use App\Http\Controllers\PublicController;
use App\Http\Controllers\ReservasiController;
use App\Http\Controllers\SeoController;
use App\Http\Controllers\UlasanController;
use Illuminate\Support\Facades\Route;

Route::get('/sitemap.xml', [SeoController::class, 'sitemap'])->name('seo.sitemap');
Route::get('/robots.txt', [SeoController::class, 'robots'])->name('seo.robots');
Route::get('/llms.txt', [SeoController::class, 'llms'])->name('seo.llms');

Route::get('/', [PublicController::class, 'home'])->name('home');
Route::get('/kebijakan-privasi', [PublicController::class, 'privasi'])->name('legal.privasi');
Route::get('/syarat-ketentuan', [PublicController::class, 'syarat'])->name('legal.syarat');

Route::get('/cek', [CekTiketController::class, 'cekIndex'])->name('cek');
Route::post('/cek', [CekTiketController::class, 'cekLookup'])
    ->middleware('throttle:15,1,cek-lookup')
    ->name('cek.lookup');

Route::get('/reservasi', [ReservasiController::class, 'create'])->name('reservasi');
Route::post('/reservasi', [ReservasiController::class, 'store'])
    ->middleware('throttle:10,1,reservasi-store')
    ->name('reservasi.store');

Route::get('/paket/{slug}', [PublicController::class, 'showPaket'])->name('paket.detail');

Route::get('/tiket', [CekTiketController::class, 'showTiket'])->name('tiket.index');
Route::get('/tiket/{kode}', [CekTiketController::class, 'showTiket'])
    ->middleware('throttle:15,1,tiket-show')
    ->name('tiket.show');
Route::post('/tiket/{kode}/verifikasi', [CekTiketController::class, 'verifyTiketAccess'])
    ->middleware('throttle:15,1,tiket-show')
    ->name('tiket.verify');

Route::get('/ulasan', [UlasanController::class, 'create'])
    ->middleware('throttle:ulasan-lookup')
    ->name('ulasan.create');
Route::post('/ulasan/verifikasi', [UlasanController::class, 'verifyLookup'])
    ->middleware('throttle:15,1,ulasan-lookup')
    ->name('ulasan.verify');
Route::post('/ulasan', [UlasanController::class, 'store'])
    ->middleware('throttle:5,1,ulasan-store')
    ->name('ulasan.store');

Route::get('/pembayaran', [PembayaranController::class, 'show'])->name('pembayaran.show');
Route::get('/pembayaran/{kode}', [PembayaranController::class, 'show'])
    ->middleware('throttle:15,1,pembayaran-show')
    ->name('pembayaran.kode');
Route::post('/pembayaran/{kode}/verifikasi', [PembayaranController::class, 'verifyAccess'])
    ->middleware('throttle:15,1,pembayaran-show')
    ->name('pembayaran.verify');
Route::post('/pembayaran/{kode}', [PembayaranController::class, 'store'])
    ->middleware('throttle:10,1,pembayaran-store')
    ->name('pembayaran.store');

Route::prefix('api')->group(function () {
    Route::post('/payments/snap-token', [MidtransPaymentController::class, 'snapToken'])
        ->middleware('throttle:20,1,midtrans-snap')
        ->name('api.payments.snap-token');
    Route::post('/reservations/{id}/sync-payment', [MidtransPaymentController::class, 'syncPayment'])
        ->middleware('throttle:30,1,midtrans-sync')
        ->name('api.reservations.sync-payment');
    Route::post('/reservations/{id}/cancel', [MidtransPaymentController::class, 'cancel'])
        ->middleware('throttle:15,1,midtrans-cancel')
        ->name('api.reservations.cancel');
    Route::post('/reservations/{id}/request-refund', [MidtransPaymentController::class, 'requestRefund'])
        ->middleware('throttle:15,1,midtrans-refund-request')
        ->name('api.reservations.request-refund');
    Route::post('/admin/reservations/{id}/refund', [MidtransPaymentController::class, 'adminRefund'])
        ->middleware(['auth:admin', 'superadmin'])
        ->name('api.admin.reservations.refund');
    Route::post('/admin/reservations/{id}/reject-refund', [MidtransPaymentController::class, 'adminRejectRefund'])
        ->middleware(['auth:admin', 'superadmin'])
        ->name('api.admin.reservations.reject-refund');
    Route::post('/admin/reservations/{id}/reconcile-refund', [MidtransPaymentController::class, 'adminReconcileRefund'])
        ->middleware(['auth:admin', 'superadmin'])
        ->name('api.admin.reservations.reconcile-refund');
    Route::post('/admin/reservations/{id}/resend-etiket', [AdminPembayaranController::class, 'resendEtiket'])
        ->middleware('auth:admin')
        ->name('api.admin.reservations.resend-etiket');
});

Route::redirect('/admin', '/admin/dashboard');

Route::middleware('guest:admin')->group(function () {
    Route::get('/admin/login', [AdminAuthController::class, 'create'])->name('login');
    Route::post('/admin/login', [AdminAuthController::class, 'store'])
        ->middleware('throttle:admin-login')
        ->name('login.store');
});

Route::post('/admin/logout', [AdminAuthController::class, 'destroy'])
    ->middleware('auth:admin')
    ->name('logout');

Route::get('/admin/dashboard', [AdminDashboardController::class, 'index'])
    ->middleware('auth:admin')->name('admin.dashboard');

Route::get('/admin/paket', [AdminPaketController::class, 'index'])
    ->middleware('auth:admin')->name('admin.paket');
Route::post('/admin/paket', [AdminPaketController::class, 'store'])
    ->middleware(['auth:admin', 'superadmin'])->name('admin.paket.store');
Route::put('/admin/paket/{paket}', [AdminPaketController::class, 'update'])
    ->middleware(['auth:admin', 'superadmin'])->name('admin.paket.update');
Route::delete('/admin/paket/{paket}', [AdminPaketController::class, 'destroy'])
    ->middleware(['auth:admin', 'superadmin'])->name('admin.paket.destroy');

Route::get('/admin/pengunjung', [AdminPengunjungController::class, 'index'])
    ->middleware('auth:admin')->name('admin.pengunjung');

Route::get('/admin/jadwal', [AdminJadwalController::class, 'index'])
    ->middleware('auth:admin')->name('admin.jadwal');
Route::post('/admin/jadwal', [AdminJadwalController::class, 'store'])
    ->middleware('auth:admin')->name('admin.jadwal.store');
Route::post('/admin/jadwal/bulk', [AdminJadwalController::class, 'bulkStore'])
    ->middleware('auth:admin')->name('admin.jadwal.bulk');
Route::delete('/admin/jadwal/tutup-tanggal', [AdminJadwalController::class, 'closeDate'])
    ->middleware(['auth:admin', 'superadmin'])->name('admin.jadwal.close-date');
Route::put('/admin/jadwal/{jadwal}', [AdminJadwalController::class, 'update'])
    ->middleware('auth:admin')->name('admin.jadwal.update');
Route::delete('/admin/jadwal/{jadwal}', [AdminJadwalController::class, 'destroy'])
    ->middleware('auth:admin')->name('admin.jadwal.destroy');

Route::get('/admin/tiket', [AdminTiketController::class, 'index'])
    ->middleware('auth:admin')->name('admin.tiket');
Route::post('/admin/tiket/scan', [AdminTiketController::class, 'scan'])
    ->middleware('auth:admin')->name('admin.tiket.scan');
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
Route::delete('/admin/pemesanan/{pemesanan}', [AdminPembayaranController::class, 'destroy'])
    ->middleware(['auth:admin', 'superadmin'])->name('admin.pemesanan.destroy');

Route::get('/admin/tempat-sampah', [AdminTrashController::class, 'index'])
    ->middleware(['auth:admin', 'superadmin'])->name('admin.trash');
Route::post('/admin/tempat-sampah/{type}/{id}/restore', [AdminTrashController::class, 'restore'])
    ->whereIn('type', ['paket', 'jadwal', 'pemesanan', 'tiket'])
    ->whereNumber('id')
    ->middleware(['auth:admin', 'superadmin'])->name('admin.trash.restore');
Route::delete('/admin/tempat-sampah/{type}/{id}/force', [AdminTrashController::class, 'forceDelete'])
    ->whereIn('type', ['paket', 'jadwal', 'pemesanan', 'tiket'])
    ->whereNumber('id')
    ->middleware(['auth:admin', 'superadmin'])->name('admin.trash.force-delete');

Route::get('/admin/laporan', [AdminLaporanController::class, 'index'])
    ->middleware('auth:admin')->name('admin.laporan');
Route::get('/admin/laporan/export', [AdminLaporanController::class, 'exportCsv'])
    ->middleware(['auth:admin', 'superadmin'])->name('admin.laporan.export');
