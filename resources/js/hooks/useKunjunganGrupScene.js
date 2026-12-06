import { useEffect } from 'react';
import { clamp01, easeInOutQuad, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T20 & T24 — Kunjungan Grup: Scroll-Scrubbed Kolase Tumpuk -> Bento Grid (scene:gather):
 * - Aktif di desktop (4x2) DAN mobile (2x4) selama prefers-reduced-motion: no-preference,
 *   persis mengikuti referensi 8B Moth & Marigold.
 * - Saat .ev__board memasuki viewport (top 82% -> center 52%), ke-6 foto (.ev__ph) menyebar
 *   mulus dari tumpukan miring organik di tengah (rotasi [-11, 7, -5, 9, -8, 4], scale 0.72)
 *   menjadi grid bento sejajar — dan berkumpul kembali saat di-scroll ke atas (reversibel).
 */
const TURNS = [-11, 7, -5, 9, -8, 4];
const Z_STACK = [2, 6, 5, 1, 4, 3];

export default function useKunjunganGrupScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const board = section.querySelector('.ev__board');
            const photos = board ? [...board.querySelectorAll('.ev__ph')] : [];
            if (!board || !photos.length) return undefined;

            section.setAttribute('data-grup-ready', 'true');

            const middle = (photos.length - 1) / 2;
            const maxDelay = middle * 0.06;
            let lastProgress = 0;

            const items = photos.map((photo, i) => ({
                photo,
                img: photo.querySelector('img'),
                turn: TURNS[i % TURNS.length],
                zStack: Z_STACK[i % Z_STACK.length],
                delay: Math.abs(i - middle) * 0.06,
                xPercent: 0,
                yPercent: 0,
            }));

            const apply = (progress) => {
                lastProgress = progress;
                const span = Math.max(0.1, 1 - maxDelay);

                items.forEach((item) => {
                    const local = clamp01((progress - item.delay) / span);
                    const eased = easeInOutQuad(local);
                    const tx = (1 - eased) * item.xPercent;
                    const ty = (1 - eased) * item.yPercent;
                    const rot = (1 - eased) * item.turn;
                    const sc = 0.72 + 0.28 * eased;

                    item.photo.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
                    item.photo.style.zIndex = eased < 0.98 ? String(item.zStack) : '';

                    if (item.img) {
                        const imgScale = 1 + (1 - eased) * 0.08;
                        item.img.style.transform = `scale(${imgScale.toFixed(4)})`;
                    }
                });

                board.style.borderColor = progress >= 0.88 ? '' : 'transparent';
            };

            const measure = () => {
                items.forEach((item) => {
                    item.photo.style.transform = '';
                });
                const b = board.getBoundingClientRect();
                const centerX = b.left + b.width / 2;
                const targetY = b.top + b.height * 0.22;

                items.forEach((item) => {
                    const p = item.photo.getBoundingClientRect();
                    const pw = Math.max(1, p.width);
                    const ph = Math.max(1, p.height);
                    item.xPercent = (((centerX - (p.left + pw / 2)) * 0.86) / pw) * 100;
                    item.yPercent = (((targetY - (p.top + ph / 2)) * 0.86) / ph) * 100;
                });

                apply(lastProgress);
            };

            measure();

            let resizeObserver = null;
            if ('ResizeObserver' in window) {
                resizeObserver = new window.ResizeObserver(measure);
                resizeObserver.observe(board);
            }
            window.addEventListener('resize', measure, { passive: true });

            const stopObserver = observeScrollProgress(
                board,
                (rect, vh) => {
                    const startY = vh * 0.82;
                    const endTop = vh * 0.52 - rect.height * 0.5;
                    return (startY - rect.top) / Math.max(1, startY - endTop);
                },
                (progress) => {
                    apply(progress);
                },
                { rootMargin: '360px 0px' }
            );

            return () => {
                stopObserver();
                if (resizeObserver) resizeObserver.disconnect();
                window.removeEventListener('resize', measure);
                board.style.borderColor = '';
                items.forEach((item) => {
                    item.photo.style.transform = '';
                    item.photo.style.zIndex = '';
                    if (item.img) item.img.style.transform = '';
                });
                section.removeAttribute('data-grup-ready');
            };
        });
    }, [sectionRef]);
}
