import Section from './Section';
import Photo from './Photo';

/*
 * Galeri kegiatan (T11). Diadaptasi dari section `work` template (grid 6 foto
 * berjudul), isinya diganti kegiatan kebun.
 *
 * Tiap butir = satu slot foto + <figcaption> yang menyebut kegiatannya. Tidak
 * ada nama pengunjung, tanggal, atau jumlah peserta — itu data yang belum ada.
 * Foto masih placeholder, jadi tulisan di bawahnya menjelaskan apa yang akan
 * difoto, bukan mengklaim kejadian yang sudah berlangsung.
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
    return (
        <Section
            id="galeri"
            eyebrow="Galeri kegiatan"
            title="Yang dikerjakan di kebun"
            intro="Enam kegiatan yang bisa dilihat dan dicoba pengunjung. Fotonya menyusul; yang tampil sekarang kotak berlabel."
        >
            <ul className="gal">
                {FOTO.map(([label, judul]) => (
                    <li className="gal__item" key={judul}>
                        <figure className="gal__fig">
                            <Photo ratio="3/4" label={label} />
                            <figcaption className="gal__cap">{judul}</figcaption>
                        </figure>
                    </li>
                ))}
            </ul>
        </Section>
    );
}