import { useEffect } from 'react';
import { getMotionGlobals, MQ_DESKTOP_MOTION } from './motion';

/*
 * T16 & T24 — Galeri: 3-Column Parallax Convergence Grid (edge-to-edge 3x2):
 * - Di desktop >= 1024px: kolom tengah mulai lebih tinggi (y negatif) dibanding
 *   kolom kiri & kanan, lalu merata sejajar menjadi grid editorial 3x2 saat di-scroll.
 * - Script Slide-In pada .work__ribbon ditangani utilitas bersama T13.
 */
export default function useGaleriScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        const { gsap, ScrollTrigger } = getMotionGlobals();
        if (!section || !gsap || !ScrollTrigger) return undefined;

        const ctx = gsap.context(() => {
            const mm = gsap.matchMedia();

            mm.add(MQ_DESKTOP_MOTION, () => {
                const grid = section.querySelector('.work__grid');
                const items = [...section.querySelectorAll('.work__item')];
                if (!grid || !items.length) return undefined;

                const offsets = [20, -28, 24];

                const tl = gsap.timeline({
                    scrollTrigger: {
                        trigger: grid,
                        start: 'top bottom',
                        end: 'center 55%',
                        scrub: 1,
                        invalidateOnRefresh: true,
                    },
                });

                items.forEach((item, index) => {
                    const col = index % 3;
                    tl.fromTo(
                        item,
                        { y: offsets[col] },
                        { y: 0, ease: 'none', duration: 1 },
                        0
                    );
                });

                return undefined;
            });
        }, section);

        return () => ctx.revert();
    }, [sectionRef]);
}
