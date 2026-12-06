import { useEffect } from 'react';
import { easeOutCubic, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * Cek Status Reservasi — Tilted Card Slide-In & Background Room Parallax (scene:card):
 * - Aktif di desktop DAN mobile (selama prefers-reduced-motion: no-preference),
 *   persis mengikuti referensi 8B Moth & Marigold.
 * - Kartu form (.ct__card) meluncur masuk dari kanan dengan kemiringan halus
 *   (x: 52vw / mobile 26vw, rotate: 4deg -> 0) sembari foto latar (.ct__room img)
 *   bergeser dan zoom mundur lembut (xPercent: -6%, scale: 1.14 -> 0%, 1).
 */
export default function useCekStatusScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const card = section.querySelector('.ct__card');
            const bgImg = section.querySelector('.ct__room img');
            if (!card && !bgImg) return undefined;

            const stopObserver = observeScrollProgress(
                section,
                (rect, vh) => (vh - rect.top) / Math.max(1, vh * 0.72),
                (progress, _rect, _vh, vw) => {
                    const isMobile = vw < 768;
                    const cardEased = easeOutCubic(progress);

                    if (card) {
                        const startX = isMobile ? 24 : 52;
                        const startRot = isMobile ? 2.5 : 4;
                        const x = (1 - cardEased) * startX;
                        const rot = (1 - cardEased) * startRot;
                        card.style.transform = `translate3d(${x.toFixed(2)}vw, 0, 0) rotate(${rot.toFixed(2)}deg)`;
                    }

                    if (bgImg) {
                        const bx = (1 - progress) * -6;
                        const scale = 1 + (1 - progress) * 0.14;
                        bgImg.style.transform = `translate3d(${bx.toFixed(2)}%, 0, 0) scale(${scale.toFixed(4)})`;
                    }
                },
                { rootMargin: '360px 0px' }
            );

            return () => {
                stopObserver();
                if (card) card.style.transform = '';
                if (bgImg) bgImg.style.transform = '';
            };
        });
    }, [sectionRef]);
}
