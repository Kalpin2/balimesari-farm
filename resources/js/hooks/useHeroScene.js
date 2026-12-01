import { useEffect } from 'react';
import { clamp01, MQ_DESKTOP_MOTION, MQ_MOBILE_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T21 & T24 — Hero Sticky Overlap + Rising Dark Arch Transition:
 * - Hero (.op__hold) tetap position: sticky; top: 0 di belakang.
 * - Desktop >=1024px: section intro gelap (.op__night) naik menimpa foto full-bleed dengan
 *   dynamic clip-path ellipse + zoom/fade foto + lift statement.
 * - Mobile <1024px: transisi ringan compositor-only pada foto (scale 1->1.05, opacity 1->0.65)
 *   dan statement lift halus saat .hero__night naik menimpa .hero__hold.
 */
export default function useHeroScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        const stopDesktop = watchMedia(MQ_DESKTOP_MOTION, () => {
            const night = section.querySelector('.op__night');
            const photo = section.querySelector('.op__photo img') || section.querySelector('.op__photo');
            const statement = section.querySelector('.op__statement');
            if (!night) return undefined;

            section.setAttribute('data-dusk', 'true');

            const stopObserver = observeScrollProgress(
                night,
                (rect, vh) => (vh - rect.top) / Math.max(1, vh),
                (progress, _rect, vh) => {
                    const w = night.clientWidth || window.innerWidth;
                    const h = vh || 900;
                    if (progress >= 0.995) {
                        night.style.clipPath = 'none';
                    } else {
                        const t = Math.max(0, progress - 0.45) / 0.55;
                        const grow = 1 + 65 * t * t * t;
                        const rx = w * 0.56 * grow;
                        const ry = h * 0.92 * grow;
                        night.style.clipPath = `ellipse(${rx.toFixed(1)}px ${ry.toFixed(1)}px at 50% ${ry.toFixed(1)}px)`;
                    }

                    if (photo) {
                        const scale = 1 + 0.08 * progress;
                        const opacity = 1 - 0.48 * progress;
                        photo.style.transform = `scale(${scale.toFixed(4)})`;
                        photo.style.opacity = opacity.toFixed(4);
                    }

                    if (statement) {
                        const yProgress = clamp01((progress - 0.15) / 0.85);
                        const y = (1 - yProgress) * 36;
                        statement.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
                    }
                },
                '400px 0px'
            );

            return () => {
                stopObserver();
                night.style.clipPath = '';
                if (photo) {
                    photo.style.transform = '';
                    photo.style.opacity = '';
                }
                if (statement) {
                    statement.style.transform = '';
                }
                section.removeAttribute('data-dusk');
            };
        });

        const stopMobile = watchMedia(MQ_MOBILE_MOTION, () => {
            const night = section.querySelector('.op__night');
            const photo = section.querySelector('.op__photo img') || section.querySelector('.op__photo');
            const statement = section.querySelector('.op__statement');
            if (!night) return undefined;

            const stopObserver = observeScrollProgress(
                night,
                (rect, vh) => (vh - rect.top) / Math.max(1, vh),
                (progress) => {
                    if (photo) {
                        const scale = 1 + 0.05 * progress;
                        const opacity = 1 - 0.35 * progress;
                        photo.style.transform = `scale(${scale.toFixed(4)})`;
                        photo.style.opacity = opacity.toFixed(4);
                    }

                    if (statement) {
                        const yProgress = clamp01((progress - 0.1) / 0.9);
                        const y = (1 - yProgress) * 18;
                        statement.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
                    }
                },
                '320px 0px'
            );

            return () => {
                stopObserver();
                if (photo) {
                    photo.style.transform = '';
                    photo.style.opacity = '';
                }
                if (statement) {
                    statement.style.transform = '';
                }
            };
        });

        return () => {
            stopDesktop();
            stopMobile();
        };
    }, [sectionRef]);
}
