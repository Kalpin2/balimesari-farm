import { useRef } from 'react';
import useKunjunganGrupScene from '../hooks/useKunjunganGrupScene';
import Photo from './Photo';
import Button from './Button';
import Icon from './Icon';

/*
 * Bagian kunjungan rombongan reguler:
 * - Split judul di kiri, 3 kartu jenis rombongan + tombol reservasi di kanan.
 * - Bawah: bento 6 foto dengan inner-frame parallax (0px overlap terhadap CTA).
 */
const JENIS = [
    {
        nama: 'Keluarga besar & teman',
        ket: 'Jalan bareng menikmati kebun anggur, sayur, kolam lele, dan peternakan kambing.',
        syarat: 'Satu kode booking untuk seluruh peserta dalam rombongan',
    },
    {
        nama: 'Komunitas & rombongan santai',
        ket: 'Kumpul bareng di kebun dengan harga per orang yang sama dan transparan.',
        syarat: 'Langsung pilih jadwal tersedia dan bayar di halaman reservasi',
    },
    {
        nama: 'Rombongan sekolah & anak',
        ket: 'Aktivitas mengenal tanaman, memetik hasil kebun, dan memberi pakan ternak.',
        syarat: 'Menyesuaikan sisa kuota sesi yang tersedia (maks. 50 orang per pemesanan)',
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
        label: 'Foto: Kunjungan Rombongan',
        alt: 'Rombongan pengunjung dan komunitas berbincang santai di area kebun',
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
                        <p className="ui-section__eyebrow">Kunjungan rombongan</p>
                        <h2 id="grup-title" data-8b-motion="lift">Datang <em>berombongan</em></h2>
                    </header>

                    <div className="grp__side ev__side">
                        <p className="grp__intro">
                            Mau datang bareng keluarga besar, teman, komunitas, atau rombongan sekolah? Cukup pilih
                            paket dan jumlah peserta — semuanya langsung diproses dalam satu reservasi tanpa pengajuan
                            khusus.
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
                        <Button variant="secondary" href="/reservasi" className="grp__cta">
                            Reservasi rombongan
                        </Button>
                    </div>
                </div>

                <ul
                    className="grp__board ev__board"
                    aria-label="Kolase foto kunjungan rombongan"
                >
                    {FOTO.map((item) => (
                        <li className="grp__ph ev__ph" key={item.label}>
                            <Photo
                                ratio={item.ratio}
                                src={item.src}
                                label={item.label}
                                alt={item.alt}
                                loading="lazy"
                                decoding="async"
                                className="grp__img"
                            />
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
