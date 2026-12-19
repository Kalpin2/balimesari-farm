import { useEffect } from 'react';
import { MQ_MOTION, prefersReducedMotion, watchMedia } from './motion';

/*
 * Navigasi publik — Apple Glass Condensation, smooth anchor, & Active Section Spy:
 * - Saat scrollY > 24px: tambah class `.nav--scrolled` (kondensasi tinggi + glass saturate 160%).
 * - Pada beranda (`/`): deteksi section aktif (#paket, #jadwal, #alur, #faq, #cek-status)
 *   dan set `.nav__link--active` + `aria-current="location"` secara halus.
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

        const spyLinks = [...nav.querySelectorAll('.nav__links a[href^="#"]')];
        const spyTargets = spyLinks
            .map((link) => {
                const hash = link.getAttribute('href');
                const el = hash && hash.length > 1 ? document.getElementById(hash.slice(1)) : null;
                return el ? { link, el, id: hash.slice(1) } : null;
            })
            .filter(Boolean);

        let lastActiveId = '';
        const updateSpy = () => {
            if (!spyTargets.length) return;
            const y = window.scrollY || 0;
            const vh = window.innerHeight || 900;
            const docH = document.documentElement.scrollHeight || 0;
            const anchorY = vh * 0.3;

            let activeId = '';

            if (y < 220) {
                activeId = '';
            } else if (y + vh >= docH - 60) {
                // Near bottom of landing page -> highlight last section in DOM order (#cek-status)
                const bottomMost = spyTargets.reduce((best, cur) =>
                    cur.el.offsetTop > best.el.offsetTop ? cur : best
                );
                activeId = bottomMost.id;
            } else {
                // Pick the section whose top has passed anchorY and is closest (handles non-DOM nav order)
                let bestTop = -Infinity;
                for (let i = 0; i < spyTargets.length; i += 1) {
                    const item = spyTargets[i];
                    const rect = item.el.getBoundingClientRect();
                    if (rect.top <= anchorY && rect.bottom > 100 && rect.top > bestTop) {
                        bestTop = rect.top;
                        activeId = item.id;
                    }
                }
            }

            if (activeId !== lastActiveId) {
                lastActiveId = activeId;
                spyTargets.forEach((item) => {
                    const isOn = item.id === activeId;
                    item.link.classList.toggle('nav__link--active', isOn);
                    if (isOn) {
                        item.link.setAttribute('aria-current', 'location');
                    } else {
                        item.link.removeAttribute('aria-current');
                    }
                });
            }
        };

        let rafId = 0;
        const syncAll = () => {
            rafId = 0;
            const scrolled = (window.scrollY || 0) > 24;
            nav.classList.toggle('nav--scrolled', scrolled);
            updateSpy();
        };

        const onScrollOrResize = () => {
            if (rafId) return;
            rafId = window.requestAnimationFrame(syncAll);
        };

        syncAll();
        nav.addEventListener('click', onAnchorClick);
        document.addEventListener('click', onOutsideClick);
        document.addEventListener('keydown', onKeyDown);
        window.addEventListener('scroll', onScrollOrResize, { passive: true });
        window.addEventListener('resize', onScrollOrResize, { passive: true });

        const stopMotion = watchMedia(MQ_MOTION, () => () => {});

        return () => {
            if (rafId) window.cancelAnimationFrame(rafId);
            nav.classList.remove('nav--scrolled');
            spyTargets.forEach((item) => {
                item.link.classList.remove('nav__link--active');
                item.link.removeAttribute('aria-current');
            });
            nav.removeEventListener('click', onAnchorClick);
            document.removeEventListener('click', onOutsideClick);
            document.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('scroll', onScrollOrResize);
            window.removeEventListener('resize', onScrollOrResize);
            stopMotion();
        };
    }, [navRef]);
}
