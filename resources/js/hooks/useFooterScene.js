import { useEffect } from 'react';
import { clamp01, easeInOutQuad, easeOutCubic, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * Footer — Scroll-Scrubbed Geometric Brand Mark Assembly (scene:mark):
 * - Aktif di desktop DAN mobile (selama prefers-reduced-motion: no-preference),
 *   diadaptasi dari animasi scene:mark referensi 8B Moth & Marigold ke 4 balok
 *   motif geometris Bali Mesari Farm (.ft__block--1..4).
 */
export default function useFooterScene(footerRef, enabled = true) {
    useEffect(() => {
        const footer = footerRef?.current;
        if (!footer || !enabled) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const motif = footer.querySelector('.ft__motif');
            if (!motif) return undefined;

            const b1 = motif.querySelector('.ft__block--1');
            const b2 = motif.querySelector('.ft__block--2');
            const b3 = motif.querySelector('.ft__block--3');
            const b4 = motif.querySelector('.ft__block--4');
            if (!b1 && !b2 && !b3 && !b4) return undefined;

            if (b2) b2.style.transformOrigin = '0% 50%';

            const stopObserver = observeScrollProgress(
                motif,
                (rect, vh) => (vh - rect.top) / Math.max(1, rect.height + vh * 0.12),
                (progress) => {
                    const p1 = easeOutCubic(progress);
                    const p2 = easeInOutQuad(clamp01((progress - 0.18) / 0.72));
                    const p3 = easeOutCubic(clamp01((progress - 0.08) / 0.85));
                    const p4 = easeOutCubic(clamp01((progress - 0.15) / 0.85));

                    if (b1) {
                        const x = (1 - p1) * -65;
                        b1.style.transform = `translate3d(${x.toFixed(2)}%, 0, 0)`;
                    }
                    if (b2) {
                        b2.style.transform = `scaleX(${p2.toFixed(4)})`;
                    }
                    if (b3) {
                        const y = (1 - p3) * 75;
                        b3.style.transform = `translate3d(0, ${y.toFixed(2)}%, 0)`;
                    }
                    if (b4) {
                        const y = (1 - p4) * 65;
                        b4.style.transform = `translate3d(0, ${y.toFixed(2)}%, 0)`;
                    }
                },
                { rootMargin: '260px 0px' }
            );

            return () => {
                stopObserver();
                if (b1) b1.style.transform = '';
                if (b2) {
                    b2.style.transform = '';
                    b2.style.transformOrigin = '';
                }
                if (b3) b3.style.transform = '';
                if (b4) b4.style.transform = '';
            };
        });
    }, [footerRef, enabled]);
}
