import { useEffect } from 'react';
import { APPLE_EASE, lerp, MQ_MOTION, observeEnterOnce, observeScrollProgress, runWaapi, watchMedia } from './motion';

/*
 * Ulasan Pengunjung — Inner-Frame Depth + Subtle Vertical Settle:
 * - Foto kiri melakukan subtle scrubbed depth di dalam frame overflow: hidden.
 * - Kartu ulasan masuk dengan settle vertikal halus (y: 20 -> 0) sekali jalan.
 */
export default function useUlasanScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const frame = section.querySelector('.nt__frame');
            const img = frame?.querySelector('img');
            const letter = section.querySelector('.nt__letter');
            if (!frame || !letter) return undefined;

            const stopParallax = img
                ? observeScrollProgress(
                    frame,
                    (rect, vh) => (vh - rect.top) / Math.max(1, vh + rect.height),
                    (progress) => {
                        const yPct = lerp(-4.5, 4.5, progress);
                        img.style.transform = `translate3d(0, ${yPct.toFixed(2)}%, 0) scale(1.09)`;
                    },
                    { rootMargin: '240px 0px' }
                )
                : () => {};

            const stopEnter = observeEnterOnce(
                letter,
                () => [
                    runWaapi(
                        letter,
                        [
                            { transform: 'translate3d(0, 20px, 0)', opacity: 0.84 },
                            { transform: 'translate3d(0, 0, 0)', opacity: 1 },
                        ],
                        { duration: 720, easing: APPLE_EASE }
                    ),
                ],
                { threshold: 0.18 }
            );

            return () => {
                stopParallax();
                stopEnter();
                if (img) img.style.transform = '';
            };
        });
    }, [sectionRef]);
}
