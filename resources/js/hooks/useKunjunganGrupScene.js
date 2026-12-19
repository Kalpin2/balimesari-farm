import { useEffect } from 'react';
import { lerp, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * Kunjungan Grup — Inner-Frame Bento Parallax (0px Collision Guaranteed):
 * - Wrapper kartu (.grp__ph) tidak pernah bergeser posisi agar tombol CTA tetap
 *   memiliki 0px irisan dengan seluruh foto di semua viewport.
 * - Setiap <img> di dalam 6 bingkai bento bergeser halus (yPercent: -6 -> +6 berselang-seling)
 *   dengan scale buffer 1.12 agar tidak pernah terlihat celah tepi.
 */
export default function useKunjunganGrupScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const board = section.querySelector('.ev__board');
            const imgs = board ? [...board.querySelectorAll('.ev__ph img')] : [];
            if (!board || !imgs.length) return undefined;

            const stopObserver = observeScrollProgress(
                board,
                (rect, vh) => (vh - rect.top) / Math.max(1, vh + rect.height),
                (progress) => {
                    imgs.forEach((img, idx) => {
                        const dir = idx % 2 === 0 ? 1 : -1;
                        const yPct = lerp(-6 * dir, 6 * dir, progress);
                        img.style.transform = `translate3d(0, ${yPct.toFixed(2)}%, 0) scale(1.12)`;
                    });
                },
                { rootMargin: '260px 0px' }
            );

            return () => {
                stopObserver();
                imgs.forEach((img) => {
                    img.style.transform = '';
                });
            };
        });
    }, [sectionRef]);
}
