import { useMemo, useState } from 'react';
import { Link } from '@inertiajs/react';
import SeoHead from '../Components/SeoHead';
import Navigation from '../Components/Navigation';
import Footer from '../Components/Footer';
import Button from '../Components/Button';
import Photo from '../Components/Photo';
import PAKET from '../mock/paket';

/*
 * H10 + B01 — Publik detail paket (/paket/{slug}).
 * Menggunakan kalender bulanan 7-kolom + kartu sesi per tanggal terpilih (selaras Reservasi Step 2),
 * auto-pilih tanggal terdekat yang memiliki kuota, sinkronisasi batas maks. pengunjung dengan sisa_kuota,
 * serta fallback aman ke resources/js/mock/paket.js pada uji SSR.
 */

export const MIN_JUMLAH = 1;
export const MAKS_JUMLAH = 15;
export const CATATAN_KUOTA = 'Kuota sesi belum ditahan server — keputusan pengelola menyusul.';
const CATATAN_KUOTA_LIVE = 'Sisa kuota sesi akan dikunci secara otomatis saat data reservasi dikirim.';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_CAL = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function cariPaketBySlug(slug) {
    const kunci = String(slug || '').trim().toLowerCase();
    return PAKET.find((p) => p.slug === kunci) || PAKET[0];
}

export function sesiAwal(daftarSesi) {
    if (!Array.isArray(daftarSesi)) return '';
    const pertama = daftarSesi.find((s) => !s.penuh);
    return pertama ? pertama.id : '';
}

export function pilihSesi(daftarSesi, saatIni, targetId) {
    if (!Array.isArray(daftarSesi)) return saatIni;
    const target = daftarSesi.find((s) => s.id === targetId);
    if (!target || target.penuh) return saatIni;
    return target.id;
}

export function ubahJumlah(saatIni, delta, maks = MAKS_JUMLAH) {
    const batas = Number.isInteger(maks) && maks >= MIN_JUMLAH ? maks : MAKS_JUMLAH;
    const nilai = Number(saatIni) + Number(delta);
    if (Number.isNaN(nilai)) return MIN_JUMLAH;
    if (nilai < MIN_JUMLAH) return MIN_JUMLAH;
    if (nilai > batas) return batas;
    return nilai;
}

export function formatHarga(harga) {
    const angka = Number(harga);
    if (!angka || Number.isNaN(angka) || angka <= 0) return 'Harga menyusul';
    return `Rp${angka.toLocaleString('id-ID')}`;
}

export function hitungTotal(harga, jumlah) {
    const angka = Number(harga);
    if (!angka || Number.isNaN(angka) || angka <= 0) return '—';
    const total = angka * Number(jumlah);
    return Number.isNaN(total) || total <= 0 ? '—' : `Rp${total.toLocaleString('id-ID')}`;
}

function formatJam(jam) {
    if (!jam) return '';
    return String(jam).slice(0, 5).replace(':', '.');
}

function labelWaktuSesi(jam) {
    const h = Number(String(jam || '').split(':')[0]);
    if (Number.isNaN(h)) return 'Sesi';
    if (h < 12) return 'Pagi';
    if (h <= 16) return 'Siang';
    return 'Sore';
}

