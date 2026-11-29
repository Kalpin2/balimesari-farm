import { useEffect } from 'react';
import { getMotionGlobals, MQ_DESKTOP_MOTION } from './motion';

/*
 * T16 — Galeri: 3-Column Parallax Convergence Grid:
 * - Di desktop >= 1024px (grid 3 kolom x 2 baris): kolom tengah mulai lebih tinggi
 *   (y negatif) dibanding kolom kiri & kanan, lalu merata sejajar jadi grid 3x2 saat di-scroll (scrub: 1).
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

                // Kolom 0 (kiri): +40px, Kolom 1 (tengah): -64px (lebih tinggi), Kolom 2 (kanan): +56px
                const offsets = [40, -64, 56];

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
