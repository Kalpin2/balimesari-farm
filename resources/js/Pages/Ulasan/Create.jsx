import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import Navigation from '../../Components/Navigation';
import Footer from '../../Components/Footer';
import Button from '../../Components/Button';
import FormField from '../../Components/FormField';
import Icon from '../../Components/Icon';
import TIKET from '../../mock/tiket';

/*
 * H13 — Halaman publik Form Ulasan (/ulasan).
 * Tanpa acuan frame mandiri di dokumen B; mengikuti pola layar publik H10–H12.
 * Form ulasan (rating bintang 1–5 & komentar) HANYA muncul untuk tiket berstatus
 * "digunakan". Tidak ada testimoni palsu, tidak ada pengiriman jaringan, dan tidak
 * ada penyimpanan sisi klien. Submit hanya menampilkan keadaan sukses prototipe.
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

export default function Create({ nomorAwal = 'TKT-CONTOH-002' }) {
    const [inputNomor, setInputNomor] = useState(nomorAwal);
    const [tiketAktif, setTiketAktif] = useState(() => cariTiketUlasan(nomorAwal));
    const [galatCari, setGalatCari] = useState(null);

    const [rating, setRating] = useState(0);
    const [komentar, setKomentar] = useState('');
    const [galatForm, setGalatForm] = useState({});
    const [terkirim, setTerkirim] = useState(null);

    function pilihSimulasi(nomor) {
        setInputNomor(nomor);
        setTiketAktif(cariTiketUlasan(nomor));
        setGalatCari(null);
        setRating(0);
        setKomentar('');
        setGalatForm({});
        setTerkirim(null);
    }

    function cekNomor(e) {
        e.preventDefault();
        const ketemu = cariTiketUlasan(inputNomor);
        setTiketAktif(ketemu);
        setTerkirim(null);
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
        setGalatForm({});
        setTerkirim({
            nomor_tiket: tiketAktif.nomor_tiket,
            rating,
            komentar: komentar.trim(),
        });
    }

    const bisaUlas = bolehBeriUlasan(tiketAktif);

    return (
        <>
            <Head title="Beri ulasan" />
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
                        <h1 className="ulsn__judul">Beri ulasan kunjungan</h1>
                        <p className="ulsn__intro">
                            Ulasan hanya dapat ditulis setelah kunjungan selesai dan e-tiket berstatus{' '}
                            <strong>digunakan</strong>.
                        </p>
                        <p className="ulsn__note">
                            [CONTOH] Halaman ini mode prototipe memakai data tiket dummy — ulasan yang dikirim tidak
                            disimpan ke basis data.
                        </p>
                    </header>

                    <section className="ulsn__cek" aria-labelledby="ulsn-cek-judul">
                        <h2 id="ulsn-cek-judul" className="ulsn__label">
                            Verifikasi nomor e-tiket [CONTOH]
                        </h2>

                        <form className="ulsn__cek-form" onSubmit={cekNomor} noValidate>
                            <FormField
                                id="ulsn-nomor"
                                name="nomor_tiket"
                                label="Nomor tiket atau kode booking"
                                value={inputNomor}
                                onChange={(e) => setInputNomor(e.target.value)}
                                placeholder="TKT-CONTOH-002"
                                hint="Contoh: TKT-CONTOH-002 (digunakan), TKT-CONTOH-003 (aktif), TKT-CONTOH-004 (batal)."
                                error={galatCari}
                                autoComplete="off"
                            />
                            <div className="ulsn__cek-aksi">
                                <Button type="submit" variant="secondary">
                                    Periksa tiket
                                </Button>
                            </div>
                        </form>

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
                    </section>

                    {tiketAktif ? (
                        <section className="ulsn__panel" aria-labelledby="ulsn-panel-judul">
                            <div className="ulsn__tiket-bar">
                                <div>
                                    <p className="ulsn__label">Ringkasan tiket</p>
                                    <p className="ulsn__tiket-nomor">{tiketAktif.nomor_tiket}</p>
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
                                                    setTerkirim(null);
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
                                            {galatForm.rating ? (
                                                <p className="ui-field__error" role="alert">
                                                    <Icon name="alert" size={16} />
                                                    {galatForm.rating}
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
                                            error={galatForm.komentar}
                                            required
                                            rows={4}
                                        />

                                        <div className="ulsn__aksi">
                                            <Button type="submit" variant="primary">
                                                Kirim ulasan (prototipe)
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
                                        Form ulasan belum tersedia untuk tiket ini
                                    </h2>
                                    <p className="ulsn__terkunci-teks">
                                        {tiketAktif.status === 'aktif'
                                            ? 'E-tiket ini masih berstatus aktif (belum digunakan). Form ulasan akan terbuka setelah kunjungan selesai dan tiket diverifikasi petugas di pintu masuk.'
                                            : 'E-tiket berstatus batal tidak dapat diberi ulasan.'}
                                    </p>
                                    <div className="ulsn__aksi">
                                        <Button
                                            variant="secondary"
                                            type="button"
                                            onClick={() => pilihSimulasi('TKT-CONTOH-002')}
                                        >
                                            Lihat contoh tiket digunakan (TKT-CONTOH-002)
                                        </Button>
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
