import { useRef } from 'react';
import useJadwalScene from '../hooks/useJadwalScene';
import Photo from './Photo';
import Button from './Button';
import Icon from './Icon';
import { PAKET } from '../mock/paket';
import { JADWAL } from '../mock/jadwal';

/*
 * Bagian jadwal kunjungan (T7, T19 & T24):
 * - Blok warna aksen penuh (--primary) dengan split 60% kiri (judul editorial,
 *   deskripsi, daftar jadwal/kuota bergaris 1px, tombol kotak tajam) dan 40% kanan
 *   berupa satu foto vertikal tinggi penuh edge-to-edge (h-full w-full object-cover).
 * - Nama hari/bulan ditulis manual (bukan Intl) agar SSR dan browser identik.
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

function cariNamaPaket(jadwal, daftarPaket) {
    if (jadwal.nama_paket) return jadwal.nama_paket;
    const sumber = Array.isArray(daftarPaket) ? daftarPaket : PAKET;
    return sumber.find((p) => p.id_paket === jadwal.id_paket)?.nama_paket || '[ISI]';
}

export default function Jadwal({ jadwalList, paketList }) {
    const sectionRef = useRef(null);
    useJadwalScene(sectionRef);

    const isLive = Array.isArray(jadwalList);
    const items = isLive ? jadwalList : JADWAL;

    return (
        <section
            ref={sectionRef}
            id="jadwal"
            data-8b-section="school"
            className="jdw-sec"
            aria-labelledby="jadwal-title"
        >
            <div className="jdw">
                <div className="jdw__left">
                    <header className="jdw__head">
                        <p className="jdw__eyebrow">Jadwal kunjungan</p>
                        <h2 id="jadwal-title" className="jdw__title" data-8b-motion="lift">
                            Pilih tanggal dan sesi
                        </h2>
                        <p className="jdw__intro">
                            Kunjungan dibagi menjadi dua sesi per hari. Sisa kuota berkurang sesuai jumlah pengunjung
                            yang didaftarkan, jadi satu sesi bisa penuh.
                        </p>
                    </header>

                    {!isLive ? (
                        <p className="jdw__note">
                            Tanggal, jam, dan angka kuota di bawah masih contoh <span className="jdw__tag">[CONTOH]</span> —
                            kuota per sesi menyusul <span className="jdw__tag">[ISI]</span>.
                        </p>
                    ) : null}

                    <ul className="jdw__list">
                        {items.length === 0 ? (
                            <li className="jdw__row">
                                <span>Belum ada jadwal kunjungan mendatang yang tersedia.</span>
                            </li>
                        ) : (
                            items.map((j) => {
                                const penuh = j.sisa_kuota === 0;
                                const paket = cariNamaPaket(j, paketList);
                                const hrefPilih = penuh
                                    ? undefined
                                    : (isLive && j.paket_slug
                                        ? `/reservasi?paket=${encodeURIComponent(j.paket_slug)}&jadwal=${j.id_jadwal}`
                                        : '#alur');

                                return (
                                    <li className={penuh ? 'jdw__row jdw__row--penuh' : 'jdw__row'} key={j.id_jadwal}>
                                        <span className="jdw__line" aria-hidden="true" data-8b-motion="rule" />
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
                                            href={hrefPilih}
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
                            })
                        )}
                    </ul>

                    <div className="jdw__foot">
                        <Button variant="secondary" href="/reservasi" className="jdw__main-cta">
                            Reservasi jadwal kunjungan
                        </Button>
                    </div>
                </div>

                <figure className="jdw__media">
                    <Photo
                        ratio="3/4"
                        src="/images/jadwal/kelas-edukasi.jpg"
                        label="Foto: Kelas Edukasi Anak"
                        alt="Sesi kelas edukasi dan tur terpandu di area kebun hijau Bali Mesari Farm"
                        loading="lazy"
                        decoding="async"
                        className="jdw__ph sc__ph"
                    />
                </figure>
            </div>
        </section>
    );
}
