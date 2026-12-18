/*
 * Utilitas gerak landing page (Baseline Widely Available, tanpa CDN eksternal):
 * - Satu shared rAF scheduler dengan batching Read-Then-Write (nol layout thrashing).
 * - Smooth wheel scroll delta-time normalized (60Hz/120Hz/144Hz konsisten, behavior: 'instant'
 *   agar tidak bentrok dengan CSS scroll-behavior: smooth).
 * - Hanya elemen yang dekat viewport (IntersectionObserver) yang diperbarui tiap frame;
 *   0% CPU saat halaman diam.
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

export function easeOutQuart(t) {
    const x = clamp01(t);
    const inv = 1 - x;
    return 1 - inv * inv * inv * inv;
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

    // Fase 1: READ semua getBoundingClientRect() sekaligus (nol layout thrashing)
    const activeBatch = [];
    scrollEntries.forEach((entry) => {
        if (!forceAll && !entry.visible && !entry.dirty) return;
        entry.dirty = false;
        const rect = entry.target.getBoundingClientRect();
        const progress = clamp01(entry.computeProgress(rect, vh, vw));
        activeBatch.push({ entry, rect, progress });
    });

    // Fase 2: WRITE semua transform/style sekaligus hanya bila nilai berubah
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
 * Reveal masuk ringan berbasis compositor-only (transform + opacity).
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
 * Script Slide-In (referensi `ribbon`):
 * Heading tulisan tangan ([data-8b-motion="ribbon"]) meluncur horizontal (+28% -> 0%)
 * mengikuti progres scroll secara halus & reversibel.
 */
export function setupScriptSlideIn(root) {
    if (!root || typeof window === 'undefined') return () => {};
    const ribbons = [...root.querySelectorAll('[data-8b-motion~="ribbon"]')].filter(
        (el) => el.getAttribute('data-ribbon-managed') !== 'true'
    );
    if (!ribbons.length) return () => {};

    const cleanups = ribbons.map((el) => {
        const stop = observeScrollProgress(
            el,
            (rect, vh) => {
                const startY = vh;
                const endY = vh * 0.58 - rect.height * 0.5;
                return (startY - rect.top) / Math.max(1, startY - endY);
            },
            (progress) => {
                const xPercent = (1 - progress) * 28;
                el.style.transform = `translate3d(${xPercent.toFixed(2)}%, 0, 0)`;
            },
            '220px 0px'
        );

        return () => {
            stop();
            el.style.transform = '';
        };
    });

    return () => {
        cleanups.forEach((fn) => fn());
    };
}

/**
 * Smooth wheel scroll ringan (rasa Lenis tanpa CDN):
 * - Memakai `behavior: 'instant'` + menonaktifkan `scroll-behavior: smooth` pada <html>
 *   saat aktif agar TIDAK pernah bentrok dengan animasi scroll bawaan browser.
 * - Delta-time normalized supaya kecepatan identik di 60Hz, 120Hz, maupun 144Hz.
 * - Hanya aktif pada perangkat pointer halus (mouse desktop), touch mobile tetap 100% native.
 */
export function setupSmoothScroll() {
    if (typeof window === 'undefined' || !window.matchMedia) return () => {};
    if (!window.matchMedia('(pointer: fine)').matches) return () => {};

    document.documentElement.classList.add('bmf-smooth');

    let currentY = window.scrollY || 0;
    let targetY = currentY;
    let rafId = 0;
    let lastTime = 0;
    let internalScroll = false;

    const maxScrollY = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const tick = (now) => {
        rafId = 0;
        const dt = lastTime ? Math.min(48, Math.max(4, now - lastTime)) : 16.67;
        lastTime = now;

        const diff = targetY - currentY;
        if (Math.abs(diff) < 0.6) {
            currentY = targetY;
            internalScroll = true;
            window.scrollTo({ top: currentY, left: 0, behavior: 'instant' });
            internalScroll = false;
            lastTime = 0;
            scheduleSharedFrame(false);
            return;
        }

        // Delta-time normalized exponential smoothing (~0.14 per 16.67ms = responsif & ringan)
        const factor = 1 - Math.pow(1 - 0.14, dt / 16.67);
        currentY += diff * factor;
        internalScroll = true;
        window.scrollTo({ top: currentY, left: 0, behavior: 'instant' });
        internalScroll = false;
        scheduleSharedFrame(false);
        rafId = window.requestAnimationFrame(tick);
    };

    const onWheel = (event) => {
        if (event.ctrlKey || event.metaKey || event.defaultPrevented) return;
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        if (event.target?.closest?.('dialog, [data-lenis-prevent], textarea, select')) return;

        let delta = event.deltaY;
        if (event.deltaMode === 1) delta *= 32;
        else if (event.deltaMode === 2) delta *= window.innerHeight;

        if (!rafId) {
            currentY = window.scrollY || 0;
            targetY = currentY;
            lastTime = 0;
        }

        targetY = Math.min(maxScrollY(), Math.max(0, targetY + delta));
        event.preventDefault();

        if (!rafId) {
            rafId = window.requestAnimationFrame(tick);
        }
    };

    const onNativeScroll = () => {
        if (internalScroll) return;
        if (rafId) {
            window.cancelAnimationFrame(rafId);
            rafId = 0;
            lastTime = 0;
        }
        currentY = window.scrollY || 0;
        targetY = currentY;
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onNativeScroll, { passive: true });

    return () => {
        document.documentElement.classList.remove('bmf-smooth');
        if (rafId) window.cancelAnimationFrame(rafId);
        window.removeEventListener('wheel', onWheel);
        window.removeEventListener('scroll', onNativeScroll);
    };
}

