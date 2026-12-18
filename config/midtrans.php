<?php

$isProduction = filter_var(env('MIDTRANS_IS_PRODUCTION', false), FILTER_VALIDATE_BOOL);

return [
    'server_key' => (string) env('MIDTRANS_SERVER_KEY', ''),
    'client_key' => (string) env('MIDTRANS_CLIENT_KEY', ''),
    'is_production' => $isProduction,
    'is_sanitized' => filter_var(env('MIDTRANS_IS_SANITIZED', true), FILTER_VALIDATE_BOOL),
    'is_3ds' => filter_var(env('MIDTRANS_IS_3DS', true), FILTER_VALIDATE_BOOL),
    'signature_secret_key' => (string) (env('MIDTRANS_SIGNATURE_SECRET_KEY') ?: env('MIDTRANS_SERVER_KEY', '')),
    'snap_url' => $isProduction
        ? 'https://app.midtrans.com/snap/snap.js'
        : 'https://app.sandbox.midtrans.com/snap/snap.js',
];
