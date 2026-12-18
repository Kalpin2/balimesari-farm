import { Suspense, lazy, useEffect, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import AdminPagination from '../../Components/AdminPagination';
import Button from '../../Components/Button';
import Icon from '../../Components/Icon';
import QrCode from '../../Components/QrCode';
const QrCheckinModal = lazy(() => import('../../Components/QrCheckinModal'));
import TIKET from '../../mock/tiket';
import { PEMESANAN, PENGUNJUNG } from '../../mock/pemesanan';
import JADWAL from '../../mock/jadwal';
import PAKET from '../../mock/paket';

/*
 * H07 + B05 — Kelola Tiket.
 * Saat menerima props tiketList dari Laravel/Inertia, mendukung cek-in
 * (tandai digunakan) dan pembatalan tiket secara aman.
 * Tanpa props server (uji SSR), fallback ke mock/tiket.js & mock terkait.
 */
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const FILTER_STATUS = [
    { key: 'semua', id: 'tkta-tab-semua', label: 'Semua' },
    { key: 'aktif', id: 'tkta-tab-aktif', label: 'Aktif' },
    { key: 'digunakan', id: 'tkta-tab-digunakan', label: 'Digunakan' },
    { key: 'batal', id: 'tkta-tab-batal', label: 'Batal' },
];

const LABEL_STATUS = {
    aktif: 'AKTIF',
    digunakan: 'DIGUNAKAN',
    batal: 'BATAL',
};

const IKON_STATUS = {
    aktif: 'check',
    digunakan: 'ticket',
    batal: 'alert',
};

export function labelStatus(status) {
    return LABEL_STATUS[status] ?? '[ISI]';
}

export function kodeBooking(idPemesanan) {
    if (idPemesanan == null) return '[ISI]';
    return `BMF-${String(idPemesanan).padStart(3, '0')}`;
}

export function tanggalPendek(iso) {
    if (!iso) return '[ISI]';
    const bagian = String(iso).slice(0, 10);
    const tahun = bagian.slice(0, 4);
    const bulan = BULAN[Number(bagian.slice(5, 7)) - 1];
    const hari = Number(bagian.slice(8, 10));
    if (!bulan || Number.isNaN(hari)) return '[ISI]';
    return `${hari} ${bulan} ${tahun}`;
}

export function formatJam(jam) {
    if (!jam) return '[ISI]';
    return String(jam).slice(0, 5).replace(':', '.');
}

export function detailTiket(tiket) {
    if (!tiket) return null;
    if (tiket.kode !== undefined && tiket.pemesan !== undefined) {
        return {
            kode: tiket.kode,
            pemesan: tiket.pemesan || '[ISI]',
            email: tiket.email || '[ISI]',
            jumlah: tiket.jumlah ?? null,
            paket: tiket.paket || '[ISI]',
            tanggal: tiket.tanggal ? tanggalPendek(tiket.tanggal) : '[ISI]',
            jam: tiket.jam_mulai && tiket.jam_selesai
                ? `${formatJam(tiket.jam_mulai)}–${formatJam(tiket.jam_selesai)}`
                : '[ISI]',
        };
    }

    const pemesanan = PEMESANAN.find((p) => p.id_pemesanan === tiket.id_pemesanan) || null;
    const pengunjung = pemesanan
        ? PENGUNJUNG.find((u) => u.id_pengunjung === pemesanan.id_pengunjung) || null
        : null;
    const jadwal = pemesanan ? JADWAL.find((j) => j.id_jadwal === pemesanan.id_jadwal) || null : null;
    const paket = jadwal ? PAKET.find((pk) => pk.id_paket === jadwal.id_paket) || null : null;

    return {
        kode: kodeBooking(tiket.id_pemesanan),
        pemesan: pengunjung ? pengunjung.nama : '[ISI]',
        email: pengunjung ? pengunjung.email : '[ISI]',
        jumlah: pemesanan ? pemesanan.jumlah_pengunjung : null,
        paket: paket ? paket.nama_paket : '[ISI]',
        tanggal: jadwal ? tanggalPendek(jadwal.tanggal) : '[ISI]',
        jam: jadwal ? `${formatJam(jadwal.jam_mulai)}–${formatJam(jadwal.jam_selesai)}` : '[ISI]',
    };
}

export function hitungStatus(daftar) {
    const hasil = { semua: daftar.length, aktif: 0, digunakan: 0, batal: 0 };
    for (const t of daftar) {
        if (t.status in hasil) hasil[t.status] += 1;
    }
    return hasil;
}

export function saringTiket(daftar, status = 'semua', kueri = '') {
    const q = String(kueri || '').trim().toLowerCase();

    return daftar.filter((t) => {
        if (status !== 'semua' && t.status !== status) return false;
        if (!q) return true;

        const d = detailTiket(t);
        const teks = [t.nomor_tiket, t.kode_qr, d?.kode, d?.pemesan, d?.paket]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();

        return teks.includes(q);
    });
}

function formatTotalBiaya(nilai) {
    const angka = Number(nilai);
    if (!angka || Number.isNaN(angka) || angka <= 0) return 'Harga menyusul';
    const bulat = Math.round(angka);
    const ribuan = String(bulat).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `Rp ${ribuan}`;
}

export default function Tiket({ tiketList, pagination }) {
    const page = usePage();
    const errors = page?.props?.errors || {};
    const flashSuccess = page?.props?.flash?.success;
    const isLive = Array.isArray(tiketList);
    const sumber = isLive ? tiketList : TIKET;

    const [status, setStatus] = useState('semua');
    const [kueri, setKueri] = useState('');
    const [terpilihId, setTerpilihId] = useState(() => (sumber.length ? sumber[0].id_tiket : null));
    const [memproses, setMemproses] = useState(false);
    const [scanModalOpen, setScanModalOpen] = useState(false);
    const [cancelModalOpen, setCancelModalOpen] = useState(false);

    useEffect(() => {
        if (!cancelModalOpen) return undefined;
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && !memproses) {
                setCancelModalOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [cancelModalOpen, memproses]);

    const hitungan = hitungStatus(sumber);
    const daftar = saringTiket(sumber, status, kueri);
    const tabAktif = FILTER_STATUS.find((f) => f.key === status) ?? FILTER_STATUS[0];
    const terpilih = daftar.find((t) => t.id_tiket === terpilihId) ?? daftar[0] ?? null;
    const infoTerpilih = detailTiket(terpilih);

    function pilihStatus(key) {
        setStatus(key);
        const baru = saringTiket(sumber, key, kueri);
        setTerpilihId(baru.length ? baru[0].id_tiket : null);
    }

    function ubahKueri(e) {
        const nilai = e.target.value;
        setKueri(nilai);
        const baru = saringTiket(sumber, status, nilai);
        setTerpilihId(baru.length ? baru[0].id_tiket : null);
    }

    function ubahStatusTiket(targetStatus) {
        if (!isLive || !terpilih || memproses) return;

        router.visit(`/admin/tiket/${terpilih.id_tiket}/status`, {
            method: 'patch',
            data: { status: targetStatus },
            preserveScroll: true,
            onStart: () => setMemproses(true),
            onSuccess: () => setCancelModalOpen(false),
            onFinish: () => setMemproses(false),
        });
    }

    return (
        <AdminLayout judul="Kelola tiket">
            <div className="tkta adm-page">
                <header className="tkta__head">
                    <div>
                        <h1 className="adm__h1">Kelola tiket &amp; check-in</h1>
                        <p className="tkta__sub">
                            Verifikasi e-tiket pengunjung di pintu masuk dan pantau status penggunaan.
                        </p>
                    </div>
                    {isLive ? (
                        <Button variant="primary" type="button" onClick={() => setScanModalOpen(true)}>
                            <Icon name="camera" size={16} />
                            Check-in / Scan QR
                        </Button>
                    ) : null}
                </header>

                <section className="adm-kpis" aria-label="Ringkasan e-tiket">
                    <article className="adm-kpi">
                        <div className="adm-kpi__main">
                            <span className="adm-kpi__label">Total E-Tiket</span>
                            <p className="adm-kpi__val">{hitungan.semua}</p>
                            <span className="adm-kpi__trend adm-kpi__trend--neutral">Semua tiket terbit</span>
                        </div>
                        <span className="adm-kpi__ico" aria-hidden="true"><Icon name="ticket" size={18} /></span>
                    </article>
                    <article className="adm-kpi">
                        <div className="adm-kpi__main">
                            <span className="adm-kpi__label">Tiket Aktif</span>
                            <p className="adm-kpi__val">{hitungan.aktif}</p>
                            <span className="adm-kpi__trend adm-kpi__trend--ok">Siap check-in</span>
                        </div>
                        <span className="adm-kpi__ico" aria-hidden="true"><Icon name="check" size={18} /></span>
                    </article>
                    <article className="adm-kpi">
                        <div className="adm-kpi__main">
                            <span className="adm-kpi__label">Sudah Digunakan</span>
                            <p className="adm-kpi__val">{hitungan.digunakan}</p>
                            <span className="adm-kpi__trend adm-kpi__trend--neutral">Sudah check-in</span>
                        </div>
                        <span className="adm-kpi__ico" aria-hidden="true"><Icon name="user" size={18} /></span>
                    </article>
                    <article className="adm-kpi">
                        <div className="adm-kpi__main">
                            <span className="adm-kpi__label">Tiket Batal</span>
                            <p className="adm-kpi__val">{hitungan.batal}</p>
                            <span className="adm-kpi__trend adm-kpi__trend--danger">Refund / dibatalkan</span>
                        </div>
                        <span className="adm-kpi__ico" aria-hidden="true"><Icon name="alert" size={18} /></span>
                    </article>
                </section>
                {!isLive ? (
                    <p className="tkta__note">
                        [CONTOH] Daftar tiket dan kode QR di bawah membaca data dummy di resources/js/mock/tiket.js — belum
                        terhubung ke basis data.
                    </p>
                ) : flashSuccess ? (
                    <p className="ui-flash" role="status">
                        <Icon name="check" size={16} />
                        {flashSuccess}
                    </p>
                ) : null}

                {isLive && errors.status ? (
                    <p className="ui-flash ui-flash--error" role="alert">
                        <Icon name="alert" size={16} />
                        {errors.status}
                    </p>
                ) : null}

                <div className="tkta__bar">
                    <div className="tkta__tabs" role="tablist" aria-label="Saring status tiket">
                        {FILTER_STATUS.map((f) => (
                            <button
                                key={f.key}
                                type="button"
                                role="tab"
                                id={f.id}
                                className={`tkta__tab${status === f.key ? ' tkta__tab--on' : ''}`}
                                aria-selected={status === f.key}
                                aria-controls="tkta-panel"
                                onClick={() => pilihStatus(f.key)}
                            >
                                {f.label}
                                <span className="tkta__tab-n">{hitungan[f.key]}</span>
                            </button>
                        ))}
                    </div>

                    <div className="tkta__search">
                        <label htmlFor="tkta-cari" className="sr-only">
                            Cari nomor tiket, kode, pemesan, atau paket
                        </label>
                        <input
                            id="tkta-cari"
                            type="search"
                            className="tkta__input"
                            value={kueri}
                            onChange={ubahKueri}
                            placeholder="Cari nomor tiket, kode, pemesan…"
                            autoComplete="off"
                        />
                    </div>
                </div>

                <p className="tkta__count" aria-live="polite">
                    Menampilkan {daftar.length} dari {sumber.length} tiket{isLive ? '' : ' [CONTOH]'}
                </p>

                <div className="tkta__grid">
                    {daftar.length ? (
                        <div className="tkta__scroll" tabIndex={0} role="region" aria-label="Tabel daftar e-tiket">
                            <table className="tkta__table">
                                <caption className="sr-only">
                                    {isLive ? 'Daftar e-tiket kunjungan' : 'Daftar e-tiket kunjungan [CONTOH]'}
                                </caption>
                                <colgroup>
                                    <col />
                                    <col />
                                    <col />
                                    <col />
                                    <col />
                                    <col />
                                </colgroup>
                                <thead>
                                    <tr>
                                        <th scope="col">NOMOR TIKET</th>
                                        <th scope="col">KODE</th>
                                        <th scope="col">PEMESAN</th>
                                        <th scope="col">PAKET</th>
                                        <th scope="col">JADWAL</th>
                                        <th scope="col">STATUS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {daftar.map((t) => {
                                        const d = detailTiket(t);
                                        const aktif = terpilih != null && terpilih.id_tiket === t.id_tiket;
                                        return (
                                            <tr
                                                key={t.id_tiket}
                                                className={`adm-row-click${aktif ? ' tkta__row--on' : ''}`}
                                                onClick={() => setTerpilihId(t.id_tiket)}
                                            >
                                                <td>
                                                    <button
                                                        type="button"
                                                        className="tkta__kode"
                                                        aria-pressed={aktif}
                                                        onClick={() => setTerpilihId(t.id_tiket)}
                                                    >
                                                        {t.nomor_tiket}
                                                    </button>
                                                </td>
                                                <td>{d.kode}</td>
                                                <td>{d.pemesan}</td>
                                                <td>{d.paket}</td>
                                                <td>{`${d.tanggal} · ${d.jam}`}</td>
                                                <td>
                                                    <span className={`tkta__badge tkta__badge--${t.status}`}>
                                                        <Icon name={IKON_STATUS[t.status] || 'info'} size={14} />
                                                        {labelStatus(t.status)}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="ui-empty" role="status">
                            <span className="ui-empty__icon" aria-hidden="true">
                                <Icon name="ticket" size={18} />
                            </span>
                            <p className="ui-empty__text">Tidak ada tiket yang cocok dengan saringan ini.</p>
                        </div>
                    )}

                    <section
                        className="tkta__panel"
                        id="tkta-panel"
                        role="tabpanel"
                        aria-labelledby={tabAktif.id}
                    >
                        <h2 className="tkta__label">Pratinjau e-tiket</h2>

                        {terpilih && infoTerpilih ? (
                            <>
                                <div className="tkta__panel-head">
                                    <div>
                                        <p className="tkta__merek">Bali Mesari Farm</p>
                                        <p className="tkta__nomor">{terpilih.nomor_tiket}</p>
                                    </div>
                                    <span className={`tkta__badge tkta__badge--${terpilih.status}`}>
                                        <Icon name={IKON_STATUS[terpilih.status] || 'info'} size={14} />
                                        {labelStatus(terpilih.status)}
                                    </span>
                                </div>

                                {isLive && terpilih.kode_qr ? (
                                    <>
                                        <div className="tkta__qr">
                                            <QrCode
                                                value={terpilih.kode_qr}
                                                size={168}
                                                label={`Kode QR untuk tiket ${terpilih.nomor_tiket}`}
                                            />
                                        </div>
                                        <p className="tkta__qr-kode">{terpilih.kode_qr}</p>
                                    </>
                                ) : (
                                    <div
                                        className="tkta__qr"
                                        role="img"
                                        aria-label={`Kode QR untuk tiket ${terpilih.nomor_tiket}`}
                                    >
                                        <span className="tkta__qr-teks" aria-hidden="true">
                                            QR
                                        </span>
                                        <span className="tkta__qr-tag" aria-hidden="true">
                                            {isLive ? 'TOKEN QR' : '[QR SEGERA]'}
                                        </span>
                                        <span className="tkta__qr-kode" aria-hidden="true">
                                            {terpilih.kode_qr}
                                        </span>
                                    </div>
                                )}

                                <dl className="tkta__dl">
                                    <div className="tkta__dl-row">
                                        <dt>Kode pemesanan</dt>
                                        <dd>{infoTerpilih.kode}</dd>
                                    </div>
                                    <div className="tkta__dl-row">
                                        <dt>Pemesan</dt>
                                        <dd>
                                            {infoTerpilih.jumlah != null
                                                ? `${infoTerpilih.pemesan} · ${infoTerpilih.jumlah} orang`
                                                : infoTerpilih.pemesan}
                                        </dd>
                                    </div>
                                    <div className="tkta__dl-row">
                                        <dt>Paket wisata</dt>
                                        <dd>{infoTerpilih.paket}</dd>
                                    </div>
                                    <div className="tkta__dl-row">
                                        <dt>Jadwal kunjungan</dt>
                                        <dd>{`${infoTerpilih.tanggal} · ${infoTerpilih.jam}`}</dd>
                                    </div>
                                    <div className="tkta__dl-row">
                                        <dt>Total biaya</dt>
                                        <dd>{isLive ? formatTotalBiaya(terpilih.total_biaya) : 'Harga menyusul'}</dd>
                                    </div>
                                </dl>

                                <div className="tkta__aksi">
                                    {isLive ? (
                                        <>
                                            <Button
                                                variant="primary"
                                                disabled={terpilih.status !== 'aktif' || memproses}
                                                onClick={() => ubahStatusTiket('digunakan')}
                                            >
                                                {memproses ? 'Memproses...' : 'Tandai digunakan'}
                                            </Button>
                                            <Button
                                                variant="danger"
                                                className="adm-aksi-danger"
                                                disabled={terpilih.status !== 'aktif' || memproses}
                                                onClick={() => setCancelModalOpen(true)}
                                            >
                                                Batalkan tiket
                                            </Button>
                                        </>
                                    ) : (
                                        <>
                                            <Button
                                                variant="primary"
                                                disabled
                                                aria-disabled="true"
                                                aria-describedby="tkta-aksi-hint"
                                            >
                                                Tandai digunakan — Segera hadir
                                            </Button>
                                            <Button
                                                variant="danger"
                                                disabled
                                                aria-disabled="true"
                                                aria-describedby="tkta-aksi-hint"
                                            >
                                                Batalkan tiket — Segera hadir
                                            </Button>
                                            <span id="tkta-aksi-hint" className="sr-only">
                                                Mode prototipe — perubahan status tiket belum terhubung ke server.
                                            </span>
                                        </>
                                    )}
                                </div>
                            </>
                        ) : (
                            <div className="ui-empty">
                                <span className="ui-empty__icon" aria-hidden="true">
                                    <Icon name="ticket" size={18} />
                                </span>
                                <p className="ui-empty__text">Tidak ada tiket untuk ditampilkan pratinjaunya.</p>
                            </div>
                        )}
                    </section>
                </div>

                {cancelModalOpen && terpilih ? (
                    <div
                        className="pby__modal-backdrop"
                        role="presentation"
                        onClick={() => !memproses && setCancelModalOpen(false)}
                    >
                        <div
                            className="pby__modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="tkta-cancel-title"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h2 id="tkta-cancel-title" className="pby__modal-title">
                                Batalkan tiket {terpilih.nomor_tiket}?
                            </h2>
                            <p className="pby__modal-desc">
                                Tiket atas nama <strong>{infoTerpilih?.pemesan}</strong> ({infoTerpilih?.kode}) akan ditandai batal dan tidak dapat digunakan untuk check-in di pintu masuk.
                            </p>
                            <div className="pby__aksi">
                                <Button
                                    type="button"
                                    variant="danger"
                                    disabled={memproses}
                                    onClick={() => ubahStatusTiket('batal')}
                                >
                                    {memproses ? 'Memproses...' : 'Ya, Batalkan Tiket'}
                                </Button>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={memproses}
                                    onClick={() => setCancelModalOpen(false)}
                                >
                                    Kembali
                                </Button>
                            </div>
                        </div>
                    </div>
                ) : null}

                {scanModalOpen ? (
                    <Suspense fallback={null}>
                        <QrCheckinModal
                            open={scanModalOpen}
                            onClose={() => setScanModalOpen(false)}
                            onCheckedIn={() => router.reload({ only: ['tiketList'], preserveScroll: true })}
                        />
                    </Suspense>
                ) : null}

                <AdminPagination pagination={pagination} />

                <footer className="tkta__foot">
                    <span>Bali Mesari Farm · Panel Pengelola v1.0</span>
                    <span>{isLive ? 'Terhubung ke basis data' : 'Data diperbarui [CONTOH] 12.40 WITA'}</span>
                </footer>
            </div>
        </AdminLayout>
    );
}
