import { useEffect } from 'react';
import { MQ_FINE_MOTION, watchMedia } from './motion';

/*
 * Apple Wallet Pass — Subtle 3D Tilt & Soft Specular Highlight:
 * - Hanya aktif di desktop pointer halus (hover: hover & pointer: fine) dan
 *   prefers-reduced-motion: no-preference. Otomatis nonaktif di touch & print.
 * - Maksimal ±3.5 deg, kembali mulus ke 0 deg saat kursor keluar.
 */
export default function useWalletTilt(cardRef, maxDeg = 3.5) {
    useEffect(() => {
        const el = cardRef?.current;
        if (!el) return undefined;

        return watchMedia(MQ_FINE_MOTION, () => {
            let rafId = 0;
            let nextRx = 0;
            let nextRy = 0;
            let nextGx = 50;
            let nextGy = 50;
            let glareOn = false;

            const flush = () => {
                rafId = 0;
                el.style.setProperty('--tilt-rx', `${nextRx.toFixed(2)}deg`);
                el.style.setProperty('--tilt-ry', `${nextRy.toFixed(2)}deg`);
                el.style.setProperty('--glare-x', `${nextGx.toFixed(1)}%`);
                el.style.setProperty('--glare-y', `${nextGy.toFixed(1)}%`);
                el.style.setProperty('--glare-op', glareOn ? '1' : '0');
            };

            const schedule = () => {
                if (!rafId) rafId = window.requestAnimationFrame(flush);
            };

            const onMove = (e) => {
                const rect = el.getBoundingClientRect();
                if (!rect.width || !rect.height) return;
                const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
                nextRy = (px - 0.5) * 2 * maxDeg;
                nextRx = -(py - 0.5) * 2 * maxDeg;
                nextGx = px * 100;
                nextGy = py * 100;
                glareOn = true;
                el.classList.add('wallet-tilt--active');
                schedule();
            };

            const onLeave = () => {
                nextRx = 0;
                nextRy = 0;
                nextGx = 50;
                nextGy = 50;
                glareOn = false;
                el.classList.remove('wallet-tilt--active');
                schedule();
            };

            el.classList.add('wallet-tilt');
            el.addEventListener('pointermove', onMove, { passive: true });
            el.addEventListener('pointerleave', onLeave, { passive: true });

            return () => {
                if (rafId) window.cancelAnimationFrame(rafId);
                el.removeEventListener('pointermove', onMove);
                el.removeEventListener('pointerleave', onLeave);
                el.classList.remove('wallet-tilt', 'wallet-tilt--active');
                el.style.removeProperty('--tilt-rx');
                el.style.removeProperty('--tilt-ry');
                el.style.removeProperty('--glare-x');
                el.style.removeProperty('--glare-y');
                el.style.removeProperty('--glare-op');
            };
        });
    }, [cardRef, maxDeg]);
}
