import { useEffect } from 'react';
import { getMotionGlobals, MQ_DESKTOP_MOTION } from './motion';

/*
 * T17 — Paket Wisata: Sticky Split-Screen + Active Highlight + Bidirectional RTL Image Wipe:
 * - Hanya aktif di desktop >= 1024px dengan prefers-reduced-motion: no-preference.
 * - Saat item kanan memasuki area tengah viewport (start: "top 55%", end: "bottom 45%"):
 *   (a) judul aktif berubah warna (--primary terang / --secondary gelap), item lain --text;
 *   (b) foto kiri berganti dengan horizontal wipe kanan-ke-kiri:
 *       clip-path: inset(0% 0% 0% 100%) -> inset(0% 0% 0% 0%), 0.55s power3.inOut,
 *       reversibel saat scroll naik.
 */
export default function usePaketScene(sectionRef, onActiveChange) {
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

                let current = 0;
                let zCounter = count + 2;

                slides.slice(0, count).forEach((slide, i) => {
                    gsap.set(slide, {
                        opacity: 1,
                        zIndex: i === 0 ? 2 : 1,
                        clipPath: i === 0 ? 'inset(0% 0% 0% 0%)' : 'inset(0% 0% 0% 100%)',
                    });
                });

                const activate = (nextIndex) => {
                    if (typeof onActiveChange === 'function') {
                        onActiveChange(nextIndex);
                    }

                    if (nextIndex === current) return;

                    const prevSlide = slides[current];
                    const nextSlide = slides[nextIndex];
                    current = nextIndex;

                    if (prevSlide) {
                        gsap.killTweensOf(prevSlide);
                        gsap.set(prevSlide, {
                            clipPath: 'inset(0% 0% 0% 0%)',
                            zIndex: zCounter - 1,
                        });
                    }

                    if (nextSlide) {
                        zCounter += 1;
                        gsap.killTweensOf(nextSlide);
                        gsap.set(nextSlide, { zIndex: zCounter, opacity: 1 });
                        gsap.fromTo(
                            nextSlide,
                            { clipPath: 'inset(0% 0% 0% 100%)' },
                            {
                                clipPath: 'inset(0% 0% 0% 0%)',
                                duration: 0.55,
                                ease: 'power3.inOut',
                                overwrite: 'auto',
                            }
                        );
                    }
                };

                rows.slice(0, count).forEach((row, i) => {
                    ScrollTrigger.create({
                        trigger: row,
                        start: 'top 55%',
                        end: 'bottom 45%',
                        invalidateOnRefresh: true,
                        onEnter: () => activate(i),
                        onEnterBack: () => activate(i),
                    });
                });

                return () => {
                    section.removeAttribute('data-paket-anim');
                };
            });
        }, section);

        return () => ctx.revert();
    }, [sectionRef, onActiveChange]);
}
