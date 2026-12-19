import { useRef } from 'react';
import useUlasanScene from '../hooks/useUlasanScene';
import Section from './Section';
import Photo from './Photo';
import Button from './Button';

/*
 * Bagian ulasan (T8, T18 & T24):
 * - Layout split 42% kiri foto lifestyle/hasil kebun candid berukuran tinggi (aspect-[3/4])
 *   dan 58% kanan kartu kutipan ulasan bergaya editorial dengan garis pembatas 1px.
 * - Tanpa avatar/foto profil kecil dan tetap tanpa testimoni palsu (keadaan kosong jujur).
 */
export default function Ulasan({ ulasanList }) {
    const sectionRef = useRef(null);
    useUlasanScene(sectionRef);
    const adaUlasan = Array.isArray(ulasanList) && ulasanList.length > 0;

    return (
        <Section
            ref={sectionRef}
            id="ulasan"
            data-8b-section="notes"
            eyebrow="Ulasan pengunjung"
            title={<>Kata <em>pengunjung</em></>}
            intro="Ulasan hanya ditulis setelah kunjungan selesai, jadi bagian ini terisi sendiri seiring waktu."
            className="uls-sec"
        >
            <div className="uls">
                <figure className="uls__media nt__frame">
                    <Photo
                        ratio="3/4"
                        src="/images/ulasan/suasana-kebun.jpg"
                        label="Foto: Suasana Kebun untuk Ulasan"
                        alt="Suasana daun hijau segar dan hasil kebun pagi di Bali Mesari Farm"
                        loading="lazy"
                        decoding="async"
                        className="uls__ph"
                    />
                </figure>

                <article className="ui-card uls__empty nt__letter">
                    {adaUlasan ? (
                        <>
                            <p className="uls__eyebrow">Ulasan terverifikasi · Pengunjung Bali Mesari Farm</p>
                            <h3 className="uls__title">Cerita dari pengunjung kebun</h3>
                            <ul className="uls__what">
                                {ulasanList.map((item) => (
                                    <li key={item.id}>
                                        <strong>{item.nama}</strong> ({item.paket} · {item.rating}/5★ · {item.tanggal}): &ldquo;{item.komentar}&rdquo;
                                    </li>
                                ))}
                            </ul>
                        </>
                    ) : (
                        <>
                            <p className="uls__eyebrow">Ulasan terverifikasi</p>
                            <h3 className="uls__title">Cerita dari kebun segera hadir</h3>
                            <blockquote className="uls__quote">
                                “Ulasan dari pengunjung yang telah menyelesaikan kunjungan akan tampil di sini.”
                            </blockquote>
                        </>
                    )}
                    <div className="uls__actions">
                        <Button variant="secondary" href="#paket">
                            Lihat paket wisata
                        </Button>
                        <Button variant="secondary" href="/ulasan">
                            Beri ulasan
                        </Button>
                    </div>
                </article>
            </div>
        </Section>
    );
}
