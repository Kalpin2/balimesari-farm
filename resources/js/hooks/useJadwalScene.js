import { useEffect } from 'react';
import { MQ_DESKTOP_MOTION, MQ_MOBILE_MOTION, observeMobileReveal, observeScrollProgress, watchMedia } from './motion';

/*
 * T19 — Jadwal/Workshop: Center-Outward Slit Photo Reveal:
 * - Desktop >= 1024px: foto besar kolom kanan (.sc__ph) membuka simetris dari celah tengah:
 *   clip-path: inset(0% 45% 0% 45%) -> inset(0% 0% 0% 0%) sesuai progres scroll.
 * - Mobile <= 1023px: entrance lift compositor-only ringan pada foto & daftar jadwal.
 */
export default function useJadwalScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        const stopDesktop = watchMedia(MQ_DESKTOP_MOTION, () => {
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

        const stopMobile = watchMedia(MQ_MOBILE_MOTION, () => {
            const photo = section.querySelector('.sc__ph');
            const rows = [...section.querySelectorAll('.jdw__row')];
            const targets = [photo, ...rows].filter(Boolean);
            if (!targets.length) return undefined;

            return observeMobileReveal(targets, {
                y: 18,
                opacity: 0.86,
                staggerMs: 40,
                durationMs: 520,
            });
        });

        return () => {
            stopDesktop();
            stopMobile();
        };
    }, [sectionRef]);
}
