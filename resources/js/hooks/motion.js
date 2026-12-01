/*
 * Utilitas gerak landing page (Baseline Widely Available, tanpa CDN eksternal):
 * - Memakai IntersectionObserver, ResizeObserver, passive rAF scroll progress, dan Web Animations API.
 * - Tidak bergantung pada script pihak ketiga (GSAP/Lenis dihapus dari Blade).
 * - Aman di React StrictMode, perpindahan halaman Inertia, dan SSR.
 */

export const MQ_MOTION = '(prefers-reduced-motion: no-preference)';
export const MQ_DESKTOP_MOTION = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';
export const MQ_MOBILE_MOTION = '(max-width: 1023px) and (prefers-reduced-motion: no-preference)';

export function prefersReducedMotion() {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return !window.matchMedia(MQ_MOTION).matches;
}

export function clamp01(value) {
    if (value <= 0) return 0;
    if (value >= 1) return 1;
    return value;
}

/**
 * Pantau media query ala matchMedia: jalankan setup() saat cocok dan cleanup() saat berhenti.
 */
export function watchMedia(query, setup) {
    if (typeof window === 'undefined' || !window.matchMedia) return () => {};

    const mql = window.matchMedia(query);
    let cleanup = null;

    const apply = () => {
        if (typeof cleanup === 'function') {
            cleanup();
            cleanup = null;
        }
        if (mql.matches) {
            cleanup = setup() || null;
        }
    };

    apply();
    mql.addEventListener('change', apply);

    return () => {
        mql.removeEventListener('change', apply);
        if (typeof cleanup === 'function') {
            cleanup();
            cleanup = null;
        }
    };
}

/**
 * Hitung progres scroll [0..1] saat target dekat dengan viewport (IntersectionObserver + rAF).
 * Juga menyinkronkan batas progres (0 atau 1) saat elemen keluar viewport maupun saat
 * lompat jangkar (#hash) agar section yang terlewati tidak tertahan di 0%.
 */
export function observeScrollProgress(target, computeProgress, onProgress, rootMargin = '320px 0px') {
    if (typeof window === 'undefined' || !target) return () => {};

    let visible = true;
    let rafId = 0;
    let settleTimer = 0;

    const update = () => {
        rafId = 0;
        const rect = target.getBoundingClientRect();
        const vh = window.innerHeight || document.documentElement.clientHeight || 900;
        const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
        onProgress(clamp01(computeProgress(rect, vh, vw)), rect, vh, vw);
    };

    const schedule = (force = false) => {
        if ((!visible && !force) || rafId) return;
        rafId = window.requestAnimationFrame(update);
    };

    const scheduleForce = () => {
        schedule(true);
    };

    const onScroll = () => {
        if (visible) schedule();
        if (settleTimer) window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(() => {
            settleTimer = 0;
            schedule(true);
        }, 120);
    };

    let observer = null;
    if ('IntersectionObserver' in window) {
        observer = new window.IntersectionObserver(
            (entries) => {
                visible = entries.some((entry) => entry.isIntersecting);
                schedule(true);
            },
            { rootMargin }
        );
        observer.observe(target);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', scheduleForce, { passive: true });
    window.addEventListener('hashchange', scheduleForce);
    update();

    return () => {
        if (rafId) window.cancelAnimationFrame(rafId);
        if (settleTimer) window.clearTimeout(settleTimer);
        if (observer) observer.disconnect();
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', scheduleForce);
        window.removeEventListener('hashchange', scheduleForce);
    };
}

/**
 * Reveal masuk ringan khusus mobile (<1024px) berbasis compositor-only (transform + opacity).
 * Tidak pernah menjebak elemen tinggi pada opacity: 0; elemen yang sudah terlihat atau terlewati
 * langsung tampil utuh.
 */
export function observeMobileReveal(elements, options = {}) {
    if (typeof window === 'undefined') return () => {};
    const list = [...(elements || [])].filter(Boolean);
    if (!list.length || !('IntersectionObserver' in window)) return () => {};

    const {
        y = 18,
        opacity = 0.85,
        staggerMs = 50,
        durationMs = 520,
        threshold = 0.08,
        rootMargin = '0px 0px -6% 0px',
    } = options;

    const vh = window.innerHeight || document.documentElement.clientHeight || 844;
    const pending = new Set();

    const reveal = (el, delayMs = 0) => {
        if (!pending.has(el)) return;
        pending.delete(el);
        el.style.transition = `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, opacity ${durationMs}ms ease ${delayMs}ms`;
        el.style.opacity = '1';
        el.style.transform = 'translate3d(0, 0, 0)';
    };

    list.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.94) return;
        pending.add(el);
        el.style.opacity = String(opacity);
        el.style.transform = `translate3d(0, ${y}px, 0)`;
    });

    if (!pending.size) return () => {};

    const observer = new window.IntersectionObserver(
        (entries) => {
            let batchIndex = 0;
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const el = entry.target;
                reveal(el, Math.min(batchIndex, 4) * staggerMs);
                batchIndex += 1;
                observer.unobserve(el);
            });
        },
        { threshold, rootMargin }
    );

    pending.forEach((el) => observer.observe(el));

    const syncPassed = () => {
        const curVh = window.innerHeight || document.documentElement.clientHeight || 844;
        pending.forEach((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.top < curVh * 0.96) {
                reveal(el, 0);
                observer.unobserve(el);
            }
        });
    };

    window.addEventListener('hashchange', syncPassed);

    return () => {
        observer.disconnect();
        window.removeEventListener('hashchange', syncPassed);
        list.forEach((el) => {
            el.style.opacity = '';
            el.style.transform = '';
            el.style.transition = '';
        });
    };
}

