<?php

use App\Http\Controllers\MidtransPaymentController;
use Illuminate\Support\Facades\Route;

Route::post('/webhooks/midtrans', [MidtransPaymentController::class, 'webhook'])
    ->name('webhooks.midtrans');
