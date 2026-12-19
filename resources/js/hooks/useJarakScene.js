import { useEffect } from 'react';
import { EXPO_OUT, MQ_MOTION, observeEnterOnce, runWaapi, watchMedia } from './motion';

/*
 * Jarak Lokasi (0–40 KM) — Proportional Sweep on Viewport Enter:
 * - Pada scrollY = 0, setiap bar memakai lebar matematis --bar-pct dengan scaleX(1)
 *   sehingga Invariant #4 selalu akurat tanpa perlu scroll.
 * - Saat user menggulir masuk ke #jarak, seluruh bar menyapu halus dari scaleX(0.18) -> 1
 *   dengan kurva expo.out (850ms, stagger 60ms) dan berhenti tepat di scaleX(1).
 */
export default function useJarakScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const list = section.querySelector('.jrk__rows');
            const bars = [...section.querySelectorAll('.jrk__line')];
            if (!list || !bars.length) return undefined;

            bars.forEach((bar) => {
                bar.style.transformOrigin = 'left center';
            });

            const stopEnter = observeEnterOnce(
                list,
                () =>
                    bars.map((bar, idx) =>
                        runWaapi(
                            bar,
                            [
                                { transform: 'scaleX(0.18)' },
                                { transform: 'scaleX(1)' },
                            ],
                            { duration: 850, delay: idx * 60, easing: EXPO_OUT }
                        )
                    ),
                { threshold: 0.16, rootMargin: '0px 0px -6% 0px' }
            );

            return () => {
                stopEnter();
                bars.forEach((bar) => {
                    bar.style.transformOrigin = '';
                });
            };
        });
    }, [sectionRef]);
}
