<?php

declare(strict_types=1);

use Illuminate\Contracts\Console\Kernel;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

// 1. Siapkan direktori writable di /tmp (filesystem /var/task di Vercel bersifat read-only)
$tmpStorage = '/tmp/storage';
$tmpDirs = [
    $tmpStorage.'/app/private/bukti-bayar',
    $tmpStorage.'/app/public',
    $tmpStorage.'/framework/cache/data',
    $tmpStorage.'/framework/sessions',
    $tmpStorage.'/framework/views',
    $tmpStorage.'/logs',
];

foreach ($tmpDirs as $dir) {
    if (! is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }
}

// 2. Pastikan APP_KEY selalu valid & konsisten antar invocation serverless
$appKey = getenv('APP_KEY') ?: ($_ENV['APP_KEY'] ?? '');
if ($appKey === '') {
    $seed = getenv('VERCEL_PROJECT_PRODUCTION_URL') ?: (getenv('VERCEL_URL') ?: 'bmf-vercel-demo-2026');
    $appKey = 'base64:'.base64_encode(hash('sha256', 'bmf-demo-key:'.$seed, true));
    putenv("APP_KEY={$appKey}");
    $_ENV['APP_KEY'] = $appKey;
    $_SERVER['APP_KEY'] = $appKey;
}

// 3. Sinkronkan APP_URL otomatis dari VERCEL_URL bila belum diset
if ((getenv('APP_URL') ?: '') === '' && (getenv('VERCEL_URL') ?: '') !== '') {
    $vercelUrl = 'https://'.ltrim((string) getenv('VERCEL_URL'), '/');
    putenv("APP_URL={$vercelUrl}");
    $_ENV['APP_URL'] = $vercelUrl;
    $_SERVER['APP_URL'] = $vercelUrl;
}

require __DIR__.'/../vendor/autoload.php';

/** @var \Illuminate\Foundation\Application $app */
$app = require __DIR__.'/../bootstrap/app.php';
$app->useStoragePath($tmpStorage);

// 4. Auto-migrate + DemoSeeder sekali per cold-start jika memakai SQLite di /tmp
$dbConn = getenv('DB_CONNECTION') ?: ($_ENV['DB_CONNECTION'] ?? 'sqlite');
$dbPath = getenv('DB_DATABASE') ?: ($_ENV['DB_DATABASE'] ?? '/tmp/database.sqlite');

if ($dbConn === 'sqlite') {
    $needsInit = ! file_exists($dbPath) || filesize($dbPath) === 0;
    if ($needsInit) {
        if (! is_dir(dirname($dbPath))) {
            @mkdir(dirname($dbPath), 0775, true);
        }

        $lockHandle = @fopen('/tmp/bmf-sqlite-init.lock', 'c');
        if ($lockHandle) {
            @flock($lockHandle, LOCK_EX);
        }

        if (! file_exists($dbPath) || filesize($dbPath) === 0) {
            @touch($dbPath);

            $console = $app->make(Kernel::class);
            $console->bootstrap();
            $console->call('migrate', ['--force' => true]);

            if ((getenv('SEED_ADMIN_USERNAME') ?: '') === '') {
                putenv('SEED_ADMIN_USERNAME=superadmin');
                $_ENV['SEED_ADMIN_USERNAME'] = 'superadmin';
            }
            if ((getenv('SEED_ADMIN_PASSWORD') ?: '') === '') {
                putenv('SEED_ADMIN_PASSWORD=supersebenarnya#2026');
                $_ENV['SEED_ADMIN_PASSWORD'] = 'supersebenarnya#2026';
            }

            $console->call('db:seed', ['--force' => true]);

            if (filter_var(getenv('APP_DEMO_MODE') ?: 'true', FILTER_VALIDATE_BOOLEAN)) {
                $console->call('db:seed', ['--class' => 'DemoSeeder', '--force' => true]);
            }
        }

        if ($lockHandle) {
            @flock($lockHandle, LOCK_UN);
            @fclose($lockHandle);
        }
    }
}

$app->handleRequest(Request::capture());
