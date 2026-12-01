import { useEffect } from 'react';
import { MQ_DESKTOP_MOTION, MQ_MOBILE_MOTION, observeMobileReveal, observeScrollProgress, watchMedia } from './motion';

/*
 * T22 — Alur Reservasi: Pinned Horizontal Timeline Track (5 Panel Full-Width):
 * - Desktop >= 1024px: native CSS `position: sticky` pada .dusk__stage + tinggi runway pada .dusk__run,
 *   lalu menggeser .dusk__track horizontal via GPU translate3d sesuai progres scroll.
 * - Mobile <= 1023px: 5 panel tampil vertikal bertumpuk rapi tanpa horizontal overflow, dengan
 *   reveal masuk compositor-only ringan pada .alr__panel-inner saat masuk viewport.
 */
export default function useAlurScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        const stopDesktop = watchMedia(MQ_DESKTOP_MOTION, () => {
            const run = section.querySelector('.dusk__run');
            const stage = section.querySelector('.dusk__stage');
            const track = section.querySelector('.dusk__track');
            const panels = [...section.querySelectorAll('.dusk__panel')];
            const ribbon = section.querySelector('.alr__script[data-8b-motion="ribbon"]');
            if (!run || !stage || !track || panels.length < 2) return undefined;

            section.setAttribute('data-alur-pin', 'true');

            const syncHeight = () => {
                const scrollSpan = Math.max(1, stage.offsetWidth * (panels.length - 1));
                run.style.minHeight = `${stage.offsetHeight + scrollSpan}px`;
            };

            syncHeight();

            let resizeObserver = null;
            if ('ResizeObserver' in window) {
                resizeObserver = new window.ResizeObserver(syncHeight);
                resizeObserver.observe(stage);
            }

            let ribbonShown = false;
            const maxTranslatePercent = (panels.length - 1) * 100;
            const stopObserver = observeScrollProgress(
                run,
                (rect) => {
                    const maxScroll = Math.max(1, run.offsetHeight - stage.offsetHeight);
                    return -rect.top / maxScroll;
                },
                (progress) => {
                    const xPercent = -maxTranslatePercent * progress;
                    track.style.transform = `translate3d(${xPercent.toFixed(3)}%, 0, 0)`;

                    if (ribbon && !ribbonShown && progress >= 0.82) {
                        ribbonShown = true;
                        ribbon.style.opacity = '1';
                        ribbon.style.transform = 'translate3d(0, 0, 0)';
                    }
                },
                '240px 0px'
            );

            return () => {
                stopObserver();
                if (resizeObserver) resizeObserver.disconnect();
                run.style.minHeight = '';
                track.style.transform = '';
                section.removeAttribute('data-alur-pin');
            };
        });

        const stopMobile = watchMedia(MQ_MOBILE_MOTION, () => {
            const inners = [...section.querySelectorAll('.alr__panel-inner')];
            if (!inners.length) return undefined;

            return observeMobileReveal(inners, {
                y: 18,
                opacity: 0.88,
                staggerMs: 45,
                durationMs: 520,
            });
        });

        return () => {
            stopDesktop();
            stopMobile();
        };
    }, [sectionRef]);
}
