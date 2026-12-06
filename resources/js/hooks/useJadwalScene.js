import { useEffect } from 'react';
import { easeInOutQuad, easeOutQuad, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T19 — Jadwal/Workshop: Center-Outward Slit Photo Reveal + Inner Zoom (effect:window):
 * - Aktif di desktop DAN mobile (selama prefers-reduced-motion: no-preference),
 *   persis mengikuti referensi 8B Moth & Marigold.
 * - Kontainer foto (.jdw__media) membuka simetris dari celah tengah:
 *   clip-path: inset(0% 42% 0% 42%) -> inset(0% 0% 0% 0%) sesuai progres scroll,
 *   sembari foto di dalamnya (.sc__ph / img) zoom halus dari scale(1.18) -> scale(1).
 */
export default function useJadwalScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const media = section.querySelector('.jdw__media');
            const img = media?.querySelector('img') || section.querySelector('.sc__ph');
            const target = media || img;
            if (!target) return undefined;

            const stopObserver = observeScrollProgress(
                target,
                (rect, vh) => (vh * 0.88 - rect.top) / Math.max(1, vh * 0.52),
                (progress) => {
                    const insetX = (1 - easeInOutQuad(progress)) * 42;
                    target.style.clipPath = `inset(0% ${insetX.toFixed(2)}% 0% ${insetX.toFixed(2)}%)`;

                    if (img && img !== target) {
                        const scale = 1 + (1 - easeOutQuad(progress)) * 0.18;
                        img.style.transform = `scale(${scale.toFixed(4)})`;
                    }
                },
                { rootMargin: '320px 0px' }
            );

            return () => {
                stopObserver();
                target.style.clipPath = '';
                if (img && img !== target) {
                    img.style.transform = '';
                }
            };
        });
    }, [sectionRef]);
}
