import { useEffect } from 'react';
import { MQ_DESKTOP_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T19 — Jadwal/Workshop: Center-Outward Slit Photo Reveal:
 * - Foto besar kolom kanan (.sc__ph) membuka simetris dari celah tengah:
 *   clip-path: inset(0% 45% 0% 45%) -> inset(0% 0% 0% 0%) sesuai progres scroll.
 * - Di mobile <= 1023px & prefers-reduced-motion: reduce, foto tampil penuh tanpa clip-path.
 */
export default function useJadwalScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_DESKTOP_MOTION, () => {
            const photo = section.querySelector('.sc__ph');
            if (!photo) return undefined;

            const stopObserver = observeScrollProgress(
                photo,
                (rect, vh) => (vh * 0.86 - rect.top) / Math.max(1, vh * 0.51),
                (progress) => {
                    const insetX = (1 - progress) * 45;
                    photo.style.clipPath = `inset(0% ${insetX.toFixed(2)}% 0% ${insetX.toFixed(2)}%)`;
                }
            );

            return () => {
                stopObserver();
                photo.style.clipPath = '';
            };
        });
    }, [sectionRef]);
}
