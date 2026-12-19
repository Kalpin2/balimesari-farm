import { useEffect } from 'react';
import { APPLE_EASE, lerp, MQ_MOTION, observeEnterOnce, observeScrollProgress, runWaapi, watchMedia } from './motion';

/*
 * Cek Status Reservasi — Background Scrubbed Depth + Gentle Card Settle:
 * - Latar foto kebun bergeser halus (yPercent: -5 -> +5, scale 1.10 -> 1.05).
 * - Kartu form tetap presisi di tengah tanpa geser horizontal; settle tipis y: 16 -> 0 saat masuk.
 */
export default function useCekStatusScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const bgImg = section.querySelector('.ct__room img');
            const card = section.querySelector('.ct__card');
            if (!bgImg && !card) return undefined;

            const stopParallax = bgImg
                ? observeScrollProgress(
                    section,
                    (rect, vh) => (vh - rect.top) / Math.max(1, vh + rect.height),
                    (progress) => {
                        const yPct = lerp(-5, 5, progress);
                        const scale = lerp(1.10, 1.05, progress);
                        bgImg.style.transform = `translate3d(0, ${yPct.toFixed(2)}%, 0) scale(${scale.toFixed(4)})`;
                    },
                    { rootMargin: '240px 0px' }
                )
                : () => {};

            const stopEnter = card
                ? observeEnterOnce(
                    card,
                    () => [
                        runWaapi(
                            card,
                            [
                                { transform: 'translate3d(0, 16px, 0)', opacity: 0.88 },
                                { transform: 'translate3d(0, 0, 0)', opacity: 1 },
                            ],
                            { duration: 720, easing: APPLE_EASE }
                        ),
                    ],
                    { threshold: 0.16 }
                )
                : () => {};

            return () => {
                stopParallax();
                stopEnter();
                if (bgImg) bgImg.style.transform = '';
            };
        });
    }, [sectionRef]);
}
