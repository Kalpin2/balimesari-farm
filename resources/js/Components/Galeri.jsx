import { useRef } from 'react';
import useGaleriScene from '../hooks/useGaleriScene';
import Photo from './Photo';

/*
 * Galeri kegiatan (T11, T16 & T24):
 * - Heading dengan aksen --font-script (var(--secondary), 54px, dekoratif)
 *   menggunakan Script Slide-In (T13/T16).
 * - Grid editorial 3x2 edge-to-edge (6 foto rapat tanpa gap, pembatas 1px solid var(--border))
 *   dengan gradient overlay gelap halus di bagian bawah untuk judul kapital & subjudul 1 baris.
 */
const FOTO = [
    [
        '/images/galeri/anggur-parapara.jpg',
        'Foto: Deretan Anggur di Para-para',
        'Deretan anggur di para-para',
        'Lorong ±30 varietas · Kesiman',
        'Deretan buah anggur yang tumbuh rapi di para-para kebun Bali Mesari Farm',
    ],
    [
        '/images/galeri/panen-sayur.jpg',
        'Foto: Panen Sayur',
        'Panen sayur',
        'Bedeng sayur segar · Area kebun',
        'Kegiatan memanen sayuran hijau segar langsung dari bedeng kebun',
    ],
    [
        '/images/galeri/pakan-lele.jpg',
        'Foto: Pemberian Pakan Lele',
        'Pemberian pakan lele',
        'Kolam budi daya · Sesi edukasi',
        'Aktivitas memberi pakan ikan di kolam budi daya agrowisata',
    ],
    [
        '/images/galeri/interaksi-kambing.jpg',
        'Foto: Interaksi dengan Kambing',
        'Interaksi dengan kambing',
        'Kandang ternak · Pendampingan petugas',
        'Pengunjung memberi makan daun hijau kepada kambing ternak di kandang',
    ],
    [
        '/images/galeri/edukasi-anak.jpg',
        'Foto: Pengunjung Edukasi Anak',
        'Pengunjung edukasi anak',
        'Kelas luar ruang · Wisata keluarga',
        'Suasana wisata edukasi anak mengenal tanaman kebun di ruang terbuka',
    ],
    [
        '/images/galeri/menanam-bibit.jpg',
        'Foto: Kegiatan Menanam Bibit',
        'Menanam bibit',
        'Media tanam subur · Praktik tanam',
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
            className="gal-sec"
            aria-labelledby="galeri-title"
        >
            <div className="gal__head-wrap">
                <header className="ui-section__head gal__head work__head">
                    <p className="ui-section__eyebrow">Galeri kegiatan</p>
                    <h2 id="galeri-title" data-8b-motion="lift">Yang dikerjakan di kebun</h2>
                    <p className="ui-section__intro">
                        Enam kegiatan utama yang bisa dilihat dan dicoba pengunjung selama berada di Bali Mesari Farm.
                    </p>
                </header>

                <p className="gal__script work__ribbon" aria-hidden="true" data-8b-motion="ribbon">
                    di kebun kami
                </p>
            </div>

            <ul className="gal work__grid">
                {FOTO.map(([src, label, judul, subjudul, alt]) => (
                    <li className="gal__item work__item" key={judul}>
                        <figure className="gal__fig">
                            <Photo
                                ratio="3/4"
                                src={src}
                                label={label}
                                alt={alt}
                                loading="lazy"
                                decoding="async"
                                className="work__ph"
                            />
                            <figcaption className="gal__cap">
                                <span className="gal__cap-title">{judul}</span>
                                <span className="gal__cap-sub">{subjudul}</span>
                            </figcaption>
                        </figure>
                    </li>
                ))}
            </ul>
        </section>
    );
}
