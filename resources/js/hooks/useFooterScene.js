import { useEffect } from 'react';
import { APPLE_EASE, MQ_MOTION, observeEnterOnce, runWaapi, watchMedia } from './motion';

/*
 * Footer — Subtle Vertical Settle saat memasuki viewport (y: 20 -> 0).
 */
export default function useFooterScene(footerRef, enabled = true) {
    useEffect(() => {
        const footer = footerRef?.current;
        if (!footer || !enabled) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const inner = footer.querySelector('.ft__inner');
            if (!inner) return undefined;

            return observeEnterOnce(
                footer,
                () => [
                    runWaapi(
                        inner,
                        [
                            { transform: 'translate3d(0, 20px, 0)', opacity: 0.82 },
                            { transform: 'translate3d(0, 0, 0)', opacity: 1 },
                        ],
                        { duration: 760, easing: APPLE_EASE }
                    ),
                ],
                { threshold: 0.12 }
            );
        });
    }, [footerRef, enabled]);
}
