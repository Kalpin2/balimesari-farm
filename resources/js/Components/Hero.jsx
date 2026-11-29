import { useRef } from 'react';
import useHeroScene from '../hooks/useHeroScene';
import Photo from './Photo';
import Button from './Button';

/*
 * Hero & Intro (T12 & T21):
 * - Hero (.hero__hold / .op__hold) memakai position: sticky; top: 0;
 * - Section intro gelap (.hero__night / .op__night) naik menimpa dengan tepi atas
 *   garis lurus tajam 0px + border-top: 1px solid var(--border) (tanpa kubah).
 * - Teks aksen --font-script (var(--secondary)) memakai Script Slide-In (T13/T21).
 */
export default function Hero() {
    const sectionRef = useRef(null);
    useHeroScene(sectionRef);

    return (
        <section
            ref={sectionRef}
            id="opening"
            data-8b-section="opening"
            className="hero"
            aria-labelledby="opening-title"
        >
            <div className="hero__hold op__hold">
                <div className="hero__top op__top">
                    <div className="hero__copy">
                        <p className="hero__eyebrow">Agrowisata · Kesiman, Denpasar Timur</p>
                        <h1 className="hero__mark" id="opening-title">
                            Bali Mesari Farm
                        </h1>
                        <p className="hero__tag">Kebun anggur, sayur, lele, dan kambing</p>
                        <p className="hero__tag">Wisata keluarga dan edukasi anak di Denpasar Timur</p>
                        <div className="hero__actions">
                            <Button variant="primary" href="/reservasi">
                                Reservasi
                            </Button>
                            <Button variant="secondary" href="#paket">
                                Lihat paket
                            </Button>
                        </div>
                    </div>

                    <div className="hero__media op__photo">
                        <Photo
                            ratio="3/2"
                            src="/images/hero/pintu-masuk.jpg"
                            label="Foto: Pintu Masuk Bali Mesari Farm"
                            alt="Pintu masuk dan jalur hijau kebun agrowisata Bali Mesari Farm di Denpasar Timur"
                            loading="eager"
                            className="hero__ph"
                        />
                    </div>
                </div>
            </div>

            <div className="hero__night op__night">
                <div className="hero__night-inner">
                    <p className="hero__label">Tentang kunjungan</p>
                    <p className="hero__statement op__statement">
                        Bali Mesari Farm menerima kunjungan perorangan, keluarga, dan rombongan sekolah. Setiap kunjungan
                        memakai jadwal sesi, jadi jumlah pengunjung per sesi terukur dan sisa kuota tetap terbaca.
                    </p>
                    <p className="hero__script op__ribbon" aria-hidden="true" data-8b-motion="ribbon">
                        dari kebun untuk keluarga
                    </p>
                    <p className="hero__close">
                        Kebun seluas sekitar 13 are di Kelurahan Kesiman, Denpasar Timur — sekitar 30 varietas anggur,
                        kebun sayur, kolam lele, dan peternakan kambing. Halaman ini merupakan prototipe UI tahap 2.
                    </p>
                </div>
            </div>
        </section>
    );
}
