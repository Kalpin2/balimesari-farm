import { useEffect } from 'react';
import { MQ_MOTION, prefersReducedMotion, watchMedia } from './motion';

/*
 * Gerak navigasi publik:
 * - Scroll ke bawah > 80px -> sembunyi halus di atas (-100% via CSS compositor transition);
 *   scroll ke atas -> tampil lagi. will-change: transform hanya aktif saat transisi berlangsung.
 * - Klik tautan jangkar (#id) -> smooth scroll native (auto bila prefers-reduced-motion).
 * - Klik di luar <details class="nav__menu"> menutup menu mobile secara otomatis.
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

        const onOutsideClick = (event) => {
            const openMenu = nav.querySelector('details.nav__menu[open]');
            if (openMenu && !openMenu.contains(event.target)) {
                openMenu.removeAttribute('open');
            }
        };

        const onKeyDown = (event) => {
            if (event.key !== 'Escape') return;
            const openMenu = nav.querySelector('details.nav__menu[open]');
            if (openMenu) {
                openMenu.removeAttribute('open');
                openMenu.querySelector('summary')?.focus();
            }
        };

        nav.addEventListener('click', onAnchorClick);
        document.addEventListener('click', onOutsideClick);
        document.addEventListener('keydown', onKeyDown);

        const stopMotion = watchMedia(MQ_MOTION, () => {
            let lastY = window.scrollY || 0;
            let hidden = false;
            let rafId = 0;
            let willChangeTimer = 0;

            const setNavHidden = (nextHidden) => {
                hidden = nextHidden;
                if (nextHidden) {
                    document.documentElement.dataset.navHidden = 'true';
                } else {
                    delete document.documentElement.dataset.navHidden;
                }
            };

            const setNavTransform = (value) => {
                nav.style.willChange = 'transform';
                nav.style.transform = value;
                if (willChangeTimer) window.clearTimeout(willChangeTimer);
                willChangeTimer = window.setTimeout(() => {
                    willChangeTimer = 0;
                    nav.style.willChange = '';
                }, 300);
            };

            const onTransitionEnd = (event) => {
                if (event.target === nav && event.propertyName === 'transform') {
                    if (willChangeTimer) {
                        window.clearTimeout(willChangeTimer);
                        willChangeTimer = 0;
                    }
                    nav.style.willChange = '';
                }
            };

            const update = () => {
                rafId = 0;
                const y = window.scrollY || 0;
                const openMenu = nav.querySelector('details.nav__menu[open]');

                if (y <= 80 || openMenu) {
                    if (hidden) {
                        setNavHidden(false);
                        setNavTransform('');
                    }
                    lastY = y;
                    return;
                }

                if (y > lastY + 8 && !hidden) {
                    setNavHidden(true);
                    setNavTransform('translate3d(0, -100%, 0)');
                } else if (y < lastY - 8 && hidden) {
                    setNavHidden(false);
                    setNavTransform('translate3d(0, 0, 0)');
                }

                lastY = y;
            };

            const onScroll = () => {
                if (rafId) return;
                rafId = window.requestAnimationFrame(update);
            };

            nav.addEventListener('transitionend', onTransitionEnd);
            window.addEventListener('scroll', onScroll, { passive: true });

            return () => {
                if (rafId) window.cancelAnimationFrame(rafId);
                if (willChangeTimer) window.clearTimeout(willChangeTimer);
                nav.removeEventListener('transitionend', onTransitionEnd);
                window.removeEventListener('scroll', onScroll);
                nav.style.transform = '';
                nav.style.willChange = '';
                delete document.documentElement.dataset.navHidden;
            };
        });

        return () => {
            nav.removeEventListener('click', onAnchorClick);
            document.removeEventListener('click', onOutsideClick);
            document.removeEventListener('keydown', onKeyDown);
            stopMotion();
        };
    }, [navRef]);
}
