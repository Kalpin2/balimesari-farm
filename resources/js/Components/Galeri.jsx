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
    [
        '/images/galeri/anggur-parapara.jpg',
        'Foto: Deretan Anggur di Para-para',
        'Deretan anggur di para-para',
        'Deretan buah anggur yang tumbuh rapi di para-para kebun Bali Mesari Farm',
    ],
    [
        '/images/galeri/panen-sayur.jpg',
        'Foto: Panen Sayur',
        'Panen sayur',
        'Kegiatan memanen sayuran hijau segar langsung dari bedeng kebun',
    ],
    [
        '/images/galeri/pakan-lele.jpg',
        'Foto: Pemberian Pakan Lele',
        'Pemberian pakan lele',
        'Aktivitas memberi pakan ikan di kolam budi daya agrowisata',
    ],
    [
        '/images/galeri/interaksi-kambing.jpg',
        'Foto: Interaksi dengan Kambing',
        'Interaksi dengan kambing',
        'Pengunjung memberi makan daun hijau kepada kambing ternak di kandang',
    ],
    [
        '/images/galeri/edukasi-anak.jpg',
        'Foto: Pengunjung Edukasi Anak',
        'Pengunjung edukasi anak',
        'Suasana wisata edukasi anak mengenal tanaman kebun di ruang terbuka',
    ],
    [
        '/images/galeri/menanam-bibit.jpg',
        'Foto: Kegiatan Menanam Bibit',
        'Menanam bibit',
        'Tangan menanam bibit tanaman hijau ke media tanah subur',
    ],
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
                        Enam kegiatan utama yang bisa dilihat dan dicoba pengunjung selama berada di Bali Mesari Farm.
                    </p>
                </header>

                <p className="gal__script work__ribbon" aria-hidden="true" data-8b-motion="ribbon">
                    di kebun kami
                </p>

                <ul className="gal work__grid">
                    {FOTO.map(([src, label, judul, alt]) => (
                        <li className="gal__item work__item" key={judul}>
                            <figure className="gal__fig">
                                <Photo ratio="3/4" src={src} label={label} alt={alt} className="work__ph" />
                                <figcaption className="gal__cap">{judul}</figcaption>
                            </figure>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
