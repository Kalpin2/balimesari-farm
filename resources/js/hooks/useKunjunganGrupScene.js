import { useEffect } from 'react';
import { MQ_DESKTOP_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T20 & T24 — Kunjungan Grup: Kolase Tumpuk Organik -> Grid Multi-Kolom:
 * - Interaksi utama kolase miring -> melebar staggered jadi grid 4 kolom x 2 baris
 *   ditangani oleh hover/focus/click CSS + state di KunjunganGrup.jsx.
 * - Entry lift halus pada papan kolase (.ev__board) saat memasuki viewport tanpa
 *   menimpa transform tiap tile (.ev__ph), sehingga timing scroll & hover selaras.
 */
export default function useKunjunganGrupScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_DESKTOP_MOTION, () => {
            const board = section.querySelector('.ev__board');
            if (!board) return undefined;

            section.setAttribute('data-grup-ready', 'true');

            const stopObserver = observeScrollProgress(
                board,
                (rect, vh) => (vh * 0.88 - rect.top) / Math.max(1, vh * 0.36),
                (progress) => {
                    const y = (1 - progress) * 28;
                    const opacity = 0.9 + 0.1 * progress;
                    board.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
                    board.style.opacity = opacity.toFixed(4);
                }
            );

            return () => {
                stopObserver();
                board.style.transform = '';
                board.style.opacity = '';
                section.removeAttribute('data-grup-ready');
            };
        });
    }, [sectionRef]);
}
