import { useEffect } from 'react';
import { getMotionGlobals, MQ_DESKTOP_MOTION } from './motion';

/*
 * T20 & T24 — Kunjungan Grup: Kolase Tumpuk Organik -> Grid Multi-Kolom:
 * - Interaksi utama kolase miring -> melebar staggered jadi grid 4 kolom x 2 baris
 *   ditangani oleh hover/focus/click CSS + state di KunjunganGrup.jsx.
 * - ScrollTrigger memberi entry lift halus pada papan kolase (.ev__board) tanpa
 *   menimpa transform tiap tile (.ev__ph), sehingga timing scroll & hover selaras.
 */
export default function useKunjunganGrupScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        const { gsap, ScrollTrigger } = getMotionGlobals();
        if (!section || !gsap || !ScrollTrigger) return undefined;

        const ctx = gsap.context(() => {
            const mm = gsap.matchMedia();

            mm.add(MQ_DESKTOP_MOTION, () => {
                const board = section.querySelector('.ev__board');
                if (!board) return undefined;

                section.setAttribute('data-grup-ready', 'true');

                gsap.fromTo(
                    board,
                    { y: 28, opacity: 0.9 },
                    {
                        y: 0,
                        opacity: 1,
                        ease: 'none',
                        scrollTrigger: {
                            trigger: board,
                            start: 'top 88%',
                            end: 'top 52%',
                            scrub: 0.6,
                            invalidateOnRefresh: true,
                        },
                    }
                );

                return () => {
                    section.removeAttribute('data-grup-ready');
                };
            });
        }, section);

        return () => ctx.revert();
    }, [sectionRef]);
}
