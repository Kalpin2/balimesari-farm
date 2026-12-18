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

// 2. Pastikan APP_KEY wajib diset secara eksplisit (S2: tolak kunci deterministik)
$appKey = getenv('APP_KEY') ?: ($_ENV['APP_KEY'] ?? '');
if ($appKey === '') {
    throw new RuntimeException('APP_KEY wajib diset pada environment variable sebelum menjalankan aplikasi.');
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

            $appEnv = getenv('APP_ENV') ?: ($_ENV['APP_ENV'] ?? 'production');
            $demoMode = filter_var(getenv('APP_DEMO_MODE') ?: 'false', FILTER_VALIDATE_BOOLEAN);

            if ((getenv('SEED_ADMIN_USERNAME') ?: '') !== '' && (getenv('SEED_ADMIN_PASSWORD') ?: '') !== '') {
                $console->call('db:seed', ['--force' => true]);
            }

            if ($demoMode && $appEnv !== 'production') {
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
