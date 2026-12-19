/*
 * Utilitas koreografi gerak kelas Apple (zero CDN, zero bundle bloat, 100% CSP-safe):
 * - Satu shared rAF scheduler dengan batching Read-Then-Write (nol layout thrashing).
 * - Kurva easing Apple konsisten: APPLE_EASE (power3.out) & EXPO_OUT (expo.out).
 * - observeEnterOnce: non-blocking one-shot Web Animation saat elemen masuk viewport,
 *   sehingga resting state DOM pada scrollY = 0 SELALU opacity: 1 dan proporsional.
 * - 100% patuh prefers-reduced-motion: reduce melalui watchMedia(MQ_MOTION, ...).
 */

export const MQ_MOTION = '(prefers-reduced-motion: no-preference)';
export const MQ_DESKTOP_MOTION = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';
export const MQ_MOBILE_MOTION = '(max-width: 1023px) and (prefers-reduced-motion: no-preference)';
export const MQ_FINE_MOTION = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

export const APPLE_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const EXPO_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';

export function prefersReducedMotion() {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return !window.matchMedia(MQ_MOTION).matches;
}

export function clamp01(value) {
    if (value <= 0) return 0;
    if (value >= 1) return 1;
    return value;
}

export function lerp(a, b, t) {
    return a + (b - a) * t;
}

export function easeOutQuad(t) {
    const x = clamp01(t);
    return 1 - (1 - x) * (1 - x);
}

export function easeOutCubic(t) {
    const x = clamp01(t);
    return 1 - (1 - x) * (1 - x) * (1 - x);
}

export function easeInOutQuad(t) {
    const x = clamp01(t);
    return x < 0.5 ? 2 * x * x : 1 - ((-2 * x + 2) * (-2 * x + 2)) / 2;
}

