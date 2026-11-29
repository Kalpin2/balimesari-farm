import { useEffect } from 'react';
import { getMotionGlobals, MQ_DESKTOP_MOTION } from './motion';

/*
 * T19 — Jadwal/Workshop: Center-Outward Slit Photo Reveal:
 * - Foto besar kolom kanan (.sc__ph) membuka simetris dari celah tengah:
 *   clip-path: inset(0% 45% 0% 45%) -> inset(0% 0% 0% 0%), scrub: 1, reversibel.
 * - Di mobile <= 1023px & prefers-reduced-motion: reduce, foto tampil penuh tanpa clip-path.
 */
export default function useJadwalScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        const { gsap, ScrollTrigger } = getMotionGlobals();
        if (!section || !gsap || !ScrollTrigger) return undefined;

        const ctx = gsap.context(() => {
            const mm = gsap.matchMedia();

            mm.add(MQ_DESKTOP_MOTION, () => {
                const photo = section.querySelector('.sc__ph');
                if (!photo) return undefined;

                gsap.fromTo(
                    photo,
                    { clipPath: 'inset(0% 45% 0% 45%)' },
                    {
                        clipPath: 'inset(0% 0% 0% 0%)',
                        ease: 'none',
                        scrollTrigger: {
                            trigger: photo,
                            start: 'top 86%',
                            end: 'center 52%',
                            scrub: 1,
                            invalidateOnRefresh: true,
                        },
                    }
                );

                return undefined;
            });
        }, section);

        return () => ctx.revert();
    }, [sectionRef]);
}
