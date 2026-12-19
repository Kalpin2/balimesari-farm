import { useRef } from 'react';
import { usePage } from '@inertiajs/react';
import useJarakScene from '../hooks/useJarakScene';

/*
 * Bagian Metrik / Jarak Lokasi (T18 — bar chart statis + scroll-scrubbed per row):
 * - Diadaptasi dari section `growers` (`scene:miles`) template.
 * - Ruler skala 1px di atas daftar; tiap baris punya garis horizontal 1px (.gr__line)
 *   dan badge nilai kotak tajam 0px (.gr__pin — BUKAN pill).
 * - T18: tiap baris di-scrub individual (scrub: 1, reversibel) di desktop >=1024px.
 */
const MAX_KM = 40;

const LOKASI = [
    {
        nama: 'Kelurahan Kesiman',
        ket: 'Denpasar Timur · Titik kebun Bali Mesari Farm',
        km: 0,
    },
    {
        nama: 'Pantai Sanur',
        ket: 'Denpasar Selatan · ±10 menit berkendara [CONTOH]',
        km: 5,
    },
    {
        nama: 'Pusat Kota Denpasar',
        ket: 'Kawasan Lapangan Puputan · ±15 menit [CONTOH]',
        km: 6,
    },
    {
        nama: 'Pasar Seni Sukawati',
        ket: 'Gianyar · ±20 menit berkendara [CONTOH]',
        km: 11,
    },
    {
        nama: 'Bandara I Gusti Ngurah Rai',
        ket: 'Badung Selatan · ±40 menit berkendara [CONTOH]',
        km: 18,
    },
    {
        nama: 'Pusat Ubud',
        ket: 'Gianyar · ±45 menit berkendara [CONTOH]',
        km: 22,
    },
    {
        nama: 'Kawasan Nusa Dua',
        ket: 'Badung Selatan · ±55 menit berkendara [CONTOH]',
        km: 32,
    },
];

export default function JarakLokasi() {
    const sectionRef = useRef(null);
    const page = usePage();
    const isLive = page?.props?.bmf !== undefined;
    useJarakScene(sectionRef);

    const daftarLokasi = isLive
        ? LOKASI.map((item) => ({
            ...item,
            ket: item.ket.replace(/\s*\[CONTOH\]/g, ''),
        }))
        : LOKASI;

    return (
        <section ref={sectionRef} id="jarak" data-8b-section="growers" className="ui-section jrk" aria-labelledby="jarak-title">
            <div className="ui-section__inner">
                <header className="ui-section__head jrk__head gr__head">
                    <p className="ui-section__eyebrow">Akses &amp; jarak</p>
                    <h2 id="jarak-title" data-8b-motion="lift">Jarak ke <em>Bali Mesari Farm</em></h2>
                    <p className="ui-section__intro">
                        {isLive ? (
                            'Berlokasi di Kelurahan Kesiman, Kecamatan Denpasar Timur, Bali. Estimasi jarak di bawah sebagai gambaran rute dari beberapa titik di Bali selatan dan tengah.'
                        ) : (
                            <>
                                Berlokasi di Kelurahan Kesiman, Kecamatan Denpasar Timur, Bali. Estimasi jarak di bawah{' '}
                                <span className="jrk__tag">[CONTOH]</span> sebagai gambaran rute dari beberapa titik di Bali
                                selatan dan tengah.
                            </>
                        )}
                    </p>
                </header>

                <div className="jrk__scale gr__scale" aria-hidden="true">
                    <span>Dari Kelurahan Kesiman</span>
                    <span className="jrk__marks gr__marks">
                        <span>0</span>
                        <span>10</span>
                        <span>20</span>
                        <span>30</span>
                        <span>{MAX_KM} km</span>
                    </span>
                </div>

                <ol className="jrk__rows gr__rows">
                    {daftarLokasi.map((item) => (
                        <li
                            className="jrk__row gr__row"
                            key={item.nama}
                            style={{
                                '--km': item.km,
                                '--max-km': MAX_KM,
                                '--bar-pct': `${(item.km / MAX_KM) * 100}%`,
                            }}
                        >
                            <div className="jrk__who gr__who">
                                <h3 className="jrk__name">{item.nama}</h3>
                                <p className="jrk__ket">{item.ket}</p>
                            </div>

                            <div className="jrk__track gr__track">
                                <span className="jrk__line gr__line" aria-hidden="true" />
                                <span className="jrk__pin gr__pin">
                                    <data value={item.km}>{item.km} km</data>
                                </span>
                            </div>
                        </li>
                    ))}
                </ol>

                <p className="jrk__note">
                    {isLive ? (
                        'Angka jarak dan waktu tempuh bersifat perkiraan tergantung kondisi lalu lintas.'
                    ) : (
                        <>
                            Angka jarak dan waktu tempuh bersifat perkiraan <span className="jrk__tag">[CONTOH]</span>;
                            koordinat titik patokan dan petunjuk parkir resmi menyusul <span className="jrk__tag">[ISI]</span>.
                        </>
                    )}
                </p>
            </div>
        </section>
    );
}
