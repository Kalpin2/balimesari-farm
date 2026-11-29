import { useRef } from 'react';
import useJadwalScene from '../hooks/useJadwalScene';
import Section from './Section';
import Photo from './Photo';
import Button from './Button';
import Icon from './Icon';
import { PAKET } from '../mock/paket';
import { JADWAL } from '../mock/jadwal';

/*
 * Bagian jadwal kunjungan (T7). Diadaptasi dari section `school` template
 * (daftar bertanggal + satu foto), tetapi isinya jadwal per paket, bukan kelas.
 *
 * Isi tiap baris: tanggal (`<time>`), sesi jam, nama paket, sisa kuota,
 * tombol "Pilih". Baris dengan sisa_kuota 0 ditandai "Penuh" dan tombolnya
 * nonaktif — penanda bukan hanya warna (teks + aria-disabled).
 *
 * Nama hari/bulan ditulis manual, bukan lewat Intl: hasil Intl bisa berbeda
 * antara server (Node) dan browser sehingga memicu peringatan hidrasi.
 */
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function labelTanggal(iso) {
    // "2026-12-05" + T00:00:00 → tengah malam waktu lokal, jadi nama harinya benar
    const d = new Date(`${iso}T00:00:00`);

    return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

const namaPaket = (id) => PAKET.find((p) => p.id_paket === id)?.nama_paket || '[ISI]';

export default function Jadwal() {
    const sectionRef = useRef(null);
    useJadwalScene(sectionRef);

    return (
        <Section
            ref={sectionRef}
            id="jadwal"
            data-8b-section="school"
            eyebrow="Jadwal kunjungan"
            title="Pilih tanggal dan sesi"
            intro="Kunjungan dibagi menjadi dua sesi per hari. Sisa kuota berkurang sesuai jumlah pengunjung yang didaftarkan, jadi satu sesi bisa penuh."
        >
            <div className="jdw">
                <div className="jdw__main">
                    <p className="jdw__note">
                        Tanggal, jam, dan angka kuota di bawah masih contoh <span className="jdw__tag">[CONTOH]</span> —
                        kuota per sesi menyusul <span className="jdw__tag">[ISI]</span>.
                    </p>

                    <ul className="jdw__list">
                        {JADWAL.map((j) => {
                            const penuh = j.sisa_kuota === 0;
                            const paket = namaPaket(j.id_paket);

                            return (
                                <li className={penuh ? 'jdw__row jdw__row--penuh' : 'jdw__row'} key={j.id_jadwal}>
                                    <time className="jdw__date" dateTime={j.tanggal}>
                                        {labelTanggal(j.tanggal)}
                                    </time>
                                    <span className="jdw__sesi">
                                        <Icon name="clock" size={16} />
                                        {j.jam_mulai}–{j.jam_selesai}
                                    </span>
                                    <span className="jdw__paket">{paket}</span>
                                    <span className="jdw__sisa">
                                        {penuh ? 'Penuh' : `Sisa kuota ${j.sisa_kuota} dari ${j.kuota}`}
                                    </span>
                                    <Button
                                        variant="secondary"
                                        href={penuh ? undefined : '#alur'}
                                        disabled={penuh}
                                        className="jdw__cta"
                                        aria-label={
                                            penuh
                                                ? `Jadwal ${paket} ${j.jam_mulai} penuh`
                                                : `Pilih jadwal ${paket}, ${labelTanggal(j.tanggal)}, ${j.jam_mulai}`
                                        }
                                    >
                                        {penuh ? 'Penuh' : 'Pilih'}
                                    </Button>
                                </li>
                            );
                        })}
                    </ul>
                </div>

                <Photo
                    ratio="3/2"
                    src="/images/jadwal/kelas-edukasi.jpg"
                    label="Foto: Kelas Edukasi Anak"
                    alt="Sesi kelas edukasi dan tur terpandu di area kebun hijau Bali Mesari Farm"
                    className="jdw__ph sc__ph"
                />
            </div>
        </Section>
    );
}