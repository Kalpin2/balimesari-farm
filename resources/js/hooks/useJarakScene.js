import { useEffect } from 'react';
import { easeInOutQuad, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T18 — Scroll-Scrubbed Metric/Distance Bar Chart (scene:miles):
 * - Aktif di desktop DAN mobile (selama prefers-reduced-motion: no-preference),
 *   persis mengikuti referensi 8B Moth & Marigold.
 * - Tiap baris (.gr__row) memanjang progresif & reversibel saat masuk viewport:
 *   garis 1px (.gr__line) scaleX(0->1) dan badge (.gr__pin) bergeser (-cachedOffset -> 0).
 * - Posisi pin.offsetLeft di-cache saat setup & ResizeObserver (nol layout read dalam rAF scroll).
 */
export default function useJarakScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const rows = [...section.querySelectorAll('.gr__row')];
            if (!rows.length) return undefined;

            const items = rows
                .map((row) => {
                    const line = row.querySelector('.gr__line');
                    const pin = row.querySelector('.gr__pin');
                    if (!line && !pin) return null;
                    return {
                        row,
                        line,
                        pin,
                        cachedOffset: pin ? pin.offsetLeft : 0,
                        lastProgress: 0,
                    };
                })
                .filter(Boolean);

            if (!items.length) return undefined;

            const applyItem = (item, progress) => {
                item.lastProgress = progress;
                const eased = easeInOutQuad(progress);
                if (item.line) {
                    item.line.style.transform = `scaleX(${eased.toFixed(4)})`;
                }
                if (item.pin) {
                    const x = (1 - eased) * -item.cachedOffset;
                    item.pin.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
                }
            };

            const refreshOffsets = () => {
                items.forEach((item) => {
                    if (item.pin) {
                        item.cachedOffset = item.pin.offsetLeft;
                    }
                    applyItem(item, item.lastProgress);
                });
            };

            let resizeObserver = null;
            if ('ResizeObserver' in window) {
                resizeObserver = new window.ResizeObserver(refreshOffsets);
                resizeObserver.observe(section);
            }
            window.addEventListener('resize', refreshOffsets, { passive: true });

            const cleanups = items.map((item) => {
                if (item.line) item.line.style.transformOrigin = '0% 50%';

                const stopObserver = observeScrollProgress(
                    item.row,
                    (rect, vh) => (vh * 0.9 - rect.top) / Math.max(1, vh * 0.38),
                    (progress) => {
                        applyItem(item, progress);
                    },
                    { rootMargin: '280px 0px' }
                );

                return () => {
                    stopObserver();
                    if (item.line) {
                        item.line.style.transformOrigin = '';
                        item.line.style.transform = '';
                    }
                    if (item.pin) {
                        item.pin.style.transform = '';
                    }
                };
            });

            return () => {
                if (resizeObserver) resizeObserver.disconnect();
                window.removeEventListener('resize', refreshOffsets);
                cleanups.forEach((fn) => fn());
            };
        });
    }, [sectionRef]);
}
