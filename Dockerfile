# Stage 1: Build aset frontend produksi (React + Vite)
FROM node:22-alpine AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY vite.config.js ./
COPY resources ./resources
COPY public ./public
RUN npm run build

# Stage 2: Runtime produksi PHP 8.2 + Laravel (mendukung SQLite & MySQL)
FROM php:8.2-cli-bookworm

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        curl \
        git \
        unzip \
        pkg-config \
        libfreetype6-dev \
        libicu-dev \
        libjpeg62-turbo-dev \
        libonig-dev \
        libpng-dev \
        libsqlite3-dev \
        libwebp-dev \
        libzip-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install -j"$(nproc)" \
        bcmath \
        exif \
        gd \
        intl \
        mbstring \
        pcntl \
        pdo_mysql \
        pdo_sqlite \
        zip \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

RUN { \
        echo "upload_max_filesize=20M"; \
        echo "post_max_size=25M"; \
        echo "memory_limit=256M"; \
        echo "date.timezone=Asia/Makassar"; \
        echo "expose_php=Off"; \
        echo "display_errors=Off"; \
    } > /usr/local/etc/php/conf.d/99-bmf-prod.ini

WORKDIR /var/www/html

# Install dependency PHP produksi terlebih dahulu (cache layer Docker)
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader --no-scripts

# Salin kode aplikasi & hasil build frontend
COPY . .
COPY --from=frontend /app/public/build ./public/build
RUN rm -f public/hot \
    && composer dump-autoload --optimize --no-dev

COPY docker/prod-entrypoint.sh /usr/local/bin/prod-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/prod-entrypoint.sh \
    && chmod +x /usr/local/bin/prod-entrypoint.sh

ENV PHP_CLI_SERVER_WORKERS=4
ENV APP_ENV=production
ENV APP_DEBUG=false
ENV LOG_CHANNEL=stderr

EXPOSE 8000

ENTRYPOINT ["/usr/local/bin/prod-entrypoint.sh"]
