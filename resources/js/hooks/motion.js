/*
 * Utilitas dasar animasi landing page (T13).
 * Library dimuat dari CDN jsDelivr di resources/views/app.blade.php:
 *   GSAP 3.13.0, ScrollTrigger, Lenis 1.3.4.
 * Jika global tidak tersedia (offline / SSR / CDN gagal), semua hook lewati
 * animasi secara aman tanpa crash dan halaman tetap terbaca penuh.
 */

export const MQ_MOTION = '(prefers-reduced-motion: no-preference)';
export const MQ_DESKTOP_MOTION = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)';

let pluginRegistered = false;

export function getMotionGlobals() {
    if (typeof window === 'undefined') {
        return { gsap: null, ScrollTrigger: null, Lenis: null };
    }

    const gsap = window.gsap || null;
    const ScrollTrigger = window.ScrollTrigger || null;
    const Lenis = window.Lenis || null;

    if (gsap && ScrollTrigger && !pluginRegistered) {
        gsap.registerPlugin(ScrollTrigger);
        pluginRegistered = true;
    }

    return { gsap, ScrollTrigger, Lenis };
}

/**
 * Utilitas bersama Script Slide-In (T13, dipakai Intro/T12, Galeri/T11, Ulasan/T8):
 * translateX(+18% -> 0% -> -4%) dengan scrub: 1 (BUKAN infinite marquee).
 * Dipanggil di dalam gsap.context() + gsap.matchMedia('(prefers-reduced-motion: no-preference)').
 */
export function setupScriptSlideIn(gsap, root) {
    if (!gsap || !root) return;

    const ribbons = root.querySelectorAll('[data-8b-motion~="ribbon"]');
    ribbons.forEach((el) => {
        const tl = gsap.timeline({
            scrollTrigger: {
                trigger: el,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 1,
                invalidateOnRefresh: true,
            },
        });

        tl.fromTo(el, { xPercent: 18 }, { xPercent: 0, ease: 'none', duration: 0.65 }).to(el, {
            xPercent: -4,
            ease: 'none',
            duration: 0.35,
        });
    });
}
