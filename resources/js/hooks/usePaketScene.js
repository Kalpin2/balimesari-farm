import { useEffect, useRef } from 'react';
import { clamp01, easeInOutQuad, easeOutQuad, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T17 & T24 — Paket Wisata Split Sticky Scene (scene:bench):
 * - Aktif di desktop DAN mobile (selama prefers-reduced-motion: no-preference):
 *   1) Frame foto (.bench__frame) sticky di kiri (desktop) atau puncak compact (mobile).
 *   2) Saat daftar paket (.bench__rows) di-scroll, tiap foto di dek (.bench__ph) meluncur
 *      halus ke kiri (translate3d(0% -> -100%)) sesuai progres scroll (scrub), sembari foto
 *      berikutnya di belakang membesar lembut (scale 1.14 -> 1.0) — persis referensi 8B.
 *   3) Hover/klik pada baris paket juga dapat meninjau foto terkait dengan transisi halus,
 *      lalu otomatis kembali mengikuti progres scroll begitu pengguna menggulir halaman.
 */
export default function usePaketScene(sectionRef, activeIdx, onActiveChange) {
    const onChangeRef = useRef(onActiveChange);
    const activeIdxRef = useRef(activeIdx);
    const controlRef = useRef({ setManualTarget: null });
    onChangeRef.current = onActiveChange;
    activeIdxRef.current = activeIdx;

    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const rowsWrap = section.querySelector('.bench__rows');
            const slides = [...section.querySelectorAll('.bench__ph')];
            const rows = [...section.querySelectorAll('.bench__row')];
            const count = Math.min(slides.length, rows.length);
            if (!rowsWrap || count < 2) return undefined;

            const activeSlides = slides.slice(0, count);
            const imgs = activeSlides.map((slide) => slide.querySelector('img'));

            section.setAttribute('data-paket-anim', 'true');
            activeSlides.forEach((slide, i) => {
                slide.style.zIndex = String(count - i);
                slide.style.opacity = '1';
                slide.style.transform = 'translate3d(0%, 0, 0)';
            });

            let currentPos = 0;
            let scrollPos = 0;
            let manualTarget = null;
            let manualRaf = 0;
            let lastScrollY = window.scrollY || 0;
            let lastReportedIdx = activeIdxRef.current || 0;

            const applyDeck = (pos) => {
                currentPos = pos;
                if (imgs[0]) {
                    imgs[0].style.transform = 'scale(1)';
                }
                for (let i = 0; i < count - 1; i += 1) {
                    const seg = clamp01((pos - (i + 0.45)) / 0.45);
                    const slideEased = easeInOutQuad(seg);
                    activeSlides[i].style.transform = `translate3d(${(-100 * slideEased).toFixed(3)}%, 0, 0)`;

                    const nextImg = imgs[i + 1];
                    if (nextImg) {
                        const scale = 1 + 0.14 * (1 - easeOutQuad(seg));
                        nextImg.style.transform = `scale(${scale.toFixed(4)})`;
                    }
                }
                activeSlides[count - 1].style.transform = 'translate3d(0%, 0, 0)';

                const nearest = Math.min(count - 1, Math.max(0, Math.round(pos)));
                if (nearest !== lastReportedIdx) {
                    lastReportedIdx = nearest;
                    onChangeRef.current?.(nearest);
                }
            };

            const animateManual = () => {
                manualRaf = 0;
                if (manualTarget === null) return;
                const diff = manualTarget - currentPos;
                if (Math.abs(diff) < 0.005) {
                    applyDeck(manualTarget);
                    return;
                }
                applyDeck(currentPos + diff * 0.22);
                manualRaf = window.requestAnimationFrame(animateManual);
            };

            controlRef.current.setManualTarget = (idx) => {
                const clamped = Math.min(count - 1, Math.max(0, idx));
                manualTarget = clamped;
                if (!manualRaf) {
                    manualRaf = window.requestAnimationFrame(animateManual);
                }
            };

            const onWindowScroll = () => {
                const y = window.scrollY || 0;
                if (Math.abs(y - lastScrollY) > 6) {
                    manualTarget = null;
                    if (manualRaf) {
                        window.cancelAnimationFrame(manualRaf);
                        manualRaf = 0;
                    }
                    lastScrollY = y;
                }
            };

            window.addEventListener('scroll', onWindowScroll, { passive: true });

            const stopObserver = observeScrollProgress(
                rowsWrap,
                (rect, vh) => {
                    const startY = vh * 0.62;
                    return (startY - rect.top) / Math.max(1, rect.height);
                },
                (progress) => {
                    scrollPos = progress * (count - 1);
                    if (manualTarget === null) {
                        applyDeck(scrollPos);
                    }
                },
                { rootMargin: '360px 0px' }
            );

            return () => {
                stopObserver();
                window.removeEventListener('scroll', onWindowScroll);
                if (manualRaf) window.cancelAnimationFrame(manualRaf);
                controlRef.current.setManualTarget = null;
                section.removeAttribute('data-paket-anim');
                activeSlides.forEach((slide, i) => {
                    slide.style.zIndex = '';
                    slide.style.opacity = '';
                    slide.style.transform = '';
                    if (imgs[i]) imgs[i].style.transform = '';
                });
            };
        });
    }, [sectionRef]);

    return {
        previewIndex: (idx) => {
            controlRef.current.setManualTarget?.(idx);
        },
    };
}
