import { useEffect } from 'react';
import { clamp01, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T21 & T24 — Hero Sticky Overlap + Rising Dark Arch Transition (scene:dusk):
 * - Aktif di desktop DAN mobile (selama prefers-reduced-motion: no-preference),
 *   persis mengikuti referensi 8B Moth & Marigold.
 * - Hero (.op__hold) tetap position: sticky; top: 0 di belakang.
 * - Section intro gelap (.op__night) naik menimpa foto full-bleed dengan dynamic
 *   clip-path ellipse yang melebar mulus hingga penuh di puncak viewport.
 * - Foto hero melakukan zoom & peredupan senja (scale 1->1.14, brightness 1->0.52),
 *   statement naik halus, dan script ribbon (.op__ribbon) meluncur horizontal.
 */
export default function useHeroScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const hold = section.querySelector('.op__hold');
            const night = section.querySelector('.op__night');
            const photo = section.querySelector('.op__photo img') || section.querySelector('.op__photo');
            const scrim = section.querySelector('.op__scrim');
            const word1 = section.querySelector('.op__w--1');
            const word2 = section.querySelector('.op__w--2');
            const andWord = section.querySelector('.op__and');
            const statement = section.querySelector('.op__statement');
            const ribbon = section.querySelector('.op__ribbon');
            if (!night) return undefined;

            section.setAttribute('data-dusk', 'true');

            let holdObserver = null;
            if (hold && 'IntersectionObserver' in window) {
                holdObserver = new window.IntersectionObserver(([entry]) => {
                    section.classList.toggle('is-off', !entry.isIntersecting);
                });
                holdObserver.observe(hold);
            }

            const stopObserver = observeScrollProgress(
                night,
                (rect, vh) => (vh - rect.top) / Math.max(1, vh),
                (progress, _rect, vh) => {
                    const w = night.clientWidth || window.innerWidth || 1280;
                    const h = vh || 900;
                    if (progress >= 0.995) {
                        night.style.clipPath = 'none';
                    } else {
                        const t = Math.max(0, progress - 0.5) / 0.5;
                        const grow = 1 + 75 * t * t * t;
                        const rx = w * (w < 760 ? 0.62 : 0.55) * grow;
                        const ry = h * 0.9 * grow;
                        night.style.clipPath = `ellipse(${rx.toFixed(1)}px ${ry.toFixed(1)}px at 50% ${ry.toFixed(1)}px)`;
                    }

                    if (photo) {
                        const scale = 1 + 0.14 * progress;
                        photo.style.transform = `scale(${scale.toFixed(4)})`;
                    }

                    if (scrim) {
                        scrim.style.opacity = (0.52 * progress).toFixed(3);
                    }

                    if (word1) {
                        const x1 = -progress * (w < 760 ? 8 : 14);
                        word1.style.transform = `translate3d(${x1.toFixed(2)}%, 0, 0)`;
                    }

                    if (word2) {
                        const x2 = progress * (w < 760 ? 5 : 8);
                        word2.style.transform = `translate3d(${x2.toFixed(2)}%, 0, 0)`;
                    }

                    if (andWord) {
                        const s = 1 + progress * 0.14;
                        andWord.style.transform = `scale(${s.toFixed(4)})`;
                    }

                    if (statement) {
                        const yProgress = clamp01((progress - 0.2) / 0.8);
                        const travel = Math.min(h * 0.16, 120);
                        const y = (1 - yProgress) * travel;
                        statement.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
                    }

                    if (ribbon) {
                        const rProgress = clamp01((progress - 0.28) / 0.72);
                        const xPercent = (1 - rProgress) * 32;
                        ribbon.style.transform = `translate3d(${xPercent.toFixed(2)}%, 0, 0)`;
                    }
                },
                { rootMargin: '420px 0px' }
            );

            return () => {
                stopObserver();
                if (holdObserver) holdObserver.disconnect();
                section.classList.remove('is-off');
                night.style.clipPath = '';
                if (photo) {
                    photo.style.transform = '';
                }
                if (scrim) {
                    scrim.style.opacity = '';
                }
                if (word1) word1.style.transform = '';
                if (word2) word2.style.transform = '';
                if (andWord) andWord.style.transform = '';
                if (statement) {
                    statement.style.transform = '';
                }
                if (ribbon) {
                    ribbon.style.transform = '';
                }
                section.removeAttribute('data-dusk');
            };
        });
    }, [sectionRef]);
}
