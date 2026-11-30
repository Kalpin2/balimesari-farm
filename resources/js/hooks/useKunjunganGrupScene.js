import { useEffect } from 'react';
import { getMotionGlobals, MQ_DESKTOP_MOTION } from './motion';

/*
 * T20 & T24 — Kunjungan Grup: Kolase Tumpuk Organik -> Grid Multi-Kolom:
 * - Interaksi utama kolase miring -> melebar jadi grid 4 kolom x 2 baris ditangani oleh
 *   hover/focus/click CSS + state di KunjunganGrup.jsx agar tidak ditimpa transform inline.
 * - Hook ini tetap menjaga refresh ScrollTrigger yang bersih di desktop tanpa menimpa :hover.
 */
export default function useKunjunganGrupScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        const { gsap, ScrollTrigger } = getMotionGlobals();
        if (!section || !gsap || !ScrollTrigger) return undefined;

        const ctx = gsap.context(() => {
            const mm = gsap.matchMedia();

            mm.add(MQ_DESKTOP_MOTION, () => {
                const board = section.querySelector('.ev__board');
                if (!board) return undefined;

                section.setAttribute('data-grup-ready', 'true');
                return () => {
                    section.removeAttribute('data-grup-ready');
                };
            });
        }, section);

        return () => ctx.revert();
    }, [sectionRef]);
}
