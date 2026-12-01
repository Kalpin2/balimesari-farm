import { useEffect } from 'react';
import { MQ_DESKTOP_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T18 — Scroll-Scrubbed Metric/Distance Bar Chart (Per Row, Reversibel):
 * - Tiap baris (.gr__row) memanjang progresif saat masuk viewport:
 *   garis 1px (.gr__line) memanjang 0% -> target% (scaleX: 0 -> 1) dan badge kotak tajam 0px
 *   (.gr__pin) ikut bergerak di ujung kanan garis (-offsetLeft -> 0).
 * - Di mobile <= 1023px & prefers-reduced-motion: reduce, bar langsung tampil pada nilai akhirnya.
 */
export default function useJarakScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_DESKTOP_MOTION, () => {
            const rows = [...section.querySelectorAll('.gr__row')];
            if (!rows.length) return undefined;

            const cleanups = rows.map((row) => {
                const line = row.querySelector('.gr__line');
                const pin = row.querySelector('.gr__pin');
                if (!line && !pin) return () => {};

                if (line) line.style.transformOrigin = '0% 50%';

                const stopObserver = observeScrollProgress(
                    row,
                    (rect, vh) => (vh * 0.9 - rect.top) / Math.max(1, vh * 0.38),
                    (progress) => {
                        if (line) {
                            line.style.transform = `scaleX(${progress.toFixed(4)})`;
                        }
                        if (pin) {
                            const x = (1 - progress) * -pin.offsetLeft;
                            pin.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
                        }
                    }
                );

                return () => {
                    stopObserver();
                    if (line) {
                        line.style.transformOrigin = '';
                        line.style.transform = '';
                    }
                    if (pin) {
                        pin.style.transform = '';
                    }
                };
            });

            return () => {
                cleanups.forEach((fn) => fn());
            };
        });
    }, [sectionRef]);
}
