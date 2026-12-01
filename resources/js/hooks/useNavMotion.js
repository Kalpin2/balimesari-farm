import { useEffect } from 'react';
import { MQ_MOTION, prefersReducedMotion, watchMedia } from './motion';

/*
 * Gerak navigasi publik:
 * - Scroll ke bawah > 80px -> sembunyi halus di atas (-100% via CSS compositor transition);
 *   scroll ke atas -> tampil lagi.
 * - Klik tautan jangkar (#id) -> smooth scroll native (auto bila prefers-reduced-motion).
 * - Aman di React StrictMode & Inertia navigation.
 */
export default function useNavMotion(navRef) {
    useEffect(() => {
        const nav = navRef?.current;
        if (!nav || typeof window === 'undefined') return undefined;

        const onAnchorClick = (event) => {
            const link = event.target?.closest?.('a[href^="#"]');
            if (!link) return;
            const hash = link.getAttribute('href');
            if (!hash || hash === '#') return;
            const target = document.getElementById(hash.slice(1));
            if (!target) return;

            event.preventDefault();
            target.scrollIntoView({
                behavior: prefersReducedMotion() ? 'auto' : 'smooth',
                block: 'start',
            });
            if (window.history?.replaceState) {
                window.history.replaceState(null, '', hash);
            }
            const openMenu = nav.querySelector('details.nav__menu[open]');
            if (openMenu) openMenu.removeAttribute('open');
        };

        nav.addEventListener('click', onAnchorClick);

        const stopMotion = watchMedia(MQ_MOTION, () => {
            let lastY = window.scrollY || 0;
            let hidden = false;
            let rafId = 0;

            const update = () => {
                rafId = 0;
                const y = window.scrollY || 0;
                const openMenu = nav.querySelector('details.nav__menu[open]');

                if (y <= 80 || openMenu) {
                    if (hidden) {
                        hidden = false;
                        nav.style.transform = '';
                    }
                    lastY = y;
                    return;
                }

                if (y > lastY + 8 && !hidden) {
                    hidden = true;
                    nav.style.transform = 'translate3d(0, -100%, 0)';
                } else if (y < lastY - 8 && hidden) {
                    hidden = false;
                    nav.style.transform = 'translate3d(0, 0, 0)';
                }

                lastY = y;
            };

            const onScroll = () => {
                if (rafId) return;
                rafId = window.requestAnimationFrame(update);
            };

            window.addEventListener('scroll', onScroll, { passive: true });

            return () => {
                if (rafId) window.cancelAnimationFrame(rafId);
                window.removeEventListener('scroll', onScroll);
                nav.style.transform = '';
            };
        });

        return () => {
            nav.removeEventListener('click', onAnchorClick);
            stopMotion();
        };
    }, [navRef]);
}
