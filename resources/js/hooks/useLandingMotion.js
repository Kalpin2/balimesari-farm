import { useEffect } from 'react';
import { MQ_MOTION, setupRevealMotions, setupScriptSlideIn, watchMedia } from './motion';

/*
 * Setup animasi landing page:
 * - Hanya dipasang di Home.jsx (halaman admin & pengunjung H01-H15 tidak memuat efek scroll landing).
 * - Memakai native compositor-thread scrolling (TANPA wheel hijacking non-passive) agar tetap
 *   ringan di touchpad laptop, mouse wheel, maupun mobile, sementara seluruh scene scroll-scrubbed
 *   sinkron via 1 shared Read-Then-Write rAF scheduler.
 * - Script Slide-In horizontal scroll-scrubbed untuk heading --font-script ([data-8b-motion="ribbon"]).
 * - Lift judul ([data-8b-motion="lift"]) & Rule garis ([data-8b-motion="rule"]).
 */
export default function useLandingMotion(rootRef) {
    useEffect(() => {
        const root = rootRef?.current;
        if (!root) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const stopRibbons = setupScriptSlideIn(root);
            const stopReveals = setupRevealMotions(root);
            return () => {
                stopRibbons();
                stopReveals();
            };
        });
    }, [rootRef]);
}
