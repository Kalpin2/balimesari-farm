import { useEffect, useMemo, useRef, useState } from 'react';
import useJadwalScene from '../hooks/useJadwalScene';
import Photo from './Photo';
import Button from './Button';
import Icon from './Icon';
import { PAKET } from '../mock/paket';
import { JADWAL } from '../mock/jadwal';

/*
 * Bagian jadwal kunjungan (T7, T19 & T24):
 * - Blok warna aksen penuh (--primary) dengan split 60% kiri (judul editorial,
 *   strip pilih tanggal 5-7 hari aktif, daftar jadwal dikelompokkan per sesi jam)
 *   dan 40% kanan berupa foto vertikal tinggi penuh edge-to-edge.
 * - Nama hari/bulan ditulis manual (bukan Intl) agar SSR dan browser identik.
 */
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function parseIsoDate(iso) {
    return new Date(`${iso}T00:00:00`);
}

function labelTanggal(iso) {
    const d = parseIsoDate(iso);

    return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

function labelTabTanggal(iso) {
    const d = parseIsoDate(iso);

    return {
        hari: HARI_PENDEK[d.getDay()],
        angka: `${d.getDate()} ${BULAN_PENDEK[d.getMonth()]}`,
    };
}

function labelWaktuSesi(jamMulai) {
    const hour = Number.parseInt(String(jamMulai || '').slice(0, 2), 10);
    if (Number.isNaN(hour)) return 'Sesi';
    if (hour < 12) return 'Sesi Pagi';
    if (hour < 15) return 'Sesi Siang';

    return 'Sesi Sore';
}

function cariNamaPaket(jadwal, daftarPaket) {
    if (jadwal.nama_paket) return jadwal.nama_paket;
    const sumber = Array.isArray(daftarPaket) ? daftarPaket : PAKET;

    return sumber.find((p) => p.id_paket === jadwal.id_paket)?.nama_paket || '[ISI]';
}

export default function Jadwal({ jadwalList, paketList, serverTimeWita = null }) {
    const sectionRef = useRef(null);
    useJadwalScene(sectionRef);

    const isLive = Array.isArray(jadwalList);
    const items = useMemo(() => {
        const raw = isLive ? jadwalList : JADWAL;
        const todayWita = isLive ? serverTimeWita?.today : '';
        const nowTimeWita = isLive ? serverTimeWita?.time : '';
        if (!todayWita || !nowTimeWita) return raw;

        return raw.filter((j) => {
            const tgl = String(j?.tanggal || '').slice(0, 10);
            if (tgl < todayWita) return false;
            if (tgl === todayWita) {
                const jam = String(j?.jam_mulai || '');
                const jamFull = jam.length === 5 ? `${jam}:00` : jam;
                return jamFull > nowTimeWita;
            }
            return true;
        });
    }, [isLive, jadwalList, serverTimeWita]);

    const dates = useMemo(() => {
        const seen = new Set();
        const ordered = [];
        for (const item of items) {
            if (item?.tanggal && !seen.has(item.tanggal)) {
                seen.add(item.tanggal);
                ordered.push(item.tanggal);
            }
        }
        ordered.sort();

        return ordered.slice(0, 7);
    }, [items]);

    const [selectedDate, setSelectedDate] = useState(() => dates[0] ?? null);
    const activeDate = selectedDate && dates.includes(selectedDate) ? selectedDate : (dates[0] ?? null);
    const tablistRef = useRef(null);
    const [indicator, setIndicator] = useState({ ready: false, x: 0, w: 0, h: 0, y: 0 });

    useEffect(() => {
        const list = tablistRef.current;
        if (!list) return undefined;

        const syncIndicator = () => {
            const activeTab = list.querySelector('[aria-selected="true"]');
            if (!activeTab) return;
            setIndicator({
                ready: true,
                x: activeTab.offsetLeft,
                y: activeTab.offsetTop,
                w: activeTab.offsetWidth,
                h: activeTab.offsetHeight,
            });
        };

        syncIndicator();
        let ro = null;
        if (typeof ResizeObserver !== 'undefined') {
            ro = new ResizeObserver(syncIndicator);
            ro.observe(list);
        }
        window.addEventListener('resize', syncIndicator, { passive: true });
        return () => {
            if (ro) ro.disconnect();
            window.removeEventListener('resize', syncIndicator);
        };
    }, [activeDate, dates.length]);

    const sessionGroups = useMemo(() => {
        if (!activeDate) return [];
        const forDate = items.filter((j) => j.tanggal === activeDate);
        const map = new Map();

        for (const j of forDate) {
            const key = `${j.jam_mulai}–${j.jam_selesai}`;
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    jamMulai: j.jam_mulai,
                    label: labelWaktuSesi(j.jam_mulai),
                    rows: [],
                });
            }
            map.get(key).rows.push(j);
        }

        const groups = Array.from(map.values()).sort((a, b) =>
            String(a.jamMulai).localeCompare(String(b.jamMulai))
        );

        for (const g of groups) {
            g.rows.sort((a, b) => Number(a.id_paket) - Number(b.id_paket));
        }

        return groups;
    }, [items, activeDate]);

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
                            Pilih tanggal <em>dan sesi</em>
                        </h2>
                        <p className="jdw__intro">
                            Pilih tanggal kunjungan di bawah untuk melihat ketersediaan paket per jam sesi. Sisa kuota
                            berkurang otomatis sesuai jumlah pengunjung yang didaftarkan.
                        </p>
                    </header>

                    {!isLive ? (
                        <p className="jdw__note">
                            Tanggal, jam, dan angka kuota di bawah masih contoh <span className="jdw__tag">[CONTOH]</span> —
                            kuota per sesi menyusul <span className="jdw__tag">[ISI]</span>.
                        </p>
                    ) : null}

                    {dates.length === 0 ? (
                        <ul className="jdw__list">
                            <li className="jdw__row jdw__row--empty">
                                <span className="jdw__line" aria-hidden="true" />
                                <span>Belum ada jadwal kunjungan mendatang yang tersedia.</span>
                            </li>
                        </ul>
                    ) : (
                        <>
                            <div
                                ref={tablistRef}
                                className={`jdw__dates${indicator.ready ? ' jdw__dates--sliding' : ''}`}
                                role="tablist"
                                aria-label="Pilih tanggal kunjungan"
                            >
                                <span
                                    className="jdw__date-indicator"
                                    aria-hidden="true"
                                    style={
                                        indicator.ready
                                            ? {
                                                width: `${indicator.w}px`,
                                                height: `${indicator.h}px`,
                                                transform: `translate3d(${indicator.x}px, ${indicator.y}px, 0)`,
                                                opacity: 1,
                                            }
                                            : { opacity: 0 }
                                    }
                                />
                                {dates.map((iso) => {
                                    const isActive = iso === activeDate;
                                    const { hari, angka } = labelTabTanggal(iso);

                                    return (
                                        <button
                                            key={iso}
                                            type="button"
                                            role="tab"
                                            aria-selected={isActive}
                                            aria-label={labelTanggal(iso)}
                                            className={isActive ? 'jdw__date-tab jdw__date-tab--active' : 'jdw__date-tab'}
                                            onClick={() => setSelectedDate(iso)}
                                        >
                                            <span className="jdw__date-day">{hari}</span>
                                            <span className="jdw__date-num">{angka}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            <p className="jdw__active-label">
                                <time dateTime={activeDate}>{labelTanggal(activeDate)}</time>
                            </p>

                            <div
                                key={activeDate}
                                className="jdw__groups bmf-cross-lift"
                                role="tabpanel"
                                aria-label={`Jadwal ${labelTanggal(activeDate)}`}
                            >
                                {sessionGroups.map((group) => (
                                    <div className="jdw__group" key={group.key}>
                                        <h3 className="jdw__group-head">
                                            <Icon name="clock" size={15} />
                                            <span>{group.label}</span>
                                            <span className="jdw__group-time">{group.key}</span>
                                        </h3>

                                        <ul className="jdw__list">
                                            {group.rows.map((j) => {
                                                const penuh = Number(j.sisa_kuota) <= 0;
                                                const paket = cariNamaPaket(j, paketList);
                                                const hrefPilih = penuh
                                                    ? undefined
                                                    : (isLive && j.paket_slug
                                                        ? `/reservasi?paket=${encodeURIComponent(j.paket_slug)}&jadwal=${j.id_jadwal}`
                                                        : '#alur');

                                                return (
                                                    <li
                                                        className={penuh ? 'jdw__row jdw__row--penuh' : 'jdw__row'}
                                                        key={j.id_jadwal}
                                                    >
                                                        <span className="jdw__line" aria-hidden="true" />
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
                                            })}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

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
