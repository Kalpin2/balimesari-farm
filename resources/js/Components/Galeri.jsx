import { useRef } from 'react';
import useGaleriScene from '../hooks/useGaleriScene';
import Photo from './Photo';

/*
 * Galeri kegiatan (T11 & T16):
 * - Heading dengan aksen --font-script (var(--secondary), 54px, dekoratif)
 *   menggunakan Script Slide-In (T13/T16).
 * - Grid 3 kolom x 2 baris di desktop (6 foto, .work__grid / .work__item),
 *   dengan 3-Column Parallax Convergence Grid (T16, desktop >=1024px).
 */
const FOTO = [
    ['Foto: Deretan Anggur di Para-para', 'Deretan anggur di para-para'],
    ['Foto: Panen Sayur', 'Panen sayur'],
    ['Foto: Pemberian Pakan Lele', 'Pemberian pakan lele'],
    ['Foto: Interaksi dengan Kambing', 'Interaksi dengan kambing'],
    ['Foto: Pengunjung Edukasi Anak', 'Pengunjung edukasi anak'],
    ['Foto: Kegiatan Menanam Bibit', 'Menanam bibit'],
];

export default function Galeri() {
    const sectionRef = useRef(null);
    useGaleriScene(sectionRef);

    return (
        <section
            ref={sectionRef}
            id="galeri"
            data-8b-section="work"
            className="ui-section gal-sec"
            aria-labelledby="galeri-title"
        >
            <div className="ui-section__inner">
                <header className="ui-section__head gal__head work__head">
                    <p className="ui-section__eyebrow">Galeri kegiatan</p>
                    <h2 id="galeri-title">Yang dikerjakan di kebun</h2>
                    <p className="ui-section__intro">
                        Enam kegiatan yang bisa dilihat dan dicoba pengunjung. Fotonya menyusul; yang tampil sekarang
                        kotak berlabel.
                    </p>
                </header>

                <p className="gal__script work__ribbon" aria-hidden="true" data-8b-motion="ribbon">
                    di kebun kami
                </p>

                <ul className="gal work__grid">
                    {FOTO.map(([label, judul]) => (
                        <li className="gal__item work__item" key={judul}>
                            <figure className="gal__fig">
                                <Photo ratio="3/4" label={label} className="work__ph" />
                                <figcaption className="gal__cap">{judul}</figcaption>
                            </figure>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