/**
 * Script Slide-In: heading tulisan tangan ([data-8b-motion="ribbon"]) masuk halus saat terlihat.
 */
export function setupScriptSlideIn(root) {
    if (!root || typeof window === 'undefined') return () => {};
    const ribbons = [...root.querySelectorAll('[data-8b-motion="ribbon"]')];
    if (!ribbons.length || !('IntersectionObserver' in window)) return () => {};

    const pending = new Set();
    const vh = window.innerHeight || document.documentElement.clientHeight || 900;
    const vw = window.innerWidth || document.documentElement.clientWidth || 1280;

    const reveal = (el) => {
        if (!pending.has(el)) return;
        pending.delete(el);
        el.style.opacity = '1';
        el.style.transform = 'translate3d(0, 0, 0)';
    };

    ribbons.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const inViewportOrPassed = rect.top < vh * 0.92 && rect.left < vw && rect.right > 0;
        if (inViewportOrPassed) return;
        pending.add(el);
        el.style.opacity = '0.72';
        el.style.transform = 'translate3d(0, 16px, 0)';
        el.style.transition = 'transform 0.65s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.65s ease';
    });

    if (!pending.size) return () => {};

    const observer = new window.IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const el = entry.target;
                reveal(el);
                observer.unobserve(el);
            });
        },
        { threshold: 0.08, rootMargin: '0px 0px -6% 0px' }
    );

    pending.forEach((el) => observer.observe(el));

    const syncPassed = () => {
        const curVh = window.innerHeight || document.documentElement.clientHeight || 900;
        const curVw = window.innerWidth || document.documentElement.clientWidth || 1280;
        pending.forEach((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.top < curVh * 0.94 && rect.left < curVw && rect.right > 0) {
                reveal(el);
                observer.unobserve(el);
            }
        });
    };

    window.addEventListener('hashchange', syncPassed);

    return () => {
        observer.disconnect();
        window.removeEventListener('hashchange', syncPassed);
        ribbons.forEach((el) => {
            el.style.opacity = '';
            el.style.transform = '';
            el.style.transition = '';
        });
    };
}
