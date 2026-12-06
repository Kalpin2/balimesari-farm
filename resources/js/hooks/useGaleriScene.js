import { useEffect } from 'react';
import { easeOutQuad, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T16 & T24 — Galeri: Multi-Column Parallax Convergence Grid (scene:drift):
 * - Aktif di desktop (3 kolom: [16vh, -9vh, 26vh]) DAN mobile (2 kolom: [14vh, -8vh]),
 *   persis mengikuti referensi 8B Moth & Marigold.
 * - Kolom mulai tergeser vertikal dramatis saat masuk viewport, lalu merata sejajar
 *   menjadi grid editorial rapat saat di-scroll ke tengah layar (reversibel).
 */
export default function useGaleriScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const grid = section.querySelector('.work__grid');
            const items = [...section.querySelectorAll('.work__item')];
            if (!grid || !items.length) return undefined;

            const stopObserver = observeScrollProgress(
                grid,
                (rect, vh) => {
                    const startY = vh;
                    const endTop = vh * 0.55 - rect.height * 0.5;
                    return (startY - rect.top) / Math.max(1, startY - endTop);
                },
                (progress, _rect, vh, vw) => {
                    const eased = easeOutQuad(progress);
                    const pattern = vw >= 768 ? [16, -9, 26] : [14, -8];
                    const cols = pattern.length;

                    items.forEach((item, index) => {
                        const offsetVh = pattern[index % cols];
                        const y = (1 - eased) * (offsetVh / 100) * vh;
                        item.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
                    });
                },
                { rootMargin: '360px 0px' }
            );

            return () => {
                stopObserver();
                items.forEach((item) => {
                    item.style.transform = '';
                });
            };
        });
    }, [sectionRef]);
}
