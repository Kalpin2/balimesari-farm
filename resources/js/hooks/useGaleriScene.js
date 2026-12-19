import { useEffect } from 'react';
import { lerp, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * Galeri Kegiatan — Subtle Inner-Frame Scrubbed Depth:
 * - Gambar (<img>) di dalam bingkai overflow: hidden bergeser halus (yPercent: -5 -> +5,
 *   scale: 1.06 -> 1.0) mengikuti scroll, sementara kartu luar & caption tetap 100% statis
 *   dan bebas tabrakan dengan section #alur.
 */
export default function useGaleriScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const grid = section.querySelector('.work__grid');
            const imgs = grid ? [...grid.querySelectorAll('.work__item img')] : [];
            if (!grid || !imgs.length) return undefined;

            const stopObserver = observeScrollProgress(
                grid,
                (rect, vh) => (vh - rect.top) / Math.max(1, vh + rect.height),
                (progress) => {
                    imgs.forEach((img, idx) => {
                        const dir = idx % 2 === 0 ? 1 : -1;
                        const yPct = lerp(-5 * dir, 5 * dir, progress);
                        const scale = lerp(1.09, 1.04, progress);
                        img.style.transform = `translate3d(0, ${yPct.toFixed(2)}%, 0) scale(${scale.toFixed(4)})`;
                    });
                },
                { rootMargin: '260px 0px' }
            );

            return () => {
                stopObserver();
                imgs.forEach((img) => {
                    img.style.transform = '';
                });
            };
        });
    }, [sectionRef]);
}
