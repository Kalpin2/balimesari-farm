import { useEffect } from 'react';
import { getMotionGlobals, MQ_DESKTOP_MOTION } from './motion';

/*
 * T18 — Scroll-Scrubbed Metric/Distance Bar Chart (Per Row, Reversibel):
 * - Tiap baris (.gr__row) di-scrub individual (scrub: 1):
 *   garis 1px (.gr__line) memanjang 0% -> target% (scaleX: 0 -> 1) dan badge kotak tajam 0px
 *   (.gr__pin) ikut bergerak di ujung kanan garis (-offsetLeft -> 0).
 * - Di mobile <= 1023px & prefers-reduced-motion: reduce, bar langsung tampil pada nilai akhirnya.
 */
export default function useJarakScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        const { gsap, ScrollTrigger } = getMotionGlobals();
        if (!section || !gsap || !ScrollTrigger) return undefined;

        const ctx = gsap.context(() => {
            const mm = gsap.matchMedia();

            mm.add(MQ_DESKTOP_MOTION, () => {
                const rows = [...section.querySelectorAll('.gr__row')];
                if (!rows.length) return undefined;

                rows.forEach((row) => {
                    const line = row.querySelector('.gr__line');
                    const pin = row.querySelector('.gr__pin');
                    if (!line && !pin) return;

                    const tl = gsap.timeline({
                        scrollTrigger: {
                            trigger: row,
                            start: 'top 90%',
                            end: 'top 52%',
                            scrub: 1,
                            invalidateOnRefresh: true,
                        },
                    });

                    if (line) {
                        tl.fromTo(
                            line,
                            { scaleX: 0, transformOrigin: '0% 50%' },
                            { scaleX: 1, ease: 'none', duration: 1 },
                            0
                        );
                    }

                    if (pin) {
                        tl.fromTo(
                            pin,
                            { x: () => -pin.offsetLeft },
                            { x: 0, ease: 'none', duration: 1 },
                            0
                        );
                    }
                });

                return undefined;
            });
        }, section);

        return () => ctx.revert();
    }, [sectionRef]);
}
