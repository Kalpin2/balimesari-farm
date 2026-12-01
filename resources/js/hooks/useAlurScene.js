import { useEffect } from 'react';
import { MQ_DESKTOP_MOTION, observeScrollProgress, watchMedia } from './motion';

/*
 * T22 — Alur Reservasi: Pinned Horizontal Timeline Track (5 Panel Full-Width):
 * - Hanya aktif di desktop >= 1024px dengan prefers-reduced-motion: no-preference.
 * - Menggunakan native CSS `position: sticky` pada .dusk__stage + tinggi runway pada .dusk__run,
 *   lalu menggeser .dusk__track horizontal via GPU translate3d sesuai progres scroll.
 * - Di <= 1023px dan prefers-reduced-motion: reduce, atribut data-alur-pin tidak dipasang
 *   sehingga 5 panel tampil vertikal bertumpuk rapi tanpa horizontal overflow.
 */
export default function useAlurScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        if (!section) return undefined;

        return watchMedia(MQ_DESKTOP_MOTION, () => {
            const run = section.querySelector('.dusk__run');
            const stage = section.querySelector('.dusk__stage');
            const track = section.querySelector('.dusk__track');
            const panels = [...section.querySelectorAll('.dusk__panel')];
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
    }, [sectionRef]);
}
