import { useEffect, useRef } from 'react';
import { getMotionGlobals, MQ_DESKTOP_MOTION } from './motion';

/*
 * T17 & T24 — Paket Wisata: Sticky Split-Screen + Active Highlight + Bidirectional RTL Image Wipe:
 * - Hanya aktif di desktop >= 1024px dengan prefers-reduced-motion: no-preference.
 * - Merespons baik perpindahan scroll maupun hover/fokus/klik pada item kanan:
 *   foto kiri berganti mulus dengan horizontal wipe kanan-ke-kiri
 *   (clip-path: inset(0% 0% 0% 100%) -> inset(0% 0% 0% 0%), 0.55s power3.inOut).
 */
export default function usePaketScene(sectionRef, activeIdx, onActiveChange) {
    const stateRef = useRef({ current: 0, zCounter: 10, slides: [], animReady: false });

    useEffect(() => {
        const section = sectionRef?.current;
        const { gsap, ScrollTrigger } = getMotionGlobals();
        if (!section || !gsap || !ScrollTrigger) return undefined;

        const ctx = gsap.context(() => {
            const mm = gsap.matchMedia();

            mm.add(MQ_DESKTOP_MOTION, () => {
                const slides = [...section.querySelectorAll('.bench__ph')];
                const rows = [...section.querySelectorAll('.bench__row')];
                const count = Math.min(slides.length, rows.length);
                if (count < 2) return undefined;

                section.setAttribute('data-paket-anim', 'true');
                stateRef.current = {
                    current: 0,
                    zCounter: count + 2,
                    slides: slides.slice(0, count),
                    animReady: true,
                };

                slides.slice(0, count).forEach((slide, i) => {
                    gsap.set(slide, {
                        opacity: 1,
                        zIndex: i === 0 ? 2 : 1,
                        clipPath: i === 0 ? 'inset(0% 0% 0% 0%)' : 'inset(0% 0% 0% 100%)',
                    });
                });

                rows.slice(0, count).forEach((row, i) => {
                    ScrollTrigger.create({
                        trigger: row,
                        start: 'top 55%',
                        end: 'bottom 45%',
                        invalidateOnRefresh: true,
                        onEnter: () => {
                            if (typeof onActiveChange === 'function') onActiveChange(i);
                        },
                        onEnterBack: () => {
                            if (typeof onActiveChange === 'function') onActiveChange(i);
                        },
                    });
                });

                return () => {
                    stateRef.current.animReady = false;
                    section.removeAttribute('data-paket-anim');
                };
            });
        }, section);

        return () => ctx.revert();
    }, [sectionRef, onActiveChange]);

    useEffect(() => {
        const { gsap } = getMotionGlobals();
        const st = stateRef.current;
        if (!gsap || !st.animReady) return;
        if (activeIdx === st.current) return;

        const prevSlide = st.slides[st.current];
        const nextSlide = st.slides[activeIdx];
        st.current = activeIdx;

        if (prevSlide) {
            gsap.killTweensOf(prevSlide);
            gsap.set(prevSlide, {
                clipPath: 'inset(0% 0% 0% 0%)',
                zIndex: st.zCounter - 1,
            });
        }

        if (nextSlide) {
            st.zCounter += 1;
            gsap.killTweensOf(nextSlide);
            gsap.set(nextSlide, { zIndex: st.zCounter, opacity: 1 });
            gsap.fromTo(
                nextSlide,
                { clipPath: 'inset(0% 0% 0% 100%)' },
                {
                    clipPath: 'inset(0% 0% 0% 0%)',
                    duration: 0.45,
                    ease: 'power3.inOut',
                    overwrite: 'auto',
                }
            );
        }
    }, [activeIdx]);
}
