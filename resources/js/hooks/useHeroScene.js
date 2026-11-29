import { useEffect } from 'react';
import { getMotionGlobals, MQ_DESKTOP_MOTION } from './motion';

/*
 * T21 — Hero Sticky Overlap Transition:
 * - Hero (.op__hold) tetap position: sticky; top: 0 di belakang.
 * - Section intro gelap (.op__night) menimpa mulus dengan tepi atas tajam 0px
 *   + border-top: 1px solid var(--border) (tanpa kubah melengkung).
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
                const photo = section.querySelector('.op__photo');
                const statement = section.querySelector('.op__statement');
                if (!night) return undefined;

                const tl = gsap.timeline({
                    scrollTrigger: {
                        trigger: night,
                        start: 'top bottom',
                        end: 'top top',
                        scrub: 1,
                        invalidateOnRefresh: true,
                    },
                });

                if (photo) {
                    tl.fromTo(
                        photo,
                        { scale: 1, opacity: 1 },
                        { scale: 1.06, opacity: 0.55, ease: 'none', duration: 1 },
                        0
                    );
                }

                if (statement) {
                    tl.fromTo(
                        statement,
                        { y: 28 },
                        { y: 0, ease: 'none', duration: 0.85 },
                        0.15
                    );
                }

                return undefined;
            });
        }, section);

        return () => ctx.revert();
    }, [sectionRef]);
}
