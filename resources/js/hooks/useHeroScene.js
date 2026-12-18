import { useEffect } from 'react';
import { clamp01, easeInOutQuad, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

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
                    // Gentle, wide sagitta (edge drop in px) so narrow screens never stretch into a pointy dome.
                    const baseSagitta = Math.min(84, Math.max(30, w * 0.075));
                    const flatten = easeInOutQuad(clamp01((progress - 0.12) / 0.78));
                    const sagitta = baseSagitta * (1 - flatten);

                    if (sagitta <= 0.5 || progress >= 0.96) {
                        night.style.clipPath = 'none';
                    } else {
                        const hw = w * 0.5;
                        // Keep ry much taller than the section so side edges & bottom corners stay straight and unclipped.
                        const ry = Math.max((night.offsetHeight || h) * 1.8, 1600);
                        const ratio = 1 - sagitta / ry;
                        const denom = Math.sqrt(Math.max(1e-6, 1 - ratio * ratio));
                        const rx = hw / denom;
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
                        const yProgress = clamp01((progress - 0.18) / 0.75);
                        const travel = Math.min(h * (w < 760 ? 0.07 : 0.11), 72);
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
