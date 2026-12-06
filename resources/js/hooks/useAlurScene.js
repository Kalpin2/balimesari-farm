import { useEffect } from 'react';
import { clamp01, MQ_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T22 — Alur Reservasi: Pinned Horizontal Timeline Track (scene:hours):
 * - Aktif di desktop DAN mobile (selama prefers-reduced-motion: no-preference),
 *   persis mengikuti referensi 8B Moth & Marigold.
 * - Native CSS `position: sticky` pada .dusk__stage + tinggi runway pada .dusk__run,
 *   lalu menggeser .dusk__track horizontal via GPU translate3d sesuai progres scroll.
 * - Dilengkapi internal parallax di panel 2–5: nomor tahap (.dusk__hour) meluncur
 *   masuk dari kanan (28% -> 0%) dan foto (.dusk__ph img) pan + zoom (1.28 -> 1.0),
 *   serta script penutup (.alr__script) meluncur horizontal di panel terakhir.
 */
export default function useAlurScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_MOTION, () => {
            const run = section.querySelector('.dusk__run');
            const stage = section.querySelector('.dusk__stage');
            const track = section.querySelector('.dusk__track');
            const panels = [...section.querySelectorAll('.dusk__panel')];
            const ribbon = section.querySelector('.alr__script[data-8b-motion="ribbon"]');
            if (!run || !stage || !track || panels.length < 2) return undefined;

            const panelLayers = panels.map((panel) => ({
                hour: panel.querySelector('.dusk__hour'),
                img: panel.querySelector('.dusk__ph img'),
            }));

            section.setAttribute('data-alur-pin', 'true');

            const syncHeight = () => {
                const stageH = stage.offsetHeight || window.innerHeight || 800;
                const stepSpan = Math.max(360, Math.round(stageH * 0.82));
                const scrollSpan = stepSpan * (panels.length - 1);
                run.style.minHeight = `${stageH + scrollSpan}px`;
            };

            syncHeight();

            let resizeObserver = null;
            if ('ResizeObserver' in window) {
                resizeObserver = new window.ResizeObserver(syncHeight);
                resizeObserver.observe(stage);
            }

            const lastIdx = panels.length - 1;
            const maxTranslatePercent = lastIdx * 100;

            const stopObserver = observeScrollProgress(
                run,
                (rect) => {
                    const maxScroll = Math.max(1, run.offsetHeight - stage.offsetHeight);
                    return -rect.top / maxScroll;
                },
                (progress) => {
                    const xPercent = -maxTranslatePercent * progress;
                    track.style.transform = `translate3d(${xPercent.toFixed(3)}%, 0, 0)`;

                    const panelPos = progress * lastIdx;
                    for (let idx = 1; idx < panels.length; idx += 1) {
                        const local = clamp01(panelPos - (idx - 1));
                        const { hour, img } = panelLayers[idx];
                        if (hour) {
                            const hx = (1 - local) * 28;
                            hour.style.transform = `translate3d(${hx.toFixed(2)}%, 0, 0)`;
                        }
                        if (img) {
                            const ix = (1 - local) * -12;
                            const scale = 1 + (1 - local) * 0.28;
                            img.style.transform = `translate3d(${ix.toFixed(2)}%, 0, 0) scale(${scale.toFixed(4)})`;
                        }
                    }

                    if (ribbon) {
                        const rLocal = clamp01((panelPos - (lastIdx - 0.85)) / 0.85);
                        const rx = (1 - rLocal) * 28;
                        ribbon.style.transform = `translate3d(${rx.toFixed(2)}%, 0, 0)`;
                    }
                },
                { rootMargin: '280px 0px' }
            );

            return () => {
                stopObserver();
                if (resizeObserver) resizeObserver.disconnect();
                run.style.minHeight = '';
                track.style.transform = '';
                panelLayers.forEach(({ hour, img }) => {
                    if (hour) hour.style.transform = '';
                    if (img) img.style.transform = '';
                });
                if (ribbon) ribbon.style.transform = '';
                section.removeAttribute('data-alur-pin');
            };
        });
    }, [sectionRef]);
}