function shiftMonthYm(ym, delta) {
    const [y, m] = String(ym).split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function labelBulanYm(ym) {
    const [y, m] = String(ym).split('-').map(Number);
    return `${BULAN[(m || 1) - 1] || ''} ${y || ''}`.trim();
}

function tanggalPanjang(iso) {
    if (!iso) return '';
    const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

function mapJadwalToSesi(jadwalList) {
    return jadwalList
        .map((j) => {
            const iso = typeof j.tanggal === 'string' ? j.tanggal.slice(0, 10) : '';
            const jamMulai = String(j.jam_mulai || '').slice(0, 5);
            const jamSelesai = String(j.jam_selesai || '').slice(0, 5);
            const kuota = Number(j.kuota ?? j.sisa_kuota ?? 0);
            const sisa = Number(j.sisa_kuota ?? 0);
            return {
                id: String(j.id_jadwal),
                tanggal: iso,
                jamMulai,
                jamSelesai,
                jam: jamSelesai ? `${formatJam(jamMulai)}–${formatJam(jamSelesai)} WITA` : `${formatJam(jamMulai)} WITA`,
                namaSesi: labelWaktuSesi(jamMulai),
                kuota,
                sisa,
                penuh: Boolean(j.penuh) || sisa <= 0,
            };
        })
        .sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.jamMulai.localeCompare(b.jamMulai));
}

export default function PaketDetail({
    slug = 'kebun-anggur',
    paket: paketProp,
    jadwalList,
    jumlahAwal = 1,
    sesiIdAwal,
}) {
    const isLive = Boolean(paketProp);
    const paket = paketProp || cariPaketBySlug(slug);

    const daftarSesi = useMemo(() => {
        if (Array.isArray(jadwalList)) {
            return mapJadwalToSesi(jadwalList);
        }
        return (paket.sesi || PAKET[0].sesi).map((s) => ({
            ...s,
            tanggal: s.tanggal || '',
            namaSesi: s.namaSesi || 'Sesi',
            kuota: s.kuota || Math.max(s.sisa || 0, 10),
        }));
    }, [jadwalList, paket.sesi]);

    const adaKalender = useMemo(() => daftarSesi.some((s) => Boolean(s.tanggal)), [daftarSesi]);

    const petaTanggal = useMemo(() => {
        const map = new Map();
        for (const s of daftarSesi) {
            if (!s.tanggal) continue;
            const prev = map.get(s.tanggal) || {
                sessions: [],
                totalSisa: 0,
                totalKuota: 0,
                adaKuota: false,
            };
            prev.sessions.push(s);
            prev.totalSisa += Math.max(0, Number(s.sisa) || 0);
            prev.totalKuota += Math.max(0, Number(s.kuota) || 0);
            if (!s.penuh) prev.adaKuota = true;
            map.set(s.tanggal, prev);
        }
        return map;
    }, [daftarSesi]);

    const daftarTanggal = useMemo(() => Array.from(petaTanggal.keys()).sort(), [petaTanggal]);

    const defaultSesi = sesiIdAwal && daftarSesi.some((s) => s.id === sesiIdAwal && !s.penuh)
        ? sesiIdAwal
        : sesiAwal(daftarSesi);

    const defaultTanggal = useMemo(() => {
        const found = daftarSesi.find((s) => s.id === defaultSesi && s.tanggal);
        if (found) return found.tanggal;
        const firstAvail = daftarTanggal.find((iso) => petaTanggal.get(iso)?.adaKuota);
        return firstAvail || daftarTanggal[0] || '';
    }, [daftarSesi, defaultSesi, daftarTanggal, petaTanggal]);

    const [sesiAktif, setSesiAktif] = useState(defaultSesi);
    const [tanggalTerpilih, setTanggalTerpilih] = useState(defaultTanggal);
    const [bulanKalender, setBulanKalender] = useState(() => (defaultTanggal ? defaultTanggal.slice(0, 7) : ''));

    const tanggalAktif = tanggalTerpilih && petaTanggal.has(tanggalTerpilih) ? tanggalTerpilih : defaultTanggal;
    const bulanAktif = bulanKalender || (tanggalAktif ? tanggalAktif.slice(0, 7) : '');
    const bulanMinimal = daftarTanggal[0] ? daftarTanggal[0].slice(0, 7) : bulanAktif;
    const bisaBulanSebelumnya = Boolean(bulanAktif && bulanMinimal && bulanAktif > bulanMinimal);

    const { calLeadingBlanks, calDaysCount } = useMemo(() => {
        if (!bulanAktif) return { calLeadingBlanks: 0, calDaysCount: 0 };
        const [y, m] = bulanAktif.split('-').map(Number);
        const firstDay = new Date(y, m - 1, 1);
        const daysInMonth = new Date(y, m, 0).getDate();
        const leading = (firstDay.getDay() + 6) % 7; // Senin = 0
        return { calLeadingBlanks: leading, calDaysCount: daysInMonth };
    }, [bulanAktif]);

    const sesiTanggalAktif = useMemo(() => {
        if (!adaKalender) return daftarSesi;
        if (!tanggalAktif) return [];
        return petaTanggal.get(tanggalAktif)?.sessions || [];
    }, [adaKalender, daftarSesi, tanggalAktif, petaTanggal]);

    const daftarParagraf = Array.isArray(paket.deskripsiDetail) && paket.deskripsiDetail.length > 0
        ? paket.deskripsiDetail
        : [paket.deskripsi];
    const daftarAktivitas = paket.aktivitas || PAKET[0].aktivitas;
    const batasMaks = paket.batasMaks || MAKS_JUMLAH;

    const sesiObj = daftarSesi.find((s) => s.id === sesiAktif && !s.penuh) || null;
    const maksDinamis = sesiObj && Number.isFinite(sesiObj.sisa) && sesiObj.sisa > 0
        ? Math.min(batasMaks, sesiObj.sisa)
        : batasMaks;
    const [jumlah, setJumlah] = useState(() => ubahJumlah(jumlahAwal, 0, maksDinamis));

    const labelBreadcrumb = paket.breadcrumb || paket.nama_paket;
    const labelHarga = formatHarga(paket.harga);
    const labelTotal = hitungTotal(paket.harga, jumlah);

    function handlePilihSesi(targetId) {
        const nextId = pilihSesi(daftarSesi, sesiAktif, targetId);
        setSesiAktif(nextId);
        const nextSesi = daftarSesi.find((s) => s.id === nextId && !s.penuh);
        if (nextSesi && Number.isFinite(nextSesi.sisa) && nextSesi.sisa > 0) {
            const batasBaru = Math.min(batasMaks, nextSesi.sisa);
            setJumlah((n) => (n > batasBaru ? batasBaru : n));
        }
    }

    function handlePilihTanggal(iso) {
        setTanggalTerpilih(iso);
        setBulanKalender(iso.slice(0, 7));
        const sessions = petaTanggal.get(iso)?.sessions || [];
        const pertama = sessions.find((s) => !s.penuh);
        if (pertama) {
            handlePilihSesi(pertama.id);
        }
    }

    const reservasiHref = isLive
        ? `/reservasi?paket=${encodeURIComponent(paket.slug)}${sesiAktif ? `&jadwal=${encodeURIComponent(sesiAktif)}` : ''}&jumlah=${jumlah}`
        : '/reservasi';

    return (
        <>
            <SeoHead title={`${paket.nama_paket} — Paket Wisata Bali Mesari Farm`} />
            <Navigation />
            <main id="main" className="pdt">
                <div className="pdt__inner">
                    <header className="pdt__head">
                        <nav className="pdt__crumb" aria-label="Breadcrumb">
                            <Link href="/#paket">Paket wisata</Link>
                            <span aria-hidden="true">/</span>
                            <span>{labelBreadcrumb}</span>
                        </nav>
                        <h1 className="pdt__judul">{paket.nama_paket}</h1>
                        <p className="pdt__meta">{paket.meta || PAKET[0].meta}</p>
                    </header>

                    <div className="pdt__grid">
                        <article className="pdt__konten">
                            <figure className="pdt__media" aria-label={paket.foto || paket.nama_paket}>
                                {paket.gambar ? (
                                    <Photo
                                        ratio="3/2"
                                        src={paket.gambar}
                                        label={paket.foto || paket.nama_paket}
                                        alt={paket.alt || `${paket.nama_paket} di Bali Mesari Farm`}
                                        loading="eager"
                                        decoding="async"
                                        fetchPriority="high"
                                        className="pdt__media-img"
                                    />
                                ) : (
                                    <div className="pdt__media-box" aria-hidden="true" />
                                )}
                                <figcaption className="pdt__media-cap">
                                    {paket.gambarCap || PAKET[0].gambarCap}
                                </figcaption>
                            </figure>

                            <section className="pdt__blok" aria-labelledby="pdt-tentang">
                                <h2 id="pdt-tentang" className="pdt__label">
                                    Tentang paket
                                </h2>
                                <div className="pdt__paragraf">
                                    {daftarParagraf.map((teks, idx) => (
                                        <p key={idx} className="pdt__teks">
                                            {teks}
                                        </p>
                                    ))}
                                </div>
                            </section>

                            <section className="pdt__blok" aria-labelledby="pdt-aktivitas">
                                <h2 id="pdt-aktivitas" className="pdt__label">
                                    Aktivitas di kebun
                                </h2>
                                <ol className="pdt__akt-list">
                                    {daftarAktivitas.map((item) => (
                                        <li key={item.nomor} className="pdt__akt-item">
                                            <span className="pdt__akt-num">{item.nomor}</span>
                                            <span className="pdt__akt-teks">{item.teks}</span>
                                        </li>
                                    ))}
                                </ol>
                                {paket.aktivitasCatatan ? (
                                    <p className="pdt__akt-note">{paket.aktivitasCatatan}</p>
                                ) : null}
                            </section>
                        </article>

                        <aside className="pdt__pesan" aria-label="Ringkasan pemesanan paket">
                            <div className="pdt__harga-blok">
                                <p className="pdt__harga">{labelHarga}</p>
                                <p className="pdt__unit">per orang</p>
                            </div>

                            <div className="pdt__sesi-blok">
                                <p className="pdt__label" id="pdt-pilih-sesi">
                                    Pilih tanggal &amp; sesi
                                </p>

                                {daftarSesi.length === 0 ? (
                                    <p className="pdt__catatan-cta">Belum ada sesi mendatang untuk paket ini.</p>
                                ) : (
                                    <>
                                        {adaKalender && bulanAktif ? (
                                            <div className="rsv__cal" role="group" aria-label="Kalender tanggal kunjungan">
                                                <div className="rsv__cal-bar">
                                                    <button
                                                        type="button"
                                                        className="rsv__cal-nav"
                                                        aria-label="Bulan sebelumnya"
                                                        disabled={!bisaBulanSebelumnya}
                                                        onClick={() => {
                                                            if (bisaBulanSebelumnya) {
                                                                setBulanKalender(shiftMonthYm(bulanAktif, -1));
                                                            }
                                                        }}
                                                    >
                                                        ‹
                                                    </button>
                                                    <span className="rsv__cal-month">{labelBulanYm(bulanAktif)}</span>
                                                    <button
                                                        type="button"
                                                        className="rsv__cal-nav"
                                                        aria-label="Bulan berikutnya"
                                                        onClick={() => setBulanKalender(shiftMonthYm(bulanAktif, 1))}
                                                    >
                                                        ›
                                                    </button>
                                                </div>

                                                <div className="rsv__cal-weekdays" aria-hidden="true">
                                                    {HARI_CAL.map((h) => (
                                                        <span key={h} className="rsv__cal-wd">{h}</span>
                                                    ))}
                                                </div>

                                                <div key={bulanAktif} className="rsv__cal-grid bmf-cross-lift">
                                                    {Array.from({ length: calLeadingBlanks }, (_, idx) => (
                                                        <span key={`blank-${idx}`} className="rsv__cal-blank" aria-hidden="true" />
                                                    ))}

                                                    {Array.from({ length: calDaysCount }, (_, idx) => {
                                                        const dayNum = idx + 1;
                                                        const iso = `${bulanAktif}-${String(dayNum).padStart(2, '0')}`;
                                                        const info = petaTanggal.get(iso);
                                                        const hasSession = Boolean(info);
                                                        const isAvail = Boolean(info?.adaKuota);
                                                        const isFull = hasSession && !info.adaKuota;
                                                        const ratioUsed = info && info.totalKuota > 0
                                                            ? (info.totalKuota - info.totalSisa) / info.totalKuota
                                                            : 0;
                                                        const isAlmost = isAvail && ratioUsed >= 0.7;
                                                        const isSelected = iso === tanggalAktif;

                                                        return (
                                                            <button
                                                                key={iso}
                                                                type="button"
                                                                disabled={!isAvail}
                                                                aria-pressed={isSelected}
                                                                aria-label={`${dayNum} ${labelBulanYm(bulanAktif)}${isAvail ? `, sisa ${info.totalSisa} kursi` : isFull ? ', penuh' : ', tidak tersedia'}`}
                                                                className={`rsv__cal-day${isSelected ? ' rsv__cal-day--on' : ''}${isAvail ? ' rsv__cal-day--avail' : ''}${isAlmost ? ' rsv__cal-day--almost' : ''}${isFull ? ' rsv__cal-day--full' : ''}`}
                                                                onClick={() => handlePilihTanggal(iso)}
                                                            >
                                                                <span className="rsv__cal-num">{dayNum}</span>
                                                                <span
                                                                    className={`rsv__cal-dot${isAvail ? (isAlmost ? ' rsv__cal-dot--warn' : '') : isFull ? ' rsv__cal-dot--full' : ' rsv__cal-dot--off'}`}
                                                                    aria-hidden="true"
                                                                />
                                                            </button>
                                                        );
                                                    })}
                                                </div>

                                                <div className="rsv__cal-legend" aria-hidden="true">
                                                    <span><i className="rsv__cal-dot" /> Tersedia</span>
                                                    <span><i className="rsv__cal-dot rsv__cal-dot--warn" /> Hampir penuh</span>
                                                    <span><i className="rsv__cal-dot rsv__cal-dot--full" /> Penuh</span>
                                                </div>
                                            </div>
                                        ) : null}

                                        {adaKalender && tanggalAktif ? (
                                            <p className="pdt__sesi-date-label">
                                                Sesi · {tanggalPanjang(tanggalAktif)}
                                            </p>
                                        ) : null}

                                        <div key={tanggalAktif || 'all'} className="rsv__sesi-grid bmf-cross-lift" role="group" aria-labelledby="pdt-pilih-sesi">
                                            {sesiTanggalAktif.map((s) => {
                                                const aktif = sesiAktif === s.id && !s.penuh;
                                                return (
                                                    <button
                                                        key={s.id}
                                                        type="button"
                                                        className={`rsv__sesi-card${aktif ? ' rsv__sesi-card--on' : ''}${s.penuh ? ' rsv__sesi-card--penuh' : ''}`}
                                                        disabled={s.penuh}
                                                        aria-disabled={s.penuh || undefined}
                                                        aria-pressed={!s.penuh ? aktif : undefined}
                                                        onClick={() => handlePilihSesi(s.id)}
                                                    >
                                                        <span className="rsv__sesi-card-top">
                                                            <span className="rsv__sesi-card-nama">{s.namaSesi}</span>
                                                            {s.penuh ? (
                                                                <span className="rsv__sesi-penuh">Penuh</span>
                                                            ) : (
                                                                <span className="rsv__sesi-sisa">Sisa {s.sisa}</span>
                                                            )}
                                                        </span>
                                                        <span className="rsv__sesi-card-jam">{s.jam}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </>
                                )}
                            </div>

                            <div className="pdt__jumlah-blok">
                                <div className="pdt__jumlah-head">
                                    <p className="pdt__label" id="pdt-jumlah-label">
                                        Jumlah pengunjung
                                    </p>
                                    <span className="pdt__maks">maks. {maksDinamis}</span>
                                </div>
                                <div className="pdt__stepper" role="group" aria-labelledby="pdt-jumlah-label">
                                    <button
                                        type="button"
                                        className="pdt__step-btn"
                                        aria-label="Kurangi jumlah pengunjung"
                                        disabled={jumlah <= MIN_JUMLAH}
                                        onClick={() => setJumlah((n) => ubahJumlah(n, -1, maksDinamis))}
                                    >
                                        −
                                    </button>
                                    <span className="pdt__step-val" aria-live="polite">
                                        {jumlah}
                                    </span>
                                    <button
                                        type="button"
                                        className="pdt__step-btn"
                                        aria-label="Tambah jumlah pengunjung"
                                        disabled={jumlah >= maksDinamis}
                                        onClick={() => setJumlah((n) => ubahJumlah(n, 1, maksDinamis))}
                                    >
                                        +
                                    </button>
                                </div>
                            </div>

                            <div className="pdt__total-row">
                                <span className="pdt__label">Total biaya</span>
                                <span className="pdt__total-val">{labelTotal}</span>
                            </div>

                            <Button
                                variant="primary"
                                disabled={isLive && !sesiAktif}
                                href={reservasiHref}
                                className="pdt__cta"
                            >
                                {isLive && !sesiAktif
                                    ? (daftarSesi.length === 0 ? 'Sesi belum tersedia' : 'Semua sesi penuh')
                                    : 'Lanjut isi data ↗'}
                            </Button>

                            <p className="pdt__catatan-cta">{isLive ? CATATAN_KUOTA_LIVE : CATATAN_KUOTA}</p>
                        </aside>
                    </div>

                    {!isLive ? (
                        <p className="pdt__catatan">
                            [CONTOH] Halaman ini memakai data dummy di resources/js/mock/paket.js — foto, jadwal sesi, dan sisa kuota masih contoh prototipe.
                        </p>
                    ) : null}
                </div>

                <div className="pdt__mobile-bar" role="region" aria-label="Aksi cepat pemesanan">
                    <div className="pdt__mobile-bar-info">
                        <span className="pdt__mobile-bar-label">Total ({jumlah} org)</span>
                        <span className="pdt__mobile-bar-val">{labelTotal}</span>
                    </div>
                    <Button
                        variant="primary"
                        disabled={isLive && !sesiAktif}
                        href={reservasiHref}
                        className="pdt__mobile-bar-cta"
                    >
                        {isLive && !sesiAktif
                            ? (daftarSesi.length === 0 ? 'Belum tersedia' : 'Sesi penuh')
                            : 'Lanjut isi data ↗'}
                    </Button>
                </div>
            </main>
            <Footer />
        </>
    );
}
