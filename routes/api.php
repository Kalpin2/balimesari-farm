<?php

use App\Http\Controllers\MidtransPaymentController;
use Illuminate\Support\Facades\Route;

Route::post('/webhooks/midtrans', [MidtransPaymentController::class, 'webhook'])
    ->middleware('throttle:120,1,midtrans-webhook')
    ->name('webhooks.midtrans');
