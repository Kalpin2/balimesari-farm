import { useEffect, useRef } from 'react';
import { APPLE_EASE, MQ_MOTION, observeScrollProgress, runWaapi, watchMedia } from './motion';

/*
 * Paket Wisata Split Sticky Scene:
 * - Foto sticky di kiri bertransisi crossfade + gentle optical zoom (scale 1.04 -> 1.0)
 *   saat user hover/fokus/klik atau menggulir melintasi 4 paket.
 * - Tidak pernah menggeser slide keluar viewport secara horizontal sehingga komposisi selalu bersih.
 */
export default function usePaketScene(sectionRef, activeIdx, onActiveChange) {
    const onChangeRef = useRef(onActiveChange);
    const lastIdxRef = useRef(activeIdx);
    const manualLockUntilRef = useRef(0);
    onChangeRef.current = onActiveChange;

    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const slides = [...section.querySelectorAll('.paket__slide')];
            const activeSlide = slides[activeIdx];
            const img = activeSlide?.querySelector('img');
            if (!img) return undefined;

            const anim = runWaapi(
                img,
                [
                    { transform: 'scale(1.04)' },
                    { transform: 'scale(1)' },
                ],
                { duration: 680, easing: APPLE_EASE }
            );

            return () => {
                try { anim?.cancel(); } catch { /* noop */ }
            };
        });
    }, [sectionRef, activeIdx]);

    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const rowsWrap = section.querySelector('.bench__rows');
            const rows = [...section.querySelectorAll('.bench__row')];
            if (!rowsWrap || rows.length < 2) return undefined;

            const count = rows.length;
            lastIdxRef.current = activeIdx;

            const stopObserver = observeScrollProgress(
                rowsWrap,
                (rect, vh) => {
                    const anchorY = vh * 0.48;
                    return (anchorY - rect.top) / Math.max(1, rect.height);
                },
                (progress) => {
                    if (Date.now() < manualLockUntilRef.current) return;
                    const idx = Math.min(count - 1, Math.max(0, Math.floor(progress * count)));
                    if (idx !== lastIdxRef.current) {
                        lastIdxRef.current = idx;
                        onChangeRef.current?.(idx);
                    }
                },
                { rootMargin: '240px 0px' }
            );

            return () => {
                stopObserver();
            };
        });
    }, [sectionRef]);

    return {
        previewIndex: (idx) => {
            manualLockUntilRef.current = Date.now() + 1200;
            lastIdxRef.current = idx;
        },
    };
}
