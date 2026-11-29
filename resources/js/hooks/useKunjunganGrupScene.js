import { useEffect } from 'react';
import { getMotionGlobals, MQ_DESKTOP_MOTION } from './motion';

/*
 * T20 — Kunjungan Grup: Scroll-Scrubbed 6-Photo Stack -> Flush 4-Column Bento Grid (REVERSIBLE):
 * - Hanya aktif di desktop >= 1024px dengan prefers-reduced-motion: no-preference.
 * - 6 foto menumpuk miring di tengah (scale ~0.68, rotasi bervariasi) lalu di-scrub (scrub: 1)
 *   hingga melurus (rotate: 0deg, scale: 1) dan mengunci flush (gap: 0) ke bento grid 4x2.
 * - Reversibel penuh saat scroll naik; di mobile <= 1023px langsung tampil grid rapi tanpa transform.
 */
const TURNS = [-10, 7, -6, 9, -8, 5];

export default function useKunjunganGrupScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        const { gsap, ScrollTrigger } = getMotionGlobals();
        if (!section || !gsap || !ScrollTrigger) return undefined;

        const ctx = gsap.context(() => {
            const mm = gsap.matchMedia();

            mm.add(MQ_DESKTOP_MOTION, () => {
                const board = section.querySelector('.ev__board');
                const photos = [...section.querySelectorAll('.ev__ph')];
                if (!board || !photos.length) return undefined;

                const middle = (photos.length - 1) / 2;

                const tl = gsap.timeline({
                    scrollTrigger: {
                        trigger: board,
                        start: 'top 82%',
                        end: 'center 52%',
                        scrub: 1,
                        invalidateOnRefresh: true,
                    },
                });

                photos.forEach((photo, i) => {
                    // Pakai offsetLeft/offsetTop (bukan getBoundingClientRect) agar koordinat
                    // layout asli selalu akurat saat ScrollTrigger.refresh() meski sedang ter-transform.
                    const offsetFromCenter = () => ({
                        x: (board.clientWidth / 2 - (photo.offsetLeft + photo.offsetWidth / 2)) * 0.85,
                        y: (board.clientHeight / 2 - (photo.offsetTop + photo.offsetHeight / 2)) * 0.72,
                    });

                    tl.fromTo(
                        photo,
                        {
                            x: () => offsetFromCenter().x,
                            y: () => offsetFromCenter().y,
                            scale: 0.68,
                            rotation: TURNS[i % TURNS.length],
                            zIndex: photos.length - i,
                        },
                        {
                            x: 0,
                            y: 0,
                            scale: 1,
                            rotation: 0,
                            zIndex: 1,
                            ease: 'power2.inOut',
                            duration: 1,
                        },
                        Math.abs(i - middle) * 0.05
                    );
                });

                return undefined;
            });
        }, section);

        return () => ctx.revert();
    }, [sectionRef]);
}
