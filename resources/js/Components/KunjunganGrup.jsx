import { useRef } from 'react';
import useKunjunganGrupScene from '../hooks/useKunjunganGrupScene';
import Photo from './Photo';
import Icon from './Icon';

/*
 * Bagian kunjungan grup (T10 & T20):
 * - Header 2 kolom + 6 foto dalam layout target flush bento grid 4 kolom x 2 baris
 *   (gap: 0; kol 1 & 4 portrait penuh 2 baris; kol 2 & 3 masing-masing 2 tile bertumpuk).
 * - T20: 6-Photo Stack -> Flush Bento Grid reversibel saat di-scroll (desktop >=1024px).
 * - Minimal peserta & harga rombongan belum ditetapkan pemilik → [ISI].
 */
const JENIS = [
    {
        nama: 'Kunjungan sekolah',
        ket: 'Rombongan murid dengan pendamping guru',
        syarat: '[ISI] minimal peserta dan harga per murid',
    },
    {
        nama: 'Kunjungan instansi',
        ket: 'Kantor, komunitas, atau perguruan tinggi',
        syarat: '[ISI] minimal peserta dan harga per rombongan',
    },
    {
        nama: 'Edukasi anak',
        ket: 'Kelas singkat menanam dan memberi pakan',
        syarat: '[ISI] usia peserta dan durasi',
    },
];

const FOTO = [
    {
        src: '/images/grup/01-sekolah.jpg',
        ratio: '3/4',
        label: 'Foto: Kunjungan Sekolah',
        alt: 'Rombongan siswa sekolah berjalan bersama menyusuri jalur hijau kebun',
    },
    {
        src: '/images/grup/02-instansi.jpg',
        ratio: '1/1',
        label: 'Foto: Kunjungan Instansi',
        alt: 'Rombongan instansi dan komunitas berbincang santai di area kebun',
    },
    {
        src: '/images/grup/03-edukasi-anak.jpg',
        ratio: '1/1',
        label: 'Foto: Peserta Edukasi Anak',
        alt: 'Peserta edukasi anak belajar langsung mengenal bibit dan tanaman',
    },
    {
        src: '/images/grup/04-kelompok-kebun.jpg',
        ratio: '3/4',
        label: 'Foto: Kegiatan Kelompok di Kebun',
        alt: 'Kegiatan kelompok pengunjung menjelajahi area tanaman hijau kebun',
    },
    {
        src: '/images/grup/05-foto-bersama.jpg',
        ratio: '1/1',
        label: 'Foto: Foto Bersama Pengunjung',
        alt: 'Kebersamaan rombongan pengunjung di tengah suasana hijau agrowisata',
    },
    {
        src: '/images/grup/06-pemandu.jpg',
        ratio: '1/1',
        label: 'Foto: Pemandu Menjelaskan Paket',
        alt: 'Pemandu kebun menjelaskan perawatan tanaman kepada pengunjung',
    },
];

export default function KunjunganGrup() {
    const sectionRef = useRef(null);
    useKunjunganGrupScene(sectionRef);

    return (
        <section ref={sectionRef} id="grup" data-8b-section="events" className="ui-section grp" aria-labelledby="grup-title">
            <div className="ui-section__inner">
                <div className="grp__head ev__head">
                    <header className="grp__title ev__title">
                        <p className="ui-section__eyebrow">Kunjungan grup</p>
                        <h2 id="grup-title">Datang berombongan</h2>
                    </header>

                    <div className="grp__side ev__side">
                        <p className="grp__intro">
                            Selain kunjungan per keluarga, kebun menerima rombongan sekolah dan instansi. Jadwal grup
                            dipisah dari jadwal harian supaya sesi reguler tidak penuh.
                        </p>
                        <ul className="grp__kinds ev__kinds">
                            {JENIS.map((j) => (
                                <li key={j.nama}>
                                    <span className="grp__kind">{j.nama}</span>
                                    <span className="grp__ket">{j.ket}</span>
                                    <span className="grp__syarat">
                                        <Icon name="info" size={14} />
                                        {j.syarat}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <p className="grp__note">
                            Angka minimal peserta dan harga grup belum ditetapkan, jadi belum ditampilkan. Pemesanan grup
                            juga belum punya formulir sendiri — jalurnya menyusul <span className="grp__tag">[ISI]</span>.
                        </p>
                    </div>
                </div>

                <ul className="grp__board ev__board">
                    {FOTO.map((item) => (
                        <li className="grp__ph ev__ph" key={item.label}>
                            <Photo
                                ratio={item.ratio}
                                src={item.src}
                                label={item.label}
                                alt={item.alt}
                                className="grp__img"
                            />
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
