import { useEffect } from 'react';
import { lerp, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * Jadwal Kunjungan — Inner-Frame Scrubbed Parallax (tanpa clip-path slit):
 * - Foto tampil penuh 100% di resting state.
 * - Saat di-scroll, <img> di dalam .jdw__media (overflow: hidden) bergeser halus
 *   yPercent: -5 -> +5 dengan scale 1.10 -> 1.05.
 */
export default function useJadwalScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const media = section.querySelector('.jdw__media');
            const img = media?.querySelector('img');
            if (!media || !img) return undefined;

            const stopObserver = observeScrollProgress(
                media,
                (rect, vh) => (vh - rect.top) / Math.max(1, vh + rect.height),
                (progress) => {
                    const yPct = lerp(-5, 5, progress);
                    const scale = lerp(1.10, 1.05, progress);
                    img.style.transform = `translate3d(0, ${yPct.toFixed(2)}%, 0) scale(${scale.toFixed(4)})`;
                },
                { rootMargin: '240px 0px' }
            );

            return () => {
                stopObserver();
                img.style.transform = '';
            };
        });
    }, [sectionRef]);
}
