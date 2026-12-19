import { useRef } from 'react';
import useHeroScene from '../hooks/useHeroScene';
import Photo from './Photo';
import Button from './Button';

/*
 * Hero & Intro (T12, T21 & T24):
 * - Hero (.hero__hold / .op__hold) memakai position: sticky; top: 0; dengan
 *   header tipografi raksasa di atas foto landscape full-bleed (.hero__media / .op__photo).
 * - Foto hero wajib loading="eager" dan fetchPriority="high".
 * - Section intro gelap (.hero__night / .op__night) menampilkan lengkungan/arch gelap
 *   (clip-path ellipse saat scroll, 0px border-radius) yang naik menutupi foto menuju
 *   blok pernyataan editorial gelap.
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
                <figure className="hero__media op__photo">
                    <div className="op__drift">
                        <Photo
                            ratio="3/2"
                            src="/images/hero/pintu-masuk.jpg"
                            label="Foto: Pintu Masuk Bali Mesari Farm"
                            alt="Pintu masuk dan jalur hijau kebun agrowisata Bali Mesari Farm di Denpasar Timur"
                            loading="eager"
                            decoding="sync"
                            fetchPriority="high"
                            className="hero__ph"
                        />
                    </div>
                    <span className="hero__scrim op__scrim" aria-hidden="true" />
                </figure>

                <div className="hero__top op__top">
                    <p className="hero__eyebrow hero__eyebrow--light">Agrowisata · Kesiman, Denpasar Timur</p>
                    <h1 className="hero__mark op__mark" id="opening-title">
                        <span className="op__w op__w--1">
                            <span className="op__word">Bali</span>
                        </span>{' '}
                        <span className="op__and">
                            <span className="op__and-in">Mesari</span>
                        </span>{' '}
                        <span className="op__w op__w--2">
                            <span className="op__word"><em>Farm</em></span>
                        </span>
                    </h1>

                    <div className="hero__sub">
                        <div className="hero__lead">
                            <p className="hero__tag">
                                Kebun anggur, sayur, lele, dan kambing — wisata keluarga &amp; edukasi anak di Denpasar Timur.
                            </p>
                            <div className="hero__actions">
                                <Button variant="primary" href="/reservasi" className="hero__cta-primary">
                                    Reservasi sekarang
                                </Button>
                                <Button variant="secondary" href="#paket" className="hero__cta-secondary">
                                    Lihat paket
                                </Button>
                            </div>
                        </div>

                        <div className="hero__right">
                            <p className="hero__meta-note">Jadwal sesi terukur · Kuota real-time</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="hero__night op__night">
                <div className="hero__night-inner">
                    <p className="hero__label">Tentang kunjungan</p>
                    <p className="hero__statement op__statement">
                        Bali Mesari Farm menerima kunjungan perorangan, keluarga, dan rombongan sekolah. Setiap kunjungan
                        memakai <em>jadwal sesi</em>, jadi jumlah pengunjung per sesi terukur dan <em>sisa kuota</em> tetap terbaca.
                    </p>
                    <p className="hero__close">
                        Kebun seluas sekitar 13 are di Kelurahan Kesiman, Denpasar Timur — sekitar 30 varietas anggur,
                        kebun sayur, kolam lele, dan peternakan kambing.
                    </p>
                    <dl className="hero__facts" aria-label="Ringkasan kebun">
                        <div className="hero__fact">
                            <dt>Luas kebun</dt>
                            <dd>±13 are</dd>
                        </div>
                        <div className="hero__fact">
                            <dt>Koleksi anggur</dt>
                            <dd>±30 varietas</dd>
                        </div>
                        <div className="hero__fact">
                            <dt>Lokasi</dt>
                            <dd>Kesiman, Denpasar Timur</dd>
                        </div>
                    </dl>
                </div>
            </div>
        </section>
    );
}
