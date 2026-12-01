#!/usr/bin/env sh
set -eu

cd /var/www/html

# 1. Install Composer dependencies if missing
if [ ! -f vendor/autoload.php ]; then
    echo "[entrypoint] vendor/autoload.php tidak ditemukan, menjalankan composer install..."
    composer install --no-interaction --prefer-dist
fi

# 2. Ensure writable Laravel runtime directories exist
mkdir -p storage/framework/cache/data \
         storage/framework/sessions \
         storage/framework/views \
         storage/logs \
         bootstrap/cache
chmod -R ug+rwX storage bootstrap/cache

# 3. Clear any stale cached config from host so Docker environment overrides apply
php artisan config:clear --no-interaction >/dev/null 2>&1 || true

# 4. Wait for database service when using MySQL/MariaDB
DB_CONN="${DB_CONNECTION:-mysql}"
if [ "$DB_CONN" = "mysql" ] || [ "$DB_CONN" = "mariadb" ]; then
    echo "[entrypoint] Menunggu database ${DB_HOST:-db}:${DB_PORT:-3306} siap..."
    max_tries=60
    try=0
    until php -r '
        $host = getenv("DB_HOST") ?: "db";
        $port = getenv("DB_PORT") ?: "3306";
        $db   = getenv("DB_DATABASE") ?: "bali_mesari";
        $user = getenv("DB_USERNAME") ?: "mesari";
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
            echo "[entrypoint] Gagal terhubung ke database setelah ${max_tries} percobaan." >&2
            exit 1
        fi
        sleep 1
    done
    echo "[entrypoint] Database siap."
fi

# 5. Run database migrations safely
echo "[entrypoint] Menjalankan migrasi database..."
php artisan migrate --force --no-interaction

# 6. Auto-seed once when initial tables (admin / paket_wisata) are empty
needs_seed=$(php -r '
    $host = getenv("DB_HOST") ?: "db";
    $port = getenv("DB_PORT") ?: "3306";
    $db   = getenv("DB_DATABASE") ?: "bali_mesari";
    $user = getenv("DB_USERNAME") ?: "mesari";
    $pass = getenv("DB_PASSWORD") ?: "";
    try {
        $pdo = new PDO("mysql:host={$host};port={$port};dbname={$db}", $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        ]);
        $adminCount = (int) $pdo->query("SELECT COUNT(*) FROM admin")->fetchColumn();
        $paketCount = (int) $pdo->query("SELECT COUNT(*) FROM paket_wisata")->fetchColumn();
        echo ($adminCount === 0 || $paketCount === 0) ? "yes" : "no";
    } catch (Throwable $e) {
        echo "error:" . $e->getMessage();
    }
')

if [ "$needs_seed" = "yes" ]; then
    echo "[entrypoint] Data awal kosong, menjalankan db:seed..."
    php artisan db:seed --force --no-interaction
elif [ "$needs_seed" = "no" ]; then
    echo "[entrypoint] Data awal sudah tersedia, melewati db:seed."
else
    echo "[entrypoint] Peringatan cek seed: $needs_seed" >&2
fi

exec "$@"
