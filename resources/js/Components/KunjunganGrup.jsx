import Section from './Section';
import Photo from './Photo';
import Icon from './Icon';

/*
 * Bagian kunjungan grup (T10). Diadaptasi dari section `events` template
 * (kepala dua kolom + papan 6 foto), isinya diganti kunjungan sekolah,
 * instansi, dan edukasi anak.
 *
 * Yang TIDAK dikarang: minimal peserta, harga per rombongan, dan syarat
 * pemesanan belum diberikan pemilik → ditandai [ISI] di tempatnya. Tidak ada
 * angka "minimal 20 orang" atau "Rp 25.000/anak" yang terlihat masuk akal
 * padahal karangan.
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
    'Foto: Kunjungan Sekolah',
    'Foto: Kunjungan Instansi',
    'Foto: Peserta Edukasi Anak',
    'Foto: Kegiatan Kelompok di Kebun',
    'Foto: Foto Bersama Pengunjung',
    'Foto: Pemandu Menjelaskan Paket',
];

export default function KunjunganGrup() {
    return (
        <Section id="grup" eyebrow="Kunjungan grup" title="Datang berombongan" className="grp">
            <div className="grp__head">
                <div className="grp__side">
                    <p className="grp__intro">
                        Selain kunjungan per keluarga, kebun menerima rombongan sekolah dan instansi. Jadwal grup
                        dipisah dari jadwal harian supaya sesi reguler tidak penuh.
                    </p>
                    <ul className="grp__kinds">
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

            <ul className="grp__board">
                {FOTO.map((label) => (
                    <li className="grp__ph" key={label}>
                        <Photo ratio="3/4" label={label} />
                    </li>
                ))}
            </ul>
        </Section>
    );
}