import { useEffect } from 'react';
import { getMotionGlobals, MQ_MOTION } from './motion';

/*
 * T14 — Smart Auto-Hide Navbar + smooth anchor scroll:
 * - Scroll down (>80px) -> hide translateY(-100%) (0.25s power2.out).
 * - Scroll up (atau <=80px) -> show translateY(0).
 * - Klik anchor link (#id) -> smooth scroll via Lenis dengan offset navbar.
 * - Tidak menyembunyikan navbar saat menu mobile (<details class="nav__menu">) terbuka.
 */
export default function useNavMotion(navRef) {
    useEffect(() => {
        const nav = navRef?.current;
        const { gsap } = getMotionGlobals();
        if (!nav || !gsap) return undefined;

        const ctx = gsap.context(() => {
            const mm = gsap.matchMedia();

            mm.add(MQ_MOTION, () => {
                let lastY = window.scrollY;
                let hidden = false;

                const onScroll = () => {
                    const y = window.scrollY;
                    const dy = y - lastY;
                    if (Math.abs(dy) < 3) return;

                    const menuOpen = Boolean(nav.querySelector('.nav__menu[open]'));
                    const shouldHide = dy > 0 && y > 80 && !menuOpen;

                    if (shouldHide !== hidden) {
                        hidden = shouldHide;
                        gsap.to(nav, {
                            yPercent: hidden ? -100 : 0,
                            duration: 0.25,
                            ease: 'power2.out',
                            overwrite: 'auto',
                        });
                    }

                    lastY = y;
                };

                const onAnchorClick = (event) => {
                    const link = event.target.closest('a[href^="#"]');
                    if (!link) return;

                    const href = link.getAttribute('href');
                    if (!href || href === '#') return;

                    const target = document.querySelector(href);
                    if (!target) return;

                    event.preventDefault();

                    const details = nav.querySelector('.nav__menu[open]');
                    if (details) {
                        details.removeAttribute('open');
                    }

                    const offset = -(nav.offsetHeight || 66);
                    if (window.__bmfLenis && typeof window.__bmfLenis.scrollTo === 'function') {
                        window.__bmfLenis.scrollTo(target, { offset });
                    } else {
                        target.scrollIntoView({ behavior: 'smooth' });
                    }
                };

                window.addEventListener('scroll', onScroll, { passive: true });
                nav.addEventListener('click', onAnchorClick);

                return () => {
                    window.removeEventListener('scroll', onScroll);
                    nav.removeEventListener('click', onAnchorClick);
                    gsap.set(nav, { clearProps: 'transform' });
                };
            });
        }, nav);

        return () => ctx.revert();
    }, [navRef]);
}