/**
 * Efek mikro referensi 8B:
 * - `lift` ([data-8b-motion~="lift"]): judul bagian naik dari bawah clip-path mask saat masuk viewport.
 * - `rule` ([data-8b-motion~="rule"]): garis pembatas 1px tergambar dari kiri ke kanan (scaleX 0 -> 1).
 */
export function setupRevealMotions(root) {
    if (!root || typeof window === 'undefined' || !('IntersectionObserver' in window)) return () => {};

    const lifts = [...root.querySelectorAll('[data-8b-motion~="lift"]')];
    const rules = [...root.querySelectorAll('[data-8b-motion~="rule"]')];
    if (!lifts.length && !rules.length) return () => {};

    const vh = window.innerHeight || document.documentElement.clientHeight || 900;
    const pendingLifts = new Set();
    const pendingRules = new Set();
    const timers = [];

    const isMobile = window.innerWidth < 768;
    const liftDurMs = isMobile ? 450 : 900;

    const revealLift = (el) => {
        if (!pendingLifts.has(el)) return;
        pendingLifts.delete(el);
        if (el.getBoundingClientRect().bottom < 0) {
            el.style.transform = '';
            el.style.clipPath = '';
            el.style.transition = '';
            return;
        }
        el.style.transition = `transform ${liftDurMs}ms cubic-bezier(0.22, 1, 0.36, 1), clip-path ${liftDurMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
        el.style.transform = 'translate3d(0, 0, 0)';
        el.style.clipPath = 'inset(0% 0% -25% 0%)';
        const id = window.setTimeout(() => {
            el.style.transform = '';
            el.style.clipPath = '';
            el.style.transition = '';
        }, liftDurMs + 50);
        timers.push(id);
    };

    const revealRule = (el, delayMs = 0) => {
        if (!pendingRules.has(el)) return;
        pendingRules.delete(el);
        el.style.transition = `transform 950ms cubic-bezier(0.45, 0, 0.55, 1) ${delayMs}ms`;
        el.style.transform = 'scaleX(1)';
        const id = window.setTimeout(() => {
            el.style.transform = '';
            el.style.transformOrigin = '';
            el.style.transition = '';
        }, 1050 + delayMs);
        timers.push(id);
    };

    lifts.forEach((el) => {
        if (el.getBoundingClientRect().top < vh * 0.9) return;
        pendingLifts.add(el);
        el.style.transform = 'translate3d(0, 32%, 0)';
        el.style.clipPath = 'inset(0% 0% 100% 0%)';
    });

    rules.forEach((el) => {
        if (el.getBoundingClientRect().top < vh * 0.94) return;
        pendingRules.add(el);
        el.style.transformOrigin = '0% 50%';
        el.style.transform = 'scaleX(0)';
    });

    const liftObserver = pendingLifts.size
        ? new window.IntersectionObserver(
              (entries) => {
                  entries.forEach((entry) => {
                      if (!entry.isIntersecting) return;
                      revealLift(entry.target);
                      liftObserver.unobserve(entry.target);
                  });
              },
              { threshold: 0.05, rootMargin: '0px 0px -8% 0px' }
          )
        : null;

    pendingLifts.forEach((el) => liftObserver.observe(el));

    const ruleObserver = pendingRules.size
        ? new window.IntersectionObserver(
              (entries) => {
                  let idx = 0;
                  entries.forEach((entry) => {
                      if (!entry.isIntersecting) return;
                      revealRule(entry.target, Math.min(idx, 5) * 45);
                      idx += 1;
                      ruleObserver.unobserve(entry.target);
                  });
              },
              { threshold: 0.01, rootMargin: '0px 0px -4% 0px' }
          )
        : null;

    pendingRules.forEach((el) => ruleObserver.observe(el));

    const syncPassed = () => {
        const curVh = window.innerHeight || document.documentElement.clientHeight || 900;
        pendingLifts.forEach((el) => {
            if (el.getBoundingClientRect().top < curVh * 0.95) {
                revealLift(el);
                liftObserver?.unobserve(el);
            }
        });
        pendingRules.forEach((el) => {
            if (el.getBoundingClientRect().top < curVh * 0.96) {
                revealRule(el, 0);
                ruleObserver?.unobserve(el);
            }
        });
    };

    let scrollRaf = 0;
    const onScrollOrResize = () => {
        if (scrollRaf) return;
        scrollRaf = window.requestAnimationFrame(() => {
            scrollRaf = 0;
            syncPassed();
        });
    };

    window.addEventListener('hashchange', syncPassed);
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    return () => {
        timers.forEach((id) => window.clearTimeout(id));
        if (scrollRaf) window.cancelAnimationFrame(scrollRaf);
        liftObserver?.disconnect();
        ruleObserver?.disconnect();
        window.removeEventListener('hashchange', syncPassed);
        window.removeEventListener('scroll', onScrollOrResize);
        window.removeEventListener('resize', onScrollOrResize);
        lifts.forEach((el) => {
            el.style.transform = '';
            el.style.clipPath = '';
            el.style.transition = '';
        });
        rules.forEach((el) => {
            el.style.transform = '';
            el.style.transformOrigin = '';
            el.style.transition = '';
        });
    };
}