export function easeOutExpo(t) {
    const x = clamp01(t);
    return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

/* --------------------------------------------------------------------------
 * Shared Read-Then-Write Scroll Scheduler (satu rAF untuk seluruh scene)
 * -------------------------------------------------------------------------- */
const scrollEntries = new Set();
let sharedRafId = 0;
let sharedListenersBound = false;
let forceAllNextFrame = false;

function flushScrollFrame() {
    sharedRafId = 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 900;
    const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
    const forceAll = forceAllNextFrame;
    forceAllNextFrame = false;

    const activeBatch = [];
    scrollEntries.forEach((entry) => {
        if (!forceAll && !entry.visible && !entry.dirty) return;
        entry.dirty = false;
        const rect = entry.target.getBoundingClientRect();
        const progress = clamp01(entry.computeProgress(rect, vh, vw));
        activeBatch.push({ entry, rect, progress });
    });

    for (let i = 0; i < activeBatch.length; i += 1) {
        const { entry, rect, progress } = activeBatch[i];
        if (!forceAll && entry.hasRendered && Math.abs(progress - entry.lastProgress) < 0.0004) {
            continue;
        }
        entry.hasRendered = true;
        entry.lastProgress = progress;
        entry.onProgress(progress, rect, vh, vw);
    }
}

function scheduleSharedFrame(forceAll = false) {
    if (forceAll) forceAllNextFrame = true;
    if (sharedRafId || !scrollEntries.size) return;
    sharedRafId = window.requestAnimationFrame(flushScrollFrame);
}

function onSharedScroll() {
    scheduleSharedFrame(false);
}

function onSharedResizeOrHash() {
    scheduleSharedFrame(true);
}

function bindSharedListeners() {
    if (sharedListenersBound || typeof window === 'undefined') return;
    sharedListenersBound = true;
    window.addEventListener('scroll', onSharedScroll, { passive: true });
    window.addEventListener('resize', onSharedResizeOrHash, { passive: true });
    window.addEventListener('hashchange', onSharedResizeOrHash);
}

function unbindSharedListenersIfEmpty() {
    if (!sharedListenersBound || scrollEntries.size > 0 || typeof window === 'undefined') return;
    sharedListenersBound = false;
    if (sharedRafId) {
        window.cancelAnimationFrame(sharedRafId);
        sharedRafId = 0;
    }
    window.removeEventListener('scroll', onSharedScroll);
    window.removeEventListener('resize', onSharedResizeOrHash);
    window.removeEventListener('hashchange', onSharedResizeOrHash);
}

/**
 * Pantau media query ala gsap.matchMedia(): jalankan setup() saat cocok dan cleanup() saat berhenti.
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
 * Daftarkan target ke shared scroll scheduler (1 rAF + batch read/write untuk semua scene).
 */
export function observeScrollProgress(target, computeProgress, onProgress, optionsOrRootMargin = '280px 0px') {
    if (typeof window === 'undefined' || !target) return () => {};

    const rootMargin = typeof optionsOrRootMargin === 'string'
        ? optionsOrRootMargin
        : (optionsOrRootMargin?.rootMargin ?? '280px 0px');

    const entry = {
        target,
        computeProgress,
        onProgress,
        visible: true,
        dirty: true,
        hasRendered: false,
        lastProgress: -1,
    };

    scrollEntries.add(entry);
    bindSharedListeners();

    let observer = null;
    if ('IntersectionObserver' in window) {
        observer = new window.IntersectionObserver(
            (entries) => {
                const isVis = entries.some((e) => e.isIntersecting);
                if (entry.visible !== isVis) {
                    entry.visible = isVis;
                    entry.dirty = true;
                    scheduleSharedFrame(false);
                }
            },
            { rootMargin }
        );
        observer.observe(target);
    }

    scheduleSharedFrame(false);

    return () => {
        if (observer) observer.disconnect();
        scrollEntries.delete(entry);
        unbindSharedListenersIfEmpty();
    };
}

/**
 * Non-blocking one-shot `onEnter` choreography:
 * - Tidak pernah mengunci elemen di opacity: 0 atau scaleX(0) sebelum scroll.
 * - Menjalankan animasi WAAPI sekali jalan tepat saat target memasuki viewport.
 */
export function observeEnterOnce(target, onEnter, options = {}) {
    if (typeof window === 'undefined' || !target || !('IntersectionObserver' in window)) {
        return () => {};
    }

    const { threshold = 0.14, rootMargin = '0px 0px -8% 0px' } = options;
    let triggered = false;
    let activeAnims = [];

    const fire = () => {
        if (triggered) return;
        triggered = true;
        const res = onEnter();
        if (Array.isArray(res)) {
            activeAnims = res.filter((a) => a && typeof a.cancel === 'function');
        }
    };

    const observer = new window.IntersectionObserver(
        (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
                observer.disconnect();
                fire();
            }
        },
        { threshold, rootMargin }
    );

    observer.observe(target);

    return () => {
        observer.disconnect();
        activeAnims.forEach((anim) => {
            try { anim.cancel(); } catch { /* noop */ }
        });
        activeAnims = [];
    };
}

/**
 * Helper aman menjalankan Web Animation (WAAPI) tanpa mengubah resting state DOM permanen.
 */
export function runWaapi(el, keyframes, options) {
    if (!el || typeof el.animate !== 'function') return null;
    try {
        return el.animate(keyframes, {
            fill: 'none',
            ...options,
        });
    } catch {
        return null;
    }
}

/**
 * Non-blocking subtle heading lift on scroll enter (tetap opacity: 1 di resting state).
 */
export function setupRevealMotions(root) {
    if (!root || typeof window === 'undefined' || !('IntersectionObserver' in window)) return () => {};

    const lifts = [...root.querySelectorAll('[data-8b-motion~="lift"]')];
    if (!lifts.length) return () => {};

    const cleanups = lifts.map((el) =>
        observeEnterOnce(
            el,
            () => [
                runWaapi(
                    el,
                    [
                        { transform: 'translate3d(0, 18px, 0)', opacity: 0.82 },
                        { transform: 'translate3d(0, 0, 0)', opacity: 1 },
                    ],
                    { duration: 680, easing: APPLE_EASE }
                ),
            ],
            { threshold: 0.2, rootMargin: '0px 0px -6% 0px' }
        )
    );

    return () => {
        cleanups.forEach((fn) => fn());
    };
}

export function setupScriptSlideIn() {
    return () => {};
}
