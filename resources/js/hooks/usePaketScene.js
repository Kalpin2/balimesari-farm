import { useEffect, useRef } from 'react';
import { MQ_DESKTOP_MOTION, watchMedia } from './motion';

/*
 * T17 & T24 — Paket Wisata Split Sticky Scene:
 * - Di desktop >= 1024px & motion aktif:
 *   1) IntersectionObserver pada tiap baris kanan (.bench__row) mengaktifkan baris yang masuk pita tengah.
 *   2) Saat paket aktif berganti, foto terkait di kolom kiri (.bench__ph) masuk dengan
 *      RTL clip-path wipe (via native Web Animations API) agar terasa responsif tanpa GSAP.
 * - Di <= 1023px atau prefers-reduced-motion: reduce, fallback CSS opacity fade berjalan mulus.
 */
export default function usePaketScene(sectionRef, activeIdx, onActiveChange) {
    const stateRef = useRef({ current: 0, zCounter: 10, slides: [], animReady: false, activeAnim: null });
    const onChangeRef = useRef(onActiveChange);
    onChangeRef.current = onActiveChange;

    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_DESKTOP_MOTION, () => {
            const slides = [...section.querySelectorAll('.bench__ph')];
            const rows = [...section.querySelectorAll('.bench__row')];
            const count = Math.min(slides.length, rows.length);
            if (!count) return undefined;

            const activeSlides = slides.slice(0, count);
            stateRef.current = {
                current: 0,
                zCounter: 10,
                slides: activeSlides,
                animReady: true,
                activeAnim: null,
            };

            section.setAttribute('data-paket-anim', 'true');

            activeSlides.forEach((slide, i) => {
                slide.style.zIndex = i === 0 ? '10' : '0';
                slide.style.opacity = '1';
                slide.style.clipPath = i === 0 ? 'inset(0 0 0 0%)' : 'inset(0 0 0 100%)';
            });

            let io = null;
            if ('IntersectionObserver' in window) {
                io = new window.IntersectionObserver(
                    (entries) => {
                        for (const entry of entries) {
                            if (!entry.isIntersecting) continue;
                            const idx = rows.indexOf(entry.target);
                            if (idx >= 0 && idx < count) {
                                onChangeRef.current?.(idx);
                            }
                        }
                    },
                    { rootMargin: '-38% 0px -38% 0px', threshold: 0.01 }
                );
                rows.slice(0, count).forEach((row) => io.observe(row));
            }

            return () => {
                if (io) io.disconnect();
                if (stateRef.current.activeAnim) {
                    stateRef.current.activeAnim.cancel();
                }
                stateRef.current.animReady = false;
                stateRef.current.slides = [];
                section.removeAttribute('data-paket-anim');
                activeSlides.forEach((slide) => {
                    slide.style.zIndex = '';
                    slide.style.opacity = '';
                    slide.style.clipPath = '';
                });
            };
        });
    }, [sectionRef]);

    useEffect(() => {
        const st = stateRef.current;
        if (!st.animReady) return;
        if (activeIdx === st.current) return;

        const prevSlide = st.slides[st.current];
        const nextSlide = st.slides[activeIdx];
        if (!nextSlide) return;

        if (st.activeAnim) {
            st.activeAnim.cancel();
            st.activeAnim = null;
        }

        if (prevSlide) {
            prevSlide.style.zIndex = String(st.zCounter);
            prevSlide.style.clipPath = 'inset(0 0 0 0%)';
            prevSlide.style.opacity = '1';
        }

        st.zCounter += 1;
        nextSlide.style.zIndex = String(st.zCounter);
        nextSlide.style.opacity = '1';

        if (typeof nextSlide.animate === 'function') {
            nextSlide.style.clipPath = 'inset(0 0 0 0%)';
            st.activeAnim = nextSlide.animate(
                [{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)' }],
                { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );
        } else {
            nextSlide.style.clipPath = 'inset(0 0 0 0%)';
        }

        st.current = activeIdx;
    }, [activeIdx]);
}
