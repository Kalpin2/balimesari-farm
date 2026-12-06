import { useEffect } from 'react';
import { MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * Ulasan Pengunjung — Sticky Photo Vertical Parallax (scene:letter):
 * - Aktif di desktop DAN mobile (selama prefers-reduced-motion: no-preference),
 *   persis mengikuti referensi 8B Moth & Marigold.
 * - Foto di dalam .nt__frame diberi tinggi ekstra (132%) lalu bergeser vertikal
 *   halus (0 -> frameH - imgH) saat pengunjung menggulir melewati kartu ulasan.
 */
export default function useUlasanScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const frame = section.querySelector('.nt__frame');
            const img = frame?.querySelector('img');
            const letter = section.querySelector('.nt__letter');
            if (!frame || !img || !letter) return undefined;

            section.setAttribute('data-letter-ready', 'true');

            let travel = 0;
            const measure = () => {
                travel = Math.min(0, frame.clientHeight - img.offsetHeight);
            };
            measure();

            let resizeObserver = null;
            if ('ResizeObserver' in window) {
                resizeObserver = new window.ResizeObserver(measure);
                resizeObserver.observe(frame);
                resizeObserver.observe(img);
            }

            const stopObserver = observeScrollProgress(
                letter,
                (rect, vh, vw) => {
                    const targetRect = vw < 900 ? frame.getBoundingClientRect() : rect;
                    const startY = vh * 0.78;
                    const endTop = vh * 0.65 - targetRect.height;
                    return (startY - targetRect.top) / Math.max(1, startY - endTop);
                },
                (progress) => {
                    const y = travel * progress;
                    img.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
                },
                { rootMargin: '320px 0px' }
            );

            return () => {
                stopObserver();
                if (resizeObserver) resizeObserver.disconnect();
                img.style.transform = '';
                section.removeAttribute('data-letter-ready');
            };
        });
    }, [sectionRef]);
}
