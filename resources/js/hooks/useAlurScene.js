import { useEffect } from 'react';
import { APPLE_EASE, MQ_MOTION, observeEnterOnce, runWaapi, watchMedia } from './motion';

/*
 * Alur Kunjungan 01–05 — Staggered Editorial Card Rise (NO 1500px pin runway):
 * - Resting state tetap grid editorial 3+2 rapat (gap 44px, opacity 1).
 * - Saat #alur masuk viewport, 5 kartu bangkit berurutan halus (y: 28 -> 0, scale: 0.985 -> 1,
 *   stagger 85ms, 750ms Apple power3.out).
 */
export default function useAlurScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const track = section.querySelector('.alr__track');
            const panels = [...section.querySelectorAll('.alr__panel')];
            if (!track || !panels.length) return undefined;

            const stopEnter = observeEnterOnce(
                track,
                () =>
                    panels.map((panel, idx) =>
                        runWaapi(
                            panel,
                            [
                                { transform: 'translate3d(0, 28px, 0) scale(0.985)', opacity: 0.78 },
                                { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
                            ],
                            { duration: 750, delay: idx * 85, easing: APPLE_EASE }
                        )
                    ),
                { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
            );

            return () => {
                stopEnter();
            };
        });
    }, [sectionRef]);
}
