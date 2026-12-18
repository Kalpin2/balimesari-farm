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

            const getMetrics = () => {
                const stageW = Math.max(1, stage.clientWidth || window.innerWidth || 1280);
                const stageH = Math.max(1, stage.offsetHeight || window.innerHeight || 800);
                const maxScroll = Math.max(1, run.offsetHeight - stageH);
                const rect = run.getBoundingClientRect();
                const runTop = rect.top + window.scrollY;
                const progress = clamp01((window.scrollY - runTop) / maxScroll);

                return { stageW, stageH, maxScroll, rect, runTop, progress };
            };

            const applyProgress = (progress) => {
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
            };

            const stopObserver = observeScrollProgress(
                run,
                (rect) => {
                    const maxScroll = Math.max(1, run.offsetHeight - stage.offsetHeight);
                    return -rect.top / maxScroll;
                },
                applyProgress,
                { rootMargin: '280px 0px' }
            );

            // Bidirectional horizontal input (touch swipe + trackpad horizontal wheel)
            // mapped directly onto window.scrollY so vertical scroll and swipe stay 100% in sync.
            let snapRaf = 0;
            const cancelSnap = () => {
                if (snapRaf) {
                    window.cancelAnimationFrame(snapRaf);
                    snapRaf = 0;
                }
            };

            const scrollToYInstant = (targetY, runTop, maxScroll) => {
                const clampedY = Math.min(runTop + maxScroll, Math.max(runTop, targetY));
                window.scrollTo({ top: clampedY, behavior: 'instant' });
                applyProgress(clamp01((clampedY - runTop) / maxScroll));
            };

            const animateSnapToStep = (targetStep) => {
                cancelSnap();
                const { runTop, maxScroll } = getMetrics();
                const clampedStep = Math.min(lastIdx, Math.max(0, targetStep));
                const startY = window.scrollY;
                const endY = runTop + (clampedStep / lastIdx) * maxScroll;
                const diff = endY - startY;
                if (Math.abs(diff) < 1) {
                    scrollToYInstant(endY, runTop, maxScroll);
                    return;
                }

                const duration = Math.min(320, Math.max(180, Math.abs(diff) * 0.35));
                const startTime = performance.now();

                const tick = (now) => {
                    const t = clamp01((now - startTime) / duration);
                    const eased = 1 - Math.pow(1 - t, 3);
                    const y = startY + diff * eased;
                    scrollToYInstant(y, runTop, maxScroll);
                    if (t < 1) {
                        snapRaf = window.requestAnimationFrame(tick);
                    } else {
                        snapRaf = 0;
                    }
                };

                snapRaf = window.requestAnimationFrame(tick);
            };

            let touchActive = false;
            let touchLock = null; // null | 'x' | 'y'
            let startX = 0;
            let startY = 0;
            let lastX = 0;
            let lastTime = 0;
            let velocityX = 0;

            const onTouchStart = (e) => {
                if (e.touches.length !== 1) return;
                cancelSnap();
                const t = e.touches[0];
                touchActive = true;
                touchLock = null;
                startX = t.clientX;
                startY = t.clientY;
                lastX = t.clientX;
                lastTime = performance.now();
                velocityX = 0;
            };

            const onTouchMove = (e) => {
                if (!touchActive || e.touches.length !== 1) return;
                const t = e.touches[0];
                const totalDx = t.clientX - startX;
                const totalDy = t.clientY - startY;

                if (touchLock === null) {
                    if (Math.hypot(totalDx, totalDy) < 8) return;
                    if (Math.abs(totalDx) > Math.abs(totalDy) * 1.15) {
                        const { rect, stageH } = getMetrics();
                        if (rect.top <= stageH * 0.35 && rect.bottom >= stageH * 0.65) {
                            touchLock = 'x';
                        } else {
                            touchLock = 'y';
                            return;
                        }
                    } else {
                        touchLock = 'y';
                        return;
                    }
                }

                if (touchLock !== 'x') return;

                const now = performance.now();
                const stepDx = t.clientX - lastX;
                const dt = Math.max(1, now - lastTime);
                velocityX = velocityX * 0.6 + (stepDx / dt) * 0.4;
                lastX = t.clientX;
                lastTime = now;

                if (e.cancelable) e.preventDefault();

                const { stageW, maxScroll, runTop } = getMetrics();
                const dScrollY = (-stepDx / (stageW * lastIdx)) * maxScroll;
                const baseY = Math.min(runTop + maxScroll, Math.max(runTop, window.scrollY));
                scrollToYInstant(baseY + dScrollY, runTop, maxScroll);
            };

            const onTouchEnd = () => {
                if (!touchActive) return;
                const wasHorizontal = touchLock === 'x';
                const totalDx = lastX - startX;
                touchActive = false;
                touchLock = null;

                if (!wasHorizontal) return;

                const { progress } = getMetrics();
                const panelPos = progress * lastIdx;
                let targetStep = Math.round(panelPos);

                if (Math.abs(velocityX) > 0.35) {
                    targetStep = velocityX < 0 ? Math.ceil(panelPos) : Math.floor(panelPos);
                } else if (Math.abs(totalDx) <= 24) {
                    return;
                }

                animateSnapToStep(targetStep);
            };

            const onWheel = (e) => {
                // Cancel any active snap animation if the user takes over scrolling.
                if (snapRaf) cancelSnap();

                if (e.ctrlKey) return;
                const absX = Math.abs(e.deltaX);
                const absY = Math.abs(e.deltaY);
                if (absX <= absY * 1.1 || absX === 0) return;

                const { stageW, stageH, maxScroll, rect, runTop, progress } = getMetrics();
                // Only map horizontal wheel while the stage is actively pinned in viewport.
                if (rect.top > 4 || rect.bottom < stageH - 4) return;

                let dx = e.deltaX;
                if (e.deltaMode === 1) dx *= 16;
                else if (e.deltaMode === 2) dx *= stageW;

                // At the first or last boundary, do not trap horizontal scroll.
                if ((progress <= 0.0005 && dx < 0) || (progress >= 0.9995 && dx > 0)) {
                    return;
                }

                if (e.cancelable) e.preventDefault();
                const dScrollY = (dx / (stageW * lastIdx)) * maxScroll;
                scrollToYInstant(window.scrollY + dScrollY, runTop, maxScroll);
            };

            stage.addEventListener('touchstart', onTouchStart, { passive: true });
            stage.addEventListener('touchmove', onTouchMove, { passive: false });
            stage.addEventListener('touchend', onTouchEnd, { passive: true });
            stage.addEventListener('touchcancel', onTouchEnd, { passive: true });
            stage.addEventListener('wheel', onWheel, { passive: false });
            window.addEventListener('keydown', cancelSnap, { passive: true });

            return () => {
                cancelSnap();
                stage.removeEventListener('touchstart', onTouchStart);
                stage.removeEventListener('touchmove', onTouchMove);
                stage.removeEventListener('touchend', onTouchEnd);
                stage.removeEventListener('touchcancel', onTouchEnd);
                stage.removeEventListener('wheel', onWheel);
                window.removeEventListener('keydown', cancelSnap);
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
