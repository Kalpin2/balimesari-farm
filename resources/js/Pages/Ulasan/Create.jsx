import { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import SeoHead from '../../Components/SeoHead';
import Navigation from '../../Components/Navigation';
import Footer from '../../Components/Footer';
import Button from '../../Components/Button';
import FormField from '../../Components/FormField';
import Icon from '../../Components/Icon';
import TIKET from '../../mock/tiket';

/*
 * H13 + B08 — Halaman publik Form Ulasan (/ulasan).
 * Saat dijalankan lewat Laravel/Inertia (isLive), mewajibkan pencocokan nomor tiket /
 * kode booking + email serta status tiket "digunakan" sebelum mengirim ulasan.
 * Tanpa props server (uji SSR), fallback aman ke data dummy prototipe.
 */
export const CONTOH_TIKET_ULASAN = [
    {
        nomor_tiket: 'TKT-CONTOH-002',
        kode_booking: 'BMF-002',
        pemesan: 'Pengunjung Contoh 2',
        paket: 'Wisata Anggur',
        tanggal: 'Minggu, 6 Desember 2026',
        status: 'digunakan',
    },
    {
        nomor_tiket: TIKET[0]?.nomor_tiket || 'TKT-CONTOH-003',
        kode_booking: 'BMF-003',
        pemesan: 'Pengunjung Contoh 3',
        paket: 'Wisata Sayur',
        tanggal: 'Minggu, 6 Desember 2026',
        status: TIKET[0]?.status || 'aktif',
    },
    {
        nomor_tiket: 'TKT-CONTOH-004',
        kode_booking: 'BMF-004',
        pemesan: 'Pengunjung Contoh 4',
        paket: 'Wisata Kambing',
        tanggal: 'Sabtu, 12 Desember 2026',
        status: 'batal',
    },
];

const LABEL_RATING = [
    '1 — Sangat kurang',
    '2 — Kurang',
    '3 — Cukup',
    '4 — Baik',
    '5 — Sangat memuaskan',
];

export function bolehBeriUlasan(tiket) {
    return Boolean(tiket && tiket.status === 'digunakan');
}

export function cariTiketUlasan(nomor) {
    const target = String(nomor || '').trim().toUpperCase();
    if (!target) return null;
    return (
        CONTOH_TIKET_ULASAN.find(
            (t) =>
                t.nomor_tiket.toUpperCase() === target ||
                t.kode_booking.toUpperCase() === target
        ) || null
    );
}

export function validasiUlasan(rating, komentar) {
    const r = Number(rating);
    const teks = String(komentar || '').trim();
    const galat = {};

    if (!Number.isInteger(r) || r < 1 || r > 5) {
        galat.rating = 'Pilih penilaian 1 sampai 5 bintang terlebih dahulu.';
    }
    if (!teks) {
        galat.komentar = 'Komentar ulasan belum diisi.';
    } else if (teks.length < 10) {
        galat.komentar = 'Tulis komentar minimal 10 karakter agar ulasan lebih jelas.';
    }

    return {
        ok: Object.keys(galat).length === 0,
        galat,
    };
}

export function labelStatusTiket(status) {
    if (status === 'digunakan') return 'DIGUNAKAN';
    if (status === 'aktif') return 'AKTIF';
    if (status === 'batal') return 'BATAL';
    return '[ISI]';
}

export default function Create({
    nomorAwal = 'TKT-CONTOH-002',
    isLive = false,
    initialKode = '',
    initialEmail = '',
    tiketVerif = null,
    sudahDiulas = false,
    lookupError = null,
}) {
    const page = usePage();
    const serverErrors = page?.props?.errors || {};
    const flashSuccess = page?.props?.flash?.success;
    const demo = page?.props?.demo;

    const [inputNomor, setInputNomor] = useState(
        isLive ? (initialKode || (demo?.enabled ? (demo.ulasanKode || 'BMF-003') : '')) : nomorAwal
    );
    const [inputEmail, setInputEmail] = useState(
        isLive ? (initialEmail || (demo?.enabled ? (demo.ulasanEmail || 'putu.demo@balimesarifarm.test') : '')) : ''
    );
    const [tiketAktifLokal, setTiketAktifLokal] = useState(() => (isLive ? null : cariTiketUlasan(nomorAwal)));
    const [galatCari, setGalatCari] = useState(null);

    const [rating, setRating] = useState(demo?.enabled ? (demo.ulasanRating || 5) : 0);
    const [komentar, setKomentar] = useState(demo?.enabled ? (demo.ulasanKomentar || '') : '');
    const [galatForm, setGalatForm] = useState({});
    const [terkirimLokal, setTerkirimLokal] = useState(null);
    const [mengirim, setMengirim] = useState(false);

    const tiketAktif = isLive ? tiketVerif : tiketAktifLokal;
    const terkirim = isLive ? null : terkirimLokal;

    function pilihSimulasi(nomor) {
        if (isLive) return;
        setInputNomor(nomor);
        setTiketAktifLokal(cariTiketUlasan(nomor));
        setGalatCari(null);
        setRating(0);
        setKomentar('');
        setGalatForm({});
        setTerkirimLokal(null);
    }

    function cekNomor(e) {
        e.preventDefault();
        if (isLive) {
            if (!inputNomor.trim() || !inputEmail.trim()) {
                setGalatCari('Masukkan nomor tiket/kode booking dan email pemesan.');
                return;
            }
            setGalatCari(null);
            router.post(
                '/ulasan/verifikasi',
                { kode: inputNomor.trim(), email: inputEmail.trim() },
                { preserveScroll: true }
            );
            return;
        }

        const ketemu = cariTiketUlasan(inputNomor);
        setTiketAktifLokal(ketemu);
        setTerkirimLokal(null);
        setGalatForm({});
        setGalatCari(
            ketemu
                ? null
                : 'Nomor tiket tidak ditemukan pada data contoh. Coba TKT-CONTOH-002, TKT-CONTOH-003, atau TKT-CONTOH-004.'
        );
    }

    function kirimUlasan(e) {
        e.preventDefault();
        const cek = validasiUlasan(rating, komentar);
        if (!cek.ok) {
            setGalatForm(cek.galat);
            return;
        }

        if (!isLive) {
            setGalatForm({});
            setTerkirimLokal({
                nomor_tiket: tiketAktif.nomor_tiket,
                rating,
                komentar: komentar.trim(),
            });
            return;
        }

        if (mengirim) return;
        setGalatForm({});

        router.visit('/ulasan', {
            method: 'post',
            data: {
                kode: tiketAktif.nomor_tiket || inputNomor,
                email: inputEmail,
                rating,
                komentar: komentar.trim(),
            },
            preserveScroll: true,
            onStart: () => setMengirim(true),
            onFinish: () => setMengirim(false),
        });
    }

    const bisaUlas = bolehBeriUlasan(tiketAktif) && !(isLive && sudahDiulas);
    const errorPencarian = galatCari || lookupError || serverErrors.kode;

    return (
        <>
            <SeoHead title="Beri Ulasan Kunjungan — Bali Mesari Farm" preferPropTitle />
            <Navigation />

            <main id="main" className="ulsn">
                <div className="ulsn__inner">
                    <nav className="ulsn__crumb" aria-label="Breadcrumb">
                        <Link href="/">Beranda</Link>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page">Beri ulasan</span>
                    </nav>

                    <header className="ulsn__head">
                        <p className="ulsn__eyebrow">Ulasan Pengunjung</p>
                        <h1 className="ulsn__judul">Beri ulasan <em>kunjungan</em></h1>
                        <p className="ulsn__intro">
                            Ulasan hanya dapat ditulis setelah kunjungan selesai dan e-tiket berstatus{' '}
                            <strong>digunakan</strong>.
                        </p>
                        {!isLive ? (
                            <p className="ulsn__note">
                                [CONTOH] Halaman ini mode prototipe memakai data tiket dummy — ulasan yang dikirim tidak
                                disimpan ke basis data.
                            </p>
                        ) : flashSuccess ? (
                            <p className="ulsn__note" role="status">{flashSuccess}</p>
                        ) : null}
                    </header>

                    <section className="ulsn__cek" aria-labelledby="ulsn-cek-judul">
                        <h2 id="ulsn-cek-judul" className="ulsn__label">
                            {isLive ? 'Verifikasi nomor e-tiket & email' : 'Verifikasi nomor e-tiket [CONTOH]'}
                        </h2>

                        <form className={`ulsn__cek-form${isLive ? ' ulsn__cek-form--live' : ''}`} onSubmit={cekNomor} noValidate>
                            <FormField
                                id="ulsn-nomor"
                                name="nomor_tiket"
                                label="Kode booking / e-tiket"
                                value={inputNomor}
                                onChange={(e) => setInputNomor(e.target.value)}
                                placeholder={isLive ? 'BMF48291736' : 'TKT-CONTOH-002'}
                                hint={
                                    isLive
                                        ? 'Masukkan kode booking/e-tiket Anda (kode lama tetap didukung).'
                                        : 'Contoh: TKT-CONTOH-002 (digunakan), TKT-CONTOH-003 (aktif), TKT-CONTOH-004 (batal).'
                                }
                                error={errorPencarian}
                                autoComplete="off"
                                autoCapitalize="characters"
                                spellCheck={false}
                            />
                            {isLive ? (
                                <FormField
                                    id="ulsn-email"
                                    name="email"
                                    type="email"
                                    label="Email pemesan"
                                    value={inputEmail}
                                    onChange={(e) => setInputEmail(e.target.value)}
                                    placeholder="nama@email.com"
                                    error={serverErrors.email}
                                    autoComplete="email"
                                />
                            ) : null}
                            <div className="ulsn__cek-aksi">
                                <Button type="submit" variant="secondary">
                                    Periksa tiket
                                </Button>
                            </div>
                        </form>

                        {!isLive ? (
                            <div className="ulsn__simulasi" role="group" aria-label="Pilih tiket contoh berdasarkan status">
                                <span className="ulsn__sim-label">Coba status contoh:</span>
                                {CONTOH_TIKET_ULASAN.map((item) => {
                                    const aktif = tiketAktif?.nomor_tiket === item.nomor_tiket;
                                    return (
                                        <button
                                            key={item.nomor_tiket}
                                            type="button"
                                            className={`ulsn__chip${aktif ? ' ulsn__chip--on' : ''}`}
                                            aria-pressed={aktif}
                                            onClick={() => pilihSimulasi(item.nomor_tiket)}
                                        >
                                            {`${item.nomor_tiket} (${item.status})`}
                                        </button>
                                    );
                                })}
                            </div>
                        ) : null}
                    </section>

                    {tiketAktif ? (
                        <section className="ulsn__panel" aria-labelledby="ulsn-panel-judul">
                            <div className="ulsn__tiket-bar">
                                <div>
                                    <p className="ulsn__label">Ringkasan tiket</p>
                                    <p className="ulsn__tiket-nomor">{isLive ? (tiketAktif.kode_booking || tiketAktif.nomor_tiket) : tiketAktif.nomor_tiket}</p>
                                    <p className="ulsn__tiket-meta">
                                        {`${tiketAktif.pemesan} · ${tiketAktif.paket} · ${tiketAktif.tanggal}`}
                                    </p>
                                </div>
                                <span className={`ulsn__badge ulsn__badge--${tiketAktif.status}`}>
                                    <Icon
                                        name={
                                            tiketAktif.status === 'digunakan'
                                                ? 'check'
                                                : tiketAktif.status === 'batal'
                                                  ? 'alert'
                                                  : 'ticket'
                                        }
                                        size={14}
                                    />
                                    {labelStatusTiket(tiketAktif.status)}
                                </span>
                            </div>

                            {bisaUlas ? (
                                terkirim ? (
                                    <div className="ulsn__sukses" role="status">
                                        <h2 id="ulsn-panel-judul" className="ulsn__sukses-judul">
                                            <Icon name="check" size={18} />
                                            Prototipe: ulasan tidak disimpan
                                        </h2>
                                        <p className="ulsn__sukses-teks">
                                            Terima kasih. Pada tahap backend nanti, ulasan untuk tiket{' '}
                                            <strong>{terkirim.nomor_tiket}</strong> akan tersimpan dan tampil setelah
                                            moderasi pengelola.
                                        </p>
                                        <dl className="ulsn__ringkas">
                                            <div>
                                                <dt>Penilaian</dt>
                                                <dd>{`${terkirim.rating} dari 5 bintang (${LABEL_RATING[terkirim.rating - 1]})`}</dd>
                                            </div>
                                            <div>
                                                <dt>Komentar</dt>
                                                <dd>{terkirim.komentar}</dd>
                                            </div>
                                        </dl>
                                        <div className="ulsn__aksi">
                                            <Button
                                                variant="secondary"
                                                type="button"
                                                onClick={() => {
                                                    setTerkirimLokal(null);
                                                    setRating(0);
                                                    setKomentar('');
                                                }}
                                            >
                                                Tulis ulang contoh
                                            </Button>
                                            <Button variant="secondary" href="/">
                                                Kembali ke beranda
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <form className="ulsn__form" onSubmit={kirimUlasan} noValidate>
                                        <h2 id="ulsn-panel-judul" className="ulsn__form-judul">
                                            Tulis ulasan kunjungan Anda
                                        </h2>

                                        <fieldset className="ulsn__rating-set">
                                            <legend className="ui-field__label">
                                                Penilaian bintang <span aria-hidden="true">*</span>
                                            </legend>
                                            <div
                                                className="ulsn__stars"
                                                role="radiogroup"
                                                aria-label="Penilaian 1 sampai 5 bintang"
                                            >
                                                {[1, 2, 3, 4, 5].map((n) => {
                                                    const terpilih = rating === n;
                                                    const terisi = n <= rating;
                                                    return (
                                                        <button
                                                            key={n}
                                                            type="button"
                                                            role="radio"
                                                            aria-checked={terpilih}
                                                            aria-label={LABEL_RATING[n - 1]}
                                                            className={`ulsn__star${terisi ? ' ulsn__star--on' : ''}`}
                                                            onClick={() => setRating(n)}
                                                        >
                                                            <span aria-hidden="true">{terisi ? '★' : '☆'}</span>
                                                            <span className="ulsn__star-n">{n}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <p className="ui-field__hint">
                                                {rating > 0
                                                    ? `Pilihan saat ini: ${LABEL_RATING[rating - 1]}`
                                                    : 'Pilih 1 sampai 5 bintang.'}
                                            </p>
                                            {galatForm.rating || serverErrors.rating ? (
                                                <p className="ui-field__error" role="alert">
                                                    <Icon name="alert" size={16} />
                                                    {galatForm.rating || serverErrors.rating}
                                                </p>
                                            ) : null}
                                        </fieldset>

                                        <FormField
                                            id="ulsn-komentar"
                                            name="komentar"
                                            as="textarea"
                                            label="Komentar kunjungan"
                                            value={komentar}
                                            onChange={(e) => setKomentar(e.target.value)}
                                            placeholder="Ceritakan pengalaman Anda di Bali Mesari Farm…"
                                            hint="Minimal 10 karakter."
                                            error={galatForm.komentar || serverErrors.komentar}
                                            required
                                            rows={4}
                                        />

                                        <div className="ulsn__aksi">
                                            <Button type="submit" variant="primary" disabled={mengirim}>
                                                {isLive
                                                    ? (mengirim ? 'Mengirim...' : 'Kirim ulasan')
                                                    : 'Kirim ulasan (prototipe)'}
                                            </Button>
                                            <Button variant="secondary" href="/cek">
                                                Cek status reservasi
                                            </Button>
                                        </div>
                                    </form>
                                )
                            ) : (
                                <div className="ulsn__terkunci" role="status">
                                    <h2 id="ulsn-panel-judul" className="ulsn__terkunci-judul">
                                        {isLive && sudahDiulas
                                            ? 'Ulasan untuk tiket ini sudah pernah dikirim'
                                            : 'Form ulasan belum tersedia untuk tiket ini'}
                                    </h2>
                                    <p className="ulsn__terkunci-teks">
                                        {isLive && sudahDiulas
                                            ? 'Terima kasih, setiap tiket kunjungan hanya dapat mengirim satu ulasan.'
                                            : tiketAktif.status === 'aktif'
                                                ? 'E-tiket ini masih berstatus aktif (belum digunakan). Form ulasan akan terbuka setelah kunjungan selesai dan tiket diverifikasi petugas di pintu masuk.'
                                                : 'E-tiket berstatus batal tidak dapat diberi ulasan.'}
                                    </p>
                                    <div className="ulsn__aksi">
                                        {!isLive ? (
                                            <Button
                                                variant="secondary"
                                                type="button"
                                                onClick={() => pilihSimulasi('TKT-CONTOH-002')}
                                            >
                                                Lihat contoh tiket digunakan (TKT-CONTOH-002)
                                            </Button>
                                        ) : null}
                                        <Button variant="secondary" href="/cek">
                                            Cek status reservasi
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </section>
                    ) : null}
                </div>
            </main>

            <Footer />
        </>
    );
}
