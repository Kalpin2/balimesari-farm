import { useState } from 'react';
import { Link } from '@inertiajs/react';
import SeoHead from '../Components/SeoHead';
import Navigation from '../Components/Navigation';
import Footer from '../Components/Footer';
import Button from '../Components/Button';
import Photo from '../Components/Photo';
import PAKET from '../mock/paket';

/*
 * H10 + B01 — Publik detail paket (/paket/{slug}).
 * Memakai props real paket & jadwalList dari server saat tersedia,
 * serta fallback ke resources/js/mock/paket.js pada uji SSR.
 */

export const MIN_JUMLAH = 1;
export const MAKS_JUMLAH = 15;
export const CATATAN_KUOTA = 'Kuota sesi belum ditahan server — keputusan pengelola menyusul.';
const CATATAN_KUOTA_LIVE = 'Sisa kuota sesi akan dikunci secara otomatis saat data reservasi dikirim.';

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

function mapJadwalToSesi(jadwalList) {
    return jadwalList.map((j) => {
        const tanggalRingkas = typeof j.tanggal === 'string' && j.tanggal.length >= 10
            ? `${j.tanggal.slice(8, 10)}/${j.tanggal.slice(5, 7)}`
            : '';

        return {
            id: String(j.id_jadwal),
            jam: tanggalRingkas ? `${j.jam_mulai} · ${tanggalRingkas}` : j.jam_mulai,
            sisa: Number(j.sisa_kuota),
            penuh: Boolean(j.penuh) || Number(j.sisa_kuota) <= 0,
        };
    });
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
    const daftarSesi = Array.isArray(jadwalList)
        ? mapJadwalToSesi(jadwalList)
        : (paket.sesi || PAKET[0].sesi);
    const daftarParagraf = Array.isArray(paket.deskripsiDetail) && paket.deskripsiDetail.length > 0
        ? paket.deskripsiDetail
        : [paket.deskripsi];
    const daftarAktivitas = paket.aktivitas || PAKET[0].aktivitas;
    const batasMaks = paket.batasMaks || MAKS_JUMLAH;
    const defaultSesi = sesiIdAwal && daftarSesi.some((s) => s.id === sesiIdAwal && !s.penuh)
        ? sesiIdAwal
        : sesiAwal(daftarSesi);

    const [sesiAktif, setSesiAktif] = useState(defaultSesi);
    const sesiObj = daftarSesi.find((s) => s.id === sesiAktif && !s.penuh) || null;
    const maksDinamis = sesiObj && Number.isFinite(sesiObj.sisa) && sesiObj.sisa > 0
        ? Math.min(batasMaks, sesiObj.sisa)
        : batasMaks;
    const [jumlah, setJumlah] = useState(() => ubahJumlah(jumlahAwal, 0, maksDinamis));

    const labelBreadcrumb = paket.breadcrumb || paket.nama_paket.toUpperCase();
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

    return (
        <>
            <SeoHead title={`${paket.nama_paket} — Paket Wisata Bali Mesari Farm`} />
            <Navigation />
            <main id="main" className="pdt">
                <div className="pdt__inner">
                    <header className="pdt__head">
                        <nav className="pdt__crumb" aria-label="Breadcrumb">
                            <Link href="/#paket">PAKET</Link>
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
                                    TENTANG PAKET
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
                                    AKTIVITAS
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
                                    PILIH SESI
                                </p>
                                {daftarSesi.length === 0 ? (
                                    <p className="pdt__catatan-cta">Belum ada sesi mendatang untuk paket ini.</p>
                                ) : (
                                    <div className="pdt__sesi-grid" role="group" aria-labelledby="pdt-pilih-sesi">
                                        {daftarSesi.map((s) => {
                                            const aktif = sesiAktif === s.id && !s.penuh;
                                            const cls = [
                                                'pdt__chip',
                                                aktif ? 'pdt__chip--aktif' : '',
                                                s.penuh ? 'pdt__chip--penuh' : '',
                                            ].filter(Boolean).join(' ');

                                            return (
                                                <button
                                                    key={s.id}
                                                    type="button"
                                                    className={cls}
                                                    disabled={s.penuh}
                                                    aria-disabled={s.penuh || undefined}
                                                    aria-pressed={!s.penuh ? aktif : undefined}
                                                    onClick={() => handlePilihSesi(s.id)}
                                                >
                                                    <span className="pdt__chip-jam">{s.jam}</span>
                                                    <span className="pdt__chip-sisa">
                                                        {s.penuh ? 'penuh' : `sisa ${s.sisa}`}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="pdt__jumlah-blok">
                                <div className="pdt__jumlah-head">
                                    <p className="pdt__label" id="pdt-jumlah-label">
                                        JUMLAH PENGUNJUNG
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
                                <span className="pdt__label">TOTAL</span>
                                <span className="pdt__total-val">{labelTotal}</span>
                            </div>

                            <Button
                                variant="primary"
                                disabled={isLive && !sesiAktif}
                                href={
                                    isLive
                                        ? `/reservasi?paket=${encodeURIComponent(paket.slug)}${sesiAktif ? `&jadwal=${encodeURIComponent(sesiAktif)}` : ''}&jumlah=${jumlah}`
                                        : '/reservasi'
                                }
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
                        href={
                            isLive
                                ? `/reservasi?paket=${encodeURIComponent(paket.slug)}${sesiAktif ? `&jadwal=${encodeURIComponent(sesiAktif)}` : ''}&jumlah=${jumlah}`
                                : '/reservasi'
                        }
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
