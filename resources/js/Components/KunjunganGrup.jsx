import { useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import useKunjunganGrupScene from '../hooks/useKunjunganGrupScene';
import Photo from './Photo';
import Button from './Button';
import Icon from './Icon';

/*
 * Bagian kunjungan grup (T10, T20 & T24):
 * - Atas: split judul di kiri, daftar jenis kunjungan bergaris 1px + tombol kotak tajam di kanan.
 * - Bawah: kolase 6 foto bertumpuk miring secara organik di tengah yang melebar rapi
 *   menjadi grid multi-kolom (bento 4 kolom x 2 baris, gap: 0, border 1px) saat di-hover,
 *   difokuskan, atau diklik. Seluruh foto loading="eager".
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
    const [expanded, setExpanded] = useState(false);
    const page = usePage();
    const bmf = page?.props?.bmf;
    const isLive = bmf !== undefined;

    const jenisList = isLive
        ? [
            { ...JENIS[0], syarat: bmf?.syarat_grup || 'Pilih jumlah peserta hingga 50 orang per sesi saat reservasi' },
            { ...JENIS[1], syarat: bmf?.syarat_grup || 'Tulis nama instansi & catatan rombongan pada form reservasi' },
            { ...JENIS[2], syarat: 'Kegiatan terpandu menyesuaikan usia peserta & sesi' },
        ]
        : JENIS;

    useKunjunganGrupScene(sectionRef);

    const canExpandCollage = () =>
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(min-width: 900px) and (prefers-reduced-motion: no-preference)').matches;

    function handleKeyDown(e) {
        if (!canExpandCollage()) return;
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setExpanded((prev) => !prev);
        }
    }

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
                            {jenisList.map((j) => (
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
                            {isLive ? (
                                'Isi nama instansi dan catatan kebutuhan rombongan langsung pada formulir reservasi.'
                            ) : (
                                <>
                                    Angka minimal peserta dan harga grup belum ditetapkan, jadi belum ditampilkan. Pemesanan grup
                                    juga belum punya formulir sendiri — jalurnya menyusul <span className="grp__tag">[ISI]</span>.
                                </>
                            )}
                        </p>
                        <Button variant="secondary" href="/reservasi" className="grp__cta">
                            Ajukan kunjungan grup
                        </Button>
                    </div>
                </div>

                <ul
                    className={expanded ? 'grp__board ev__board grp__board--open' : 'grp__board ev__board'}
                    tabIndex={0}
                    role="region"
                    aria-label="Kolase foto kunjungan grup"
                    onMouseEnter={() => {
                        if (canExpandCollage()) setExpanded(true);
                    }}
                    onMouseLeave={() => {
                        if (canExpandCollage()) setExpanded(false);
                    }}
                    onFocus={() => {
                        if (canExpandCollage()) setExpanded(true);
                    }}
                    onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget)) {
                            setExpanded(false);
                        }
                    }}
                    onClick={() => {
                        if (canExpandCollage()) setExpanded((prev) => !prev);
                    }}
                    onKeyDown={handleKeyDown}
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
