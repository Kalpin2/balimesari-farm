/*
 * Utilitas gerak landing page (Baseline Widely Available, tanpa CDN eksternal):
 * - Memakai IntersectionObserver, ResizeObserver, passive rAF scroll progress, dan Web Animations API.
 * - Tidak bergantung pada script pihak ketiga (GSAP/Lenis dihapus dari Blade).
 * - Aman di React StrictMode, perpindahan halaman Inertia, dan SSR.
 */

export const MQ_MOTION = '(prefers-reduced-motion: no-preference)';
export const MQ_DESKTOP_MOTION = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';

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
 */
export function observeScrollProgress(target, computeProgress, onProgress, rootMargin = '320px 0px') {
    if (typeof window === 'undefined' || !target) return () => {};

    let visible = true;
    let rafId = 0;

    const update = () => {
        rafId = 0;
        const rect = target.getBoundingClientRect();
        const vh = window.innerHeight || document.documentElement.clientHeight || 900;
        const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
        onProgress(clamp01(computeProgress(rect, vh, vw)), rect, vh, vw);
    };

    const schedule = () => {
        if (!visible || rafId) return;
        rafId = window.requestAnimationFrame(update);
    };

    let observer = null;
    if ('IntersectionObserver' in window) {
        observer = new window.IntersectionObserver(
            (entries) => {
                visible = entries.some((entry) => entry.isIntersecting);
                if (visible) schedule();
            },
            { rootMargin }
        );
        observer.observe(target);
    }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    update();

    return () => {
        if (rafId) window.cancelAnimationFrame(rafId);
        if (observer) observer.disconnect();
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
    };
}

/**
 * Script Slide-In: heading tulisan tangan ([data-8b-motion="ribbon"]) masuk halus saat terlihat.
 */
export function setupScriptSlideIn(root) {
    if (!root || typeof window === 'undefined') return () => {};
    const ribbons = [...root.querySelectorAll('[data-8b-motion="ribbon"]')];
    if (!ribbons.length || !('IntersectionObserver' in window)) return () => {};

    ribbons.forEach((el) => {
        el.style.opacity = '0.72';
        el.style.transform = 'translate3d(0, 16px, 0)';
        el.style.transition = 'transform 0.65s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.65s ease';
    });

    const observer = new window.IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const el = entry.target;
                el.style.opacity = '1';
                el.style.transform = 'translate3d(0, 0, 0)';
                observer.unobserve(el);
            });
        },
        { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
    );

    ribbons.forEach((el) => observer.observe(el));

    return () => {
        observer.disconnect();
        ribbons.forEach((el) => {
            el.style.opacity = '';
            el.style.transform = '';
            el.style.transition = '';
        });
    };
}
