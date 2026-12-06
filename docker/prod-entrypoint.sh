#!/usr/bin/env sh
set -eu

cd /var/www/html

# 1. Pastikan direktori runtime Laravel ada dan writable
mkdir -p storage/framework/cache/data \
         storage/framework/sessions \
         storage/framework/views \
         storage/logs \
         storage/app/private/bukti-bayar \
         bootstrap/cache \
         database
chmod -R ug+rwX storage bootstrap/cache database

# 2. Pastikan tidak ada file Vite dev hot yang tersisa di production
rm -f public/hot

# 3. Pastikan .env ada dan APP_KEY selalu berformat 32-byte base64 valid
if [ ! -f .env ]; then
    cp .env.example .env
fi

PORT_TO_USE="${PORT:-8000}"

if [ -z "${APP_URL:-}" ] && [ -n "${RENDER_EXTERNAL_URL:-}" ]; then
    export APP_URL="${RENDER_EXTERNAL_URL}"
fi

if [ -z "${APP_KEY:-}" ]; then
    echo "[prod-entrypoint] APP_KEY belum diset, membuat kunci sementara..."
    export APP_KEY="base64:$(php -r 'echo base64_encode(random_bytes(32));')"
else
    # Render generateValue menghasilkan string acak tanpa prefix base64: -> normalisasi deterministik 32-byte
    export APP_KEY="$(php -r '
        $k = (string) getenv("APP_KEY");
        if (str_starts_with($k, "base64:") && strlen((string) base64_decode(substr($k, 7), true)) === 32) {
            echo $k;
        } elseif (strlen($k) === 32) {
            echo $k;
        } else {
            echo "base64:" . base64_encode(hash("sha256", $k, true));
        }
    ')"
fi

# 4. Siapkan database (SQLite default untuk demo gratis, atau MySQL jika dikonfigurasi)
DB_CONN="${DB_CONNECTION:-sqlite}"
if [ "$DB_CONN" = "sqlite" ]; then
    DB_PATH="${DB_DATABASE:-/var/www/html/database/database.sqlite}"
    mkdir -p "$(dirname "$DB_PATH")"
    if [ ! -f "$DB_PATH" ]; then
        touch "$DB_PATH"
    fi
    chmod ug+rw "$DB_PATH"
    echo "[prod-entrypoint] Memakai SQLite: $DB_PATH"
elif [ "$DB_CONN" = "mysql" ] || [ "$DB_CONN" = "mariadb" ]; then
    echo "[prod-entrypoint] Menunggu database MySQL ${DB_HOST:-127.0.0.1}:${DB_PORT:-3306}..."
    max_tries=45
    try=0
    until php -r '
        $host = getenv("DB_HOST") ?: "127.0.0.1";
        $port = getenv("DB_PORT") ?: "3306";
        $db   = getenv("DB_DATABASE") ?: "bali_mesari";
        $user = getenv("DB_USERNAME") ?: "root";
        $pass = getenv("DB_PASSWORD") ?: "";
        try {
            new PDO("mysql:host={$host};port={$port};dbname={$db}", $user, $pass, [
                PDO::ATTR_TIMEOUT => 2,
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            ]);
            exit(0);
        } catch (Throwable $e) {
            exit(1);
        }
    ' >/dev/null 2>&1; do
        try=$((try + 1))
        if [ "$try" -ge "$max_tries" ]; then
            echo "[prod-entrypoint] Gagal terhubung ke MySQL." >&2
            exit 1
        fi
        sleep 1
    done
fi

# 5. Bersihkan cache config lama lalu jalankan migrasi
php artisan config:clear --no-interaction >/dev/null 2>&1 || true
php artisan migrate --force --no-interaction

# 6. Auto-seed data awal jika tabel admin/paket kosong
needs_seed=$(php -r '
    require "vendor/autoload.php";
    $app = require "bootstrap/app.php";
    $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
    try {
        $admin = \App\Models\Admin::query()->count();
        $paket = \App\Models\PaketWisata::query()->count();
        echo ($admin === 0 || $paket === 0) ? "yes" : "no";
    } catch (Throwable $e) {
        echo "error:" . $e->getMessage();
    }
')

if [ "$needs_seed" = "yes" ]; then
    if [ "${APP_DEMO_MODE:-false}" = "true" ]; then
        export SEED_ADMIN_USERNAME="${SEED_ADMIN_USERNAME:-superadmin}"
        export SEED_ADMIN_PASSWORD="${SEED_ADMIN_PASSWORD:-supersebenarnya#2026}"
    fi
    echo "[prod-entrypoint] Menjalankan DatabaseSeeder..."
    php artisan db:seed --force --no-interaction
fi

# 7. Jika APP_DEMO_MODE=true, seed data demo (BMF-001..004 + ulasan) secara idempotent
if [ "${APP_DEMO_MODE:-false}" = "true" ]; then
    echo "[prod-entrypoint] APP_DEMO_MODE=true -> menjalankan DemoSeeder..."
    php artisan db:seed --class=DemoSeeder --force --no-interaction
fi

# 8. Cache route & view untuk respons cepat
php artisan route:cache --no-interaction >/dev/null 2>&1 || true
php artisan view:cache --no-interaction >/dev/null 2>&1 || true

echo "[prod-entrypoint] Menjalankan Bali Mesari Farm di port ${PORT_TO_USE} (APP_URL=${APP_URL:-default})..."
exec php artisan serve --host=0.0.0.0 --port="${PORT_TO_USE}" --no-reload
