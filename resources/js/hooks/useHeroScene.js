import { useEffect } from 'react';
import { getMotionGlobals, MQ_DESKTOP_MOTION } from './motion';

/*
 * T21 & T24 — Hero Sticky Overlap + Rising Dark Arch Transition:
 * - Hero (.op__hold) tetap position: sticky; top: 0 di belakang.
 * - Section intro gelap (.op__night) naik menimpa foto full-bleed dengan lengkungan/arch
 *   gelap (via dynamic clip-path ellipse, 0px border-radius) yang melebar penuh saat
 *   memasuki blok pernyataan editorial gelap.
 * - Script Slide-In pada .op__ribbon ditangani utilitas bersama T13.
 */
export default function useHeroScene(sectionRef) {
    useEffect(() => {
        const section = sectionRef?.current;
        const { gsap, ScrollTrigger } = getMotionGlobals();
        if (!section || !gsap || !ScrollTrigger) return undefined;

        const ctx = gsap.context(() => {
            const mm = gsap.matchMedia();

            mm.add(MQ_DESKTOP_MOTION, () => {
                const night = section.querySelector('.op__night');
                const photo = section.querySelector('.op__photo img') || section.querySelector('.op__photo');
                const statement = section.querySelector('.op__statement');
                if (!night) return undefined;

                const geometry = { rx: 0, ry: 0 };
                const measure = () => {
                    const w = night.clientWidth || window.innerWidth;
                    const h = window.innerHeight || 900;
                    geometry.rx = w * 0.56;
                    geometry.ry = h * 0.92;
                };

                const dome = (progress) => {
                    if (progress >= 0.995) {
                        night.style.clipPath = 'none';
                        return;
                    }
                    const t = Math.max(0, progress - 0.45) / 0.55;
                    const grow = 1 + 65 * t * t * t;
                    const rx = geometry.rx * grow;
                    const ry = geometry.ry * grow;
                    night.style.clipPath = `ellipse(${rx.toFixed(1)}px ${ry.toFixed(1)}px at 50% ${ry.toFixed(1)}px)`;
                };

                section.setAttribute('data-dusk', 'true');
                measure();
                dome(0);

                const tl = gsap.timeline({
                    scrollTrigger: {
                        trigger: night,
                        start: 'top bottom',
                        end: 'top top',
                        scrub: 0.6,
                        invalidateOnRefresh: true,
                        onRefresh: (self) => {
                            measure();
                            dome(self.progress);
                        },
                        onUpdate: (self) => dome(self.progress),
                    },
                });

                if (photo) {
                    tl.fromTo(
                        photo,
                        { scale: 1, opacity: 1 },
                        { scale: 1.08, opacity: 0.52, ease: 'none', duration: 1 },
                        0
                    );
                }

                if (statement) {
                    tl.fromTo(
                        statement,
                        { y: 36 },
                        { y: 0, ease: 'none', duration: 0.85 },
                        0.15
                    );
                }

                return () => {
                    night.style.clipPath = '';
                    section.removeAttribute('data-dusk');
                };
            });
        }, section);

        return () => ctx.revert();
    }, [sectionRef]);
}
