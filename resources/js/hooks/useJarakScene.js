import { useEffect } from 'react';
import { MQ_DESKTOP_MOTION, MQ_MOBILE_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T18 — Scroll-Scrubbed Metric/Distance Bar Chart (Per Row):
 * - Desktop >= 1024px: tiap baris (.gr__row) memanjang progresif saat masuk viewport:
 *   garis 1px (.gr__line) scaleX(0->1) dan badge (.gr__pin) bergeser (-cachedOffset -> 0).
 *   Posisi pin.offsetLeft di-cache saat setup & ResizeObserver (nol layout read dalam rAF scroll).
 * - Mobile <= 1023px: one-shot scaleX(0->1) + pin slide saat baris masuk viewport.
 */
export default function useJarakScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        const stopDesktop = watchMedia(MQ_DESKTOP_MOTION, () => {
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
                if (item.line) {
                    item.line.style.transform = `scaleX(${progress.toFixed(4)})`;
                }
                if (item.pin) {
                    const x = (1 - progress) * -item.cachedOffset;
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
                    }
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

        const stopMobile = watchMedia(MQ_MOBILE_MOTION, () => {
            const rows = [...section.querySelectorAll('.gr__row')];
            if (!rows.length || !('IntersectionObserver' in window)) return undefined;

            const vh = window.innerHeight || document.documentElement.clientHeight || 844;
            const pending = new Map();
            const rafIds = [];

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
                    };
                })
                .filter(Boolean);

            if (!items.length) return undefined;

            const revealRow = (item, delayMs = 0) => {
                if (!pending.has(item.row)) return;
                pending.delete(item.row);
                const trans = `transform 600ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`;
                if (item.line) item.line.style.transition = trans;
                if (item.pin) item.pin.style.transition = trans;

                const id = window.requestAnimationFrame(() => {
                    if (item.line) item.line.style.transform = 'scaleX(1)';
                    if (item.pin) item.pin.style.transform = 'translate3d(0, 0, 0)';
                });
                rafIds.push(id);
            };

            items.forEach((item) => {
                const rect = item.row.getBoundingClientRect();
                if (rect.top < vh * 0.94) return;
                pending.set(item.row, item);
                if (item.line) {
                    item.line.style.transformOrigin = '0% 50%';
                    item.line.style.transform = 'scaleX(0)';
                }
                if (item.pin) {
                    item.pin.style.transform = `translate3d(${-item.cachedOffset}px, 0, 0)`;
                }
            });

            if (!pending.size) return undefined;

            const refreshOffsets = () => {
                pending.forEach((item) => {
                    if (item.pin) {
                        item.cachedOffset = item.pin.offsetLeft;
                        item.pin.style.transform = `translate3d(${-item.cachedOffset}px, 0, 0)`;
                    }
                });
            };

            let resizeObserver = null;
            if ('ResizeObserver' in window) {
                resizeObserver = new window.ResizeObserver(refreshOffsets);
                resizeObserver.observe(section);
            }

            const io = new window.IntersectionObserver(
                (entries) => {
                    let batchIndex = 0;
                    entries.forEach((entry) => {
                        if (!entry.isIntersecting) return;
                        const item = pending.get(entry.target);
                        if (!item) return;
                        revealRow(item, Math.min(batchIndex, 4) * 55);
                        batchIndex += 1;
                        io.unobserve(entry.target);
                    });
                },
                { threshold: 0.08, rootMargin: '0px 0px -6% 0px' }
            );

            pending.forEach((_item, row) => io.observe(row));

            const syncPassed = () => {
                const curVh = window.innerHeight || document.documentElement.clientHeight || 844;
                pending.forEach((item, row) => {
                    if (row.getBoundingClientRect().top < curVh * 0.96) {
                        revealRow(item, 0);
                        io.unobserve(row);
                    }
                });
            };

            window.addEventListener('hashchange', syncPassed);

            return () => {
                rafIds.forEach((id) => window.cancelAnimationFrame(id));
                io.disconnect();
                if (resizeObserver) resizeObserver.disconnect();
                window.removeEventListener('hashchange', syncPassed);
                items.forEach((item) => {
                    if (item.line) {
                        item.line.style.transformOrigin = '';
                        item.line.style.transform = '';
                        item.line.style.transition = '';
                    }
                    if (item.pin) {
                        item.pin.style.transform = '';
                        item.pin.style.transition = '';
                    }
                });
            };
        });

        return () => {
            stopDesktop();
            stopMobile();
        };
    }, [sectionRef]);
}
