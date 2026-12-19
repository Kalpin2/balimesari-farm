import { useEffect } from 'react';
import {
    APPLE_EASE,
    MQ_MOTION,
    observeEnterOnce,
    observeScrollProgress,
    runWaapi,
    watchMedia,
} from './motion';

/*
 * Hero Depth & Editorial Entrance + Tentang Kunjungan Facts Stagger:
 * - scrollY = 0: headline, foto, dan CTA langsung opacity: 1 (Invariant #2).
 * - Mount pertama: optical settle halus pada gambar Hero (scale 1.045 -> 1.0, 1.1s, power3.out).
 * - Saat scroll melewati Hero: scrubbed parallax pada foto (yPercent 0 -> 10%, scale 1.0 -> 1.07)
 *   dan micro-drift halus pada blok teks Hero (y 0 -> -28px).
 * - Saat Tentang Kunjungan masuk viewport: baris fakta muncul berurutan halus (y: 18 -> 0, stagger 80ms).
 */
export default function useHeroScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const hold = section.querySelector('.hero__hold');
            const photo = section.querySelector('.op__photo img');
            const copyTop = section.querySelector('.hero__top');
            const night = section.querySelector('.hero__night');
            const facts = [...section.querySelectorAll('.hero__fact')];
            if (!hold || !photo) return undefined;

            // Optical settle on initial mount without hiding text or photo
            const settleAnim = (window.scrollY || 0) < 40
                ? runWaapi(
                    photo,
                    [
                        { transform: 'translate3d(0, 0, 0) scale(1.045)' },
                        { transform: 'translate3d(0, 0, 0) scale(1)' },
                    ],
                    { duration: 1100, easing: APPLE_EASE }
                )
                : null;

            const stopParallax = observeScrollProgress(
                hold,
                (rect) => -rect.top / Math.max(1, rect.height),
                (progress) => {
                    const yPct = progress * 10;
                    const scale = 1 + progress * 0.07;
                    photo.style.transform = `translate3d(0, ${yPct.toFixed(2)}%, 0) scale(${scale.toFixed(4)})`;

                    if (copyTop) {
                        const ty = -progress * 28;
                        copyTop.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0)`;
                    }
                },
                { rootMargin: '220px 0px' }
            );

            const stopFacts = night && facts.length
                ? observeEnterOnce(
                    night,
                    () =>
                        facts.map((fact, idx) =>
                            runWaapi(
                                fact,
                                [
                                    { transform: 'translate3d(0, 18px, 0)', opacity: 0.78 },
                                    { transform: 'translate3d(0, 0, 0)', opacity: 1 },
                                ],
                                { duration: 700, delay: idx * 80, easing: APPLE_EASE }
                            )
                        ),
                    { threshold: 0.25 }
                )
                : () => {};

            return () => {
                try { settleAnim?.cancel(); } catch { /* noop */ }
                stopParallax();
                stopFacts();
                photo.style.transform = '';
                if (copyTop) copyTop.style.transform = '';
            };
        });
    }, [sectionRef]);
}
