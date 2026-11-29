import { useEffect } from 'react';
import { getMotionGlobals, MQ_DESKTOP_MOTION } from './motion';

/*
 * T22 — Alur Reservasi: Pinned Horizontal Timeline Track (5 Panel Full-Width):
 * - Hanya aktif di desktop >= 1024px dengan prefers-reduced-motion: no-preference.
 * - pin: true, scrub: 1, invalidateOnRefresh: true, xPercent: -100 * (panels.length - 1).
 * - Di <= 1023px dan prefers-reduced-motion: reduce, atribut data-alur-pin tidak dipasang
 *   sehingga 5 panel tampil vertikal bertumpuk rapi tanpa horizontal overflow.
 */
export default function useAlurScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        const { gsap, ScrollTrigger } = getMotionGlobals();
        if (!section || !gsap || !ScrollTrigger) return undefined;

        const ctx = gsap.context(() => {
            const mm = gsap.matchMedia();

            mm.add(MQ_DESKTOP_MOTION, () => {
                const stage = section.querySelector('.dusk__stage');
                const panels = [...section.querySelectorAll('.dusk__panel')];
                if (!stage || panels.length < 2) return undefined;

                section.setAttribute('data-alur-pin', 'true');

                gsap.to(panels, {
                    xPercent: -100 * (panels.length - 1),
                    ease: 'none',
                    scrollTrigger: {
                        trigger: stage,
                        pin: true,
                        scrub: 1,
                        anticipatePin: 1,
                        invalidateOnRefresh: true,
                        end: () => `+=${stage.offsetWidth * (panels.length - 1)}`,
                    },
                });

                return () => {
                    section.removeAttribute('data-alur-pin');
                };
            });
        }, section);

        return () => ctx.revert();
    }, [sectionRef]);
}
