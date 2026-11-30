import { useEffect, useMemo, useRef, useState } from 'react';
import usePaketScene from '../hooks/usePaketScene';
import Photo from './Photo';
import Button from './Button';
import Icon from './Icon';
import { PAKET } from '../mock/paket';

/*
 * Bagian paket wisata (T6, T17 & T24):
 * - Split-screen 40% kolom kiri (position: sticky menahan satu frame foto vertikal
 *   aspect-[3/4]) dan 60% kolom kanan (daftar 4 paket bergaris pemisah 1px).
 * - Seluruh gambar paket di-preload (loading="eager" + Image preload) agar pergantian
 *   gambar saat hover, fokus, klik, maupun scroll berlangsung instan tanpa kedip.
 */
function rupiah(nilai) {
    const angka = Number(nilai);
    if (!angka || Number.isNaN(angka) || angka <= 0) return null;

    return `Rp${angka.toLocaleString('id-ID')}`;
}

export default function Paket({ paketList }) {
    const isLive = Array.isArray(paketList);
    const aktif = useMemo(
        () => (isLive ? paketList : PAKET.filter((p) => p.status_aktif)),
        [isLive, paketList],
    );
    const [activeIdx, setActiveIdx] = useState(0);
    const sectionRef = useRef(null);

    usePaketScene(sectionRef, activeIdx, setActiveIdx);

    useEffect(() => {
        if (typeof window === 'undefined' || typeof window.Image !== 'function') return;
        aktif.forEach((p) => {
            if (p.gambar) {
                const img = new window.Image();
                img.src = p.gambar;
            }
        });
    }, [aktif]);

    return (
        <section
            ref={sectionRef}
            id="paket"
            data-8b-section="season"
            className="ui-section paket-sec"
            aria-labelledby="paket-title"
        >
            <div className="ui-section__inner paket__split">
                <div className="paket__frame bench__frame">
                    <div className="paket__deck bench__deck">
                        {aktif.map((p, i) => (
                            <figure
                                className={
                                    i === activeIdx
                                        ? 'paket__slide bench__ph paket__slide--active'
                                        : 'paket__slide bench__ph'
                                }
                                key={p.id_paket}
                                aria-hidden={i !== activeIdx}
                            >
                                <Photo
                                    ratio="3/4"
                                    src={p.gambar}
                                    label={p.foto || `Foto: ${p.nama_paket}`}
                                    alt={p.alt || `${p.nama_paket} di Bali Mesari Farm`}
                                    loading="eager"
                                    decoding="sync"
                                    className="paket__ph"
                                />
                            </figure>
                        ))}
                    </div>
                </div>

                <div className="paket__content">
                    <header className="ui-section__head paket__head bench__head">
                        <p className="ui-section__eyebrow">Pilih kunjunganmu</p>
                        <h2 id="paket-title">Empat paket wisata kebun</h2>
                        <p className="ui-section__intro">
                            {isLive
                                ? 'Setiap paket menyusuri bagian kebun yang berbeda. Semua paket aktif siap dipilih sesuai jadwal sesi.'
                                : 'Setiap paket menyusuri bagian kebun yang berbeda. Harga dan durasi menyusul — semua paket saat ini berstatus aktif.'}
                        </p>
                    </header>

                    <ul className="paket__rows bench__rows">
                        {aktif.map((p, i) => {
                            const harga = rupiah(p.harga);
                            const isActive = i === activeIdx;

                            return (
                                <li
                                    className={isActive ? 'paket__row bench__row paket__row--active' : 'paket__row bench__row'}
                                    key={p.id_paket}
                                    onMouseEnter={() => setActiveIdx(i)}
                                    onFocus={() => setActiveIdx(i)}
                                    onClick={() => setActiveIdx(i)}
                                >
                                    <div className="paket__row-head">
                                        <span className="paket__num" aria-hidden="true">
                                            {String(i + 1).padStart(2, '0')}
                                        </span>
                                        <h3 className="paket__name bench__name">{p.nama_paket}</h3>
                                    </div>

                                    <p className="paket__desc">{p.deskripsi}</p>

                                    <dl className="paket__meta">
                                        <div>
                                            <dt>Durasi</dt>
                                            <dd>{p.durasi || '[ISI]'}</dd>
                                        </div>
                                        <div>
                                            <dt>Kuota</dt>
                                            <dd>{p.kuota || '[ISI]'}</dd>
                                        </div>
                                    </dl>

                                    <div className="paket__row-foot">
                                        <p className="paket__price">{harga || 'Harga menyusul'}</p>
                                        <Button
                                            variant="secondary"
                                            href={`/paket/${p.slug}`}
                                            className="paket__cta"
                                            aria-label={`Lihat detail paket ${p.nama_paket}`}
                                        >
                                            Detail <Icon name="arrow-right" size={16} />
                                        </Button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </div>
        </section>
    );
}
