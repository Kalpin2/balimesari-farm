import { useEffect } from 'react';
import { MQ_DESKTOP_MOTION, MQ_MOBILE_MOTION, observeMobileReveal, observeScrollProgress, watchMedia } from './motion';

/*
 * T16 & T24 — Galeri: 3-Column Parallax Convergence Grid (edge-to-edge 3x2):
 * - Di desktop >= 1024px: kolom tengah mulai lebih tinggi (y negatif) dibanding
 *   kolom kiri & kanan, lalu merata sejajar menjadi grid editorial 3x2 saat di-scroll.
 * - Di mobile <= 1023px: staggered entrance lift compositor-only pada tiap item galeri.
 */
export default function useGaleriScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        const stopDesktop = watchMedia(MQ_DESKTOP_MOTION, () => {
            const grid = section.querySelector('.work__grid');
            const items = [...section.querySelectorAll('.work__item')];
            if (!grid || !items.length) return undefined;

            const offsets = [20, -28, 24];

            const stopObserver = observeScrollProgress(
                grid,
                (rect, vh) => {
                    const startY = vh;
                    const endCenterY = vh * 0.55;
                    const total = startY - (endCenterY - rect.height * 0.5);
                    return (startY - rect.top) / Math.max(1, total);
                },
                (progress) => {
                    items.forEach((item, index) => {
                        const y = (1 - progress) * offsets[index % 3];
                        item.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
                    });
                }
            );

            return () => {
                stopObserver();
                items.forEach((item) => {
                    item.style.transform = '';
                });
            };
        });

        const stopMobile = watchMedia(MQ_MOBILE_MOTION, () => {
            const items = [...section.querySelectorAll('.work__item')];
            if (!items.length) return undefined;

            return observeMobileReveal(items, {
                y: 18,
                opacity: 0.85,
                staggerMs: 55,
                durationMs: 520,
            });
        });

        return () => {
            stopDesktop();
            stopMobile();
        };
    }, [sectionRef]);
}
