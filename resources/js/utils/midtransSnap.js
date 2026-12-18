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
 * Send JSON POST request with Laravel CSRF token header & JSON response parsing.
 */
export async function apiPostJson(url, payload = {}) {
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

    const response = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify(payload),
    });

    let data = {};
    try {
        data = await response.json();
    } catch {
        data = {};
    }

    if (!response.ok) {
        const firstValidationError = data?.errors
            ? Object.values(data.errors).flat()[0]
            : null;
        const message = firstValidationError || data?.message || `Permintaan gagal (HTTP ${response.status}).`;
        const error = new Error(message);
        error.status = response.status;
        error.data = data;
        throw error;
    }

    return data;
}
