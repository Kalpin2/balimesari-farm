import { useEffect } from 'react';
import { MQ_MOTION, setupScriptSlideIn, watchMedia } from './motion';

/*
 * Setup animasi landing page:
 * - Hanya dipasang di Home.jsx (halaman admin & pengunjung H01-H15 tidak memuat efek scroll landing).
 * - Smooth anchor scrolling memakai native CSS `scroll-behavior: smooth` (menghormati prefers-reduced-motion).
 * - Script Slide-In untuk heading --font-script ([data-8b-motion="ribbon"]) via IntersectionObserver.
 */
export default function useLandingMotion(rootRef) {
    useEffect(() => {
        const root = rootRef?.current;
        if (!root) return undefined;

        return watchMedia(MQ_MOTION, () => setupScriptSlideIn(root));
    }, [rootRef]);
}
