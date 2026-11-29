import { useEffect } from 'react';
import { getMotionGlobals, MQ_MOTION, setupScriptSlideIn } from './motion';

/*
 * Setup animasi landing page (T13):
 * - Hanya dipasang di Home.jsx (halaman admin & pengunjung H01-H15 tidak pakai Lenis/ScrollTrigger).
 * - Sinkronisasi Lenis -> ScrollTrigger.update + gsap.ticker + lagSmoothing(0).
 * - Mendaftarkan Script Slide-In untuk semua heading --font-script ([data-8b-motion="ribbon"]).
 * - Aman di React StrictMode & perpindahan halaman Inertia (full cleanup via ctx.revert()).
 */
export default function useLandingMotion(rootRef) {
    useEffect(() => {
        const root = rootRef?.current;
        const { gsap, ScrollTrigger, Lenis } = getMotionGlobals();
        if (!root || !gsap || !ScrollTrigger) return undefined;

        let rafId = 0;

        const ctx = gsap.context(() => {
            const mm = gsap.matchMedia();

            mm.add(MQ_MOTION, () => {
                let lenis = null;
                let tick = null;

                if (Lenis) {
                    lenis = new Lenis({
                        lerp: 0.085,
                        wheelMultiplier: 0.95,
                    });

                    window.__bmfLenis = lenis;
                    lenis.on('scroll', ScrollTrigger.update);

                    tick = (time) => {
                        lenis.raf(time * 1000);
                    };

                    gsap.ticker.add(tick);
                    gsap.ticker.lagSmoothing(0);
                }

                setupScriptSlideIn(gsap, root);

                return () => {
                    if (tick) {
                        gsap.ticker.remove(tick);
                    }
                    gsap.ticker.lagSmoothing(500, 33);
                    if (lenis) {
                        lenis.destroy();
                        if (window.__bmfLenis === lenis) {
                            window.__bmfLenis = null;
                        }
                    }
                };
            });
        }, root);

        rafId = window.requestAnimationFrame(() => {
            ScrollTrigger.sort();
            ScrollTrigger.refresh();
        });

        return () => {
            window.cancelAnimationFrame(rafId);
            ctx.revert();
        };
    }, [rootRef]);
}
