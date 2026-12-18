import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';

const emptyMock = fileURLToPath(new URL('./resources/js/mock/empty.js', import.meta.url));

export default defineConfig(({ command }) => ({
    resolve: command === 'build' ? {
        alias: [
            {
                find: /^(\.\.\/)+mock\/(jadwal|paket|pembayaran|pemesanan|pengunjung|tiket)(\.js)?$/,
                replacement: emptyMock,
            },
        ],
    } : undefined,
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.jsx'],
            refresh: true,
        }),
        react(),
    ],
    build: {
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (!id.includes('node_modules')) return undefined;
                    if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
                        return 'vendor-react';
                    }
                    if (/[\\/]node_modules[\\/]@inertiajs[\\/]/.test(id)) {
                        return 'vendor-inertia';
                    }
                    return undefined;
                },
            },
        },
    },
    server: {
        host: process.env.VITE_HOST || '127.0.0.1',
        port: Number(process.env.VITE_PORT) || 5173,
        strictPort: true,
        cors: true,
        hmr: {
            host: process.env.VITE_HMR_HOST || '127.0.0.1',
            clientPort: Number(process.env.VITE_HMR_PORT || process.env.VITE_PORT) || 5173,
        },
        watch: {
            usePolling: process.env.CHOKIDAR_USEPOLLING === 'true',
            interval: process.env.CHOKIDAR_USEPOLLING === 'true' ? 500 : undefined,
            ignored: [
                '**/vendor/**',
                '**/storage/**',
                '**/.git/**',
                '**/public/build/**',
                '**/node_modules/**',
                '**/design-new/**',
                '**/t24-assets-kit/**',
                '**/docs/**',
                '**/tests/**',
            ],
        },
    },
}));
