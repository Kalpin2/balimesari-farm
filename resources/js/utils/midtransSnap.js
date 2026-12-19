const SCRIPT_ID = 'midtrans-snap-script';

/**
 * Dynamically load Midtrans Snap.js (sandbox or production) with public client_key.
 */
export function loadMidtransSnap(snapUrl, clientKey) {
    return new Promise((resolve, reject) => {
        if (typeof window === 'undefined') {
            reject(new Error('Midtrans Snap hanya dapat dijalankan di browser.'));
            return;
        }

        if (!snapUrl || !clientKey) {
            reject(new Error('Konfigurasi publik Midtrans belum lengkap.'));
            return;
        }

        const existing = document.getElementById(SCRIPT_ID);
        if (existing) {
            const sameSrc = existing.getAttribute('src') === snapUrl;
            const sameKey = existing.getAttribute('data-client-key') === clientKey;
            if (sameSrc && sameKey && window.snap) {
                resolve(window.snap);
                return;
            }
            if (!sameSrc || !sameKey) {
                existing.remove();
            } else {
                existing.addEventListener('load', () => resolve(window.snap), { once: true });
                existing.addEventListener('error', () => reject(new Error('Gagal memuat skrip Midtrans Snap.')), { once: true });
                return;
            }
        }

        const script = document.createElement('script');
        script.id = SCRIPT_ID;
        script.src = snapUrl;
        script.async = true;
        script.setAttribute('data-client-key', clientKey);
        script.onload = () => {
            if (window.snap) {
                resolve(window.snap);
            } else {
                reject(new Error('Objek window.snap tidak tersedia setelah skrip dimuat.'));
            }
        };
        script.onerror = () => reject(new Error('Gagal memuat skrip Midtrans Snap.'));
        document.head.appendChild(script);
    });
}

function getCookie(name) {
    if (typeof document === 'undefined') return '';
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : '';
}

/**
 * Send JSON POST request with Laravel CSRF token header, timeout, offline check, & friendly HTTP errors.
 */
export async function apiPostJson(url, payload = {}, { timeoutMs = 20000 } = {}) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const offlineError = new Error('Koneksi internet terputus. Periksa jaringan Anda lalu coba lagi.');
        offlineError.status = 0;
        offlineError.isOffline = true;
        throw offlineError;
    }

    const xsrfToken = getCookie('XSRF-TOKEN');
    const csrfMeta = typeof document !== 'undefined'
        ? document.querySelector('meta[name="csrf-token"]')?.getAttribute('content')
        : null;

    const headers = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    };

    if (xsrfToken) {
        headers['X-XSRF-TOKEN'] = xsrfToken;
    } else if (csrfMeta) {
        headers['X-CSRF-TOKEN'] = csrfMeta;
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    let response;
    try {
        response = await fetch(url, {
            method: 'POST',
            credentials: 'same-origin',
            headers,
            body: JSON.stringify(payload),
            signal: controller?.signal,
        });
    } catch (err) {
        if (err?.name === 'AbortError') {
            const timeoutError = new Error('Koneksi sedang terganggu, silakan coba lagi.');
            timeoutError.status = 0;
            timeoutError.isTimeout = true;
            throw timeoutError;
        }
        const netError = new Error('Gagal terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.');
        netError.status = 0;
        throw netError;
    } finally {
        if (timer) clearTimeout(timer);
    }

    const contentType = response.headers.get('content-type') || '';
    let data = {};
    if (contentType.includes('application/json')) {
        try {
            data = await response.json();
        } catch {
            data = {};
        }
    }

    if (!response.ok) {
        const firstValidationError = data?.errors
            ? Object.values(data.errors).flat()[0]
            : null;
        let fallbackMessage = 'Permintaan belum berhasil diproses. Silakan coba lagi.';
        if (response.status === 419) {
            fallbackMessage = 'Halaman terlalu lama dibuka, silakan muat ulang.';
        } else if (response.status === 503) {
            fallbackMessage = 'Layanan sedang sibuk, silakan coba beberapa saat lagi.';
        } else if (response.status >= 500) {
            fallbackMessage = 'Terjadi gangguan sementara, silakan coba beberapa saat lagi.';
        } else if (!contentType.includes('application/json')) {
            fallbackMessage = 'Tampilan perlu diperbarui, silakan muat ulang halaman.';
        }
        const message = firstValidationError || data?.message || fallbackMessage;
        const error = new Error(message);
        error.status = response.status;
        error.data = data;
        throw error;
    }

    return data;
}
