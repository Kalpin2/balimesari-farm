import { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import FormField from '../../Components/FormField';
import Icon from '../../Components/Icon';
import PEMBAYARAN from '../../mock/pembayaran';
import { PEMESANAN, PENGUNJUNG } from '../../mock/pemesanan';

/*
 * H08 + B05 — Verifikasi Pembayaran.
 * Saat menerima props pembayaranList dari Laravel/Inertia, terhubung ke verifikasi,
 * penolakan (restore kuota idempoten), dan akses berkas bukti bayar privat.
 * Tanpa props server (uji SSR), fallback ke mock/pembayaran.js & mock/pemesanan.js.
 */
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const TABS = [
    { key: 'menunggu', id: 'pby-tab-menunggu', label: 'Menunggu' },
    { key: 'verified', id: 'pby-tab-terverifikasi', label: 'Terverifikasi' },
    { key: 'ditolak', id: 'pby-tab-ditolak', label: 'Ditolak' },
];

const LABEL_STATUS = {
    menunggu: 'MENUNGGU',
    verified: 'TERVERIFIKASI',
    ditolak: 'DITOLAK',
};

export function labelStatus(status) {
    return LABEL_STATUS[status] ?? '[ISI]';
}

export function rupiah(n) {
    if (n == null) return 'Harga menyusul';
    const num = Number(n);
    if (Number.isNaN(num)) return '[ISI]';
    const bulat = Math.round(num);
    const ribuan = String(Math.abs(bulat)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${bulat < 0 ? '-' : ''}Rp ${ribuan}`;
}

export function waktuID(iso) {
    if (!iso) return '[ISI]';
    const hari = Number(iso.slice(8, 10));
    const bulan = BULAN[Number(iso.slice(5, 7)) - 1];
    if (!bulan || Number.isNaN(hari)) return '[ISI]';
    const jam = `${iso.slice(11, 13)}.${iso.slice(14, 16)}`;
    return `${hari} ${bulan} · ${jam}`;
}

export function waktuLengkap(iso) {
    if (!iso) return '[ISI]';
    const tahun = iso.slice(0, 4);
    const hari = Number(iso.slice(8, 10));
    const bulan = BULAN[Number(iso.slice(5, 7)) - 1];
    if (!bulan || Number.isNaN(hari)) return '[ISI]';
    const jam = `${iso.slice(11, 13)}.${iso.slice(14, 16)}`;
    return `${hari} ${bulan} ${tahun}, ${jam}`;
}

export function saringStatus(daftar, status) {
    return daftar.filter((b) => b.status === status);
}

export function hitungStatus(daftar) {
    const hasil = { menunggu: 0, verified: 0, ditolak: 0 };
    for (const b of daftar) {
        if (b.status in hasil) hasil[b.status] += 1;
    }
    return hasil;
}

export function pemesanDari(idPemesanan) {
    const p = PEMESANAN.find((x) => x.id_pemesanan === idPemesanan);
    const u = p && PENGUNJUNG.find((x) => x.id_pengunjung === p.id_pengunjung);
    if (!p || !u) return '[ISI]';
    return { nama: u.nama, jumlah: p.jumlah_pengunjung };
}

const kodeBayarMock = (idPemesanan) => `PM-${String(idPemesanan).padStart(3, '0')}`;

export default function Pembayaran({ pembayaranList }) {
    const page = usePage();
    const errors = page?.props?.errors || {};
    const flashSuccess = page?.props?.flash?.success;
    const isLive = Array.isArray(pembayaranList);
    const sumber = isLive ? pembayaranList : PEMBAYARAN;

    const [tab, setTab] = useState('menunggu');
    const [terpilihId, setTerpilihId] = useState(() => {
        const awal = saringStatus(sumber, 'menunggu');
        return awal.length ? awal[0].id_pembayaran : null;
    });
    const [memproses, setMemproses] = useState(false);
    const [alasanTolak, setAlasanTolak] = useState('');
    const [gambarGagal, setGambarGagal] = useState(false);

    const hitungan = hitungStatus(sumber);
    const daftar = saringStatus(sumber, tab);
    const tabAktif = TABS.find((t) => t.key === tab) ?? TABS[0];
    const terpilih = daftar.find((b) => b.id_pembayaran === terpilihId) ?? daftar[0] ?? null;
    const infoTerpilih = terpilih
        ? (isLive
            ? { nama: terpilih.pemesan, jumlah: terpilih.jumlah_pengunjung }
            : pemesanDari(terpilih.id_pemesanan))
        : null;

    function pilihTab(key) {
        setTab(key);
        setGambarGagal(false);
        setAlasanTolak('');
        const baru = saringStatus(sumber, key);
        setTerpilihId(baru.length ? baru[0].id_pembayaran : null);
    }

    function pilihItem(id) {
        setTerpilihId(id);
        setGambarGagal(false);
        setAlasanTolak('');
    }

    function jalankanAksi(aksi) {
        if (!isLive || !terpilih || memproses) return;

        router.visit(`/admin/pembayaran/${terpilih.id_pembayaran}/${aksi}`, {
            method: 'post',
            data: aksi === 'reject'
                ? { alasan: alasanTolak.trim() || 'Bukti pembayaran ditolak admin.' }
                : {},
            preserveScroll: true,
            onStart: () => setMemproses(true),
            onSuccess: () => setAlasanTolak(''),
            onFinish: () => setMemproses(false),
        });
    }

    return (
        <AdminLayout judul="Verifikasi pembayaran">
            <div className="pby">
                <h1 className="adm__h1">Verifikasi pembayaran</h1>
                <p className="pby__sub">{hitungan.menunggu} bukti bayar menunggu verifikasi</p>
                {!isLive ? (
                    <p className="pby__note">
                        [CONTOH] Bukti bayar dan status di bawah data dummy — belum terhubung ke basis data.
                    </p>
                ) : flashSuccess ? (
                    <p className="ui-flash" role="status">
                        <Icon name="check" size={16} />
                        {flashSuccess}
                    </p>
                ) : null}

                {isLive && errors.pembayaran ? (
                    <p className="ui-flash ui-flash--error" role="alert">
                        <Icon name="alert" size={16} />
                        {errors.pembayaran}
                    </p>
                ) : null}

                <div className="pby__bar">
                    <div className="pby__tabs" role="tablist">
                        {TABS.map((t) => (
                            <button
                                key={t.key}
                                type="button"
                                role="tab"
                                id={t.id}
                                className={`pby__tab${tab === t.key ? ' pby__tab--on' : ''}`}
                                aria-selected={tab === t.key}
                                aria-controls="pby-panel"
                                onClick={() => pilihTab(t.key)}
                            >
                                {t.label}
                                <span className="pby__tab-n">{hitungan[t.key]}</span>
                            </button>
                        ))}
                    </div>

                    {!isLive ? (
                        <div className="pby__bar-aksi">
                            <Button
                                variant="secondary"
                                className="pby__massal"
                                disabled
                                aria-disabled="true"
                                aria-describedby="pby-massal-hint"
                            >
                                Verifikasi massal
                            </Button>
                            <span id="pby-massal-hint" className="sr-only">
                                Mode prototipe — verifikasi massal belum tersimpan.
                            </span>
                        </div>
                    ) : null}
                </div>

                <div className="pby__grid">
                    <div className="pby__scroll" tabIndex={0} role="region" aria-label="Tabel bukti bayar">
                        <table className="pby__table">
                            <caption className="sr-only">
                                {isLive ? 'Daftar bukti bayar Bali Mesari Farm' : 'Daftar bukti bayar [CONTOH]'}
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
                                    <th scope="col">KODE</th>
                                    <th scope="col">PEMESAN</th>
                                    <th scope="col" className="num">JUMLAH</th>
                                    <th scope="col">METODE</th>
                                    <th scope="col">WAKTU</th>
                                    <th scope="col">STATUS</th>
                                </tr>
                            </thead>
                            <tbody>
                                {daftar.length ? daftar.map((b) => {
                                    const info = isLive
                                        ? { nama: b.pemesan, jumlah: b.jumlah_pengunjung }
                                        : pemesanDari(b.id_pemesanan);
                                    const nama = typeof info === 'object' ? info.nama : info;
                                    const kodeTampil = isLive ? b.kode : kodeBayarMock(b.id_pemesanan);
                                    const aktif = terpilih != null && terpilih.id_pembayaran === b.id_pembayaran;
                                    return (
                                        <tr key={b.id_pembayaran} className={aktif ? 'pby__row--on' : undefined}>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="pby__kode"
                                                    aria-pressed={aktif}
                                                    onClick={() => pilihItem(b.id_pembayaran)}
                                                >
                                                    {kodeTampil}
                                                </button>
                                            </td>
                                            <td>{nama}</td>
                                            <td className="num">{rupiah(b.jumlah_bayar)}</td>
                                            <td>{b.metode}</td>
                                            <td>{waktuID(b.waktu_bayar)}</td>
                                            <td>
                                                <span className={`pby__badge pby__badge--${b.status}`}>
                                                    {labelStatus(b.status)}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                }) : (
                                    <tr>
                                        <td colSpan="6" className="td-empty">
                                            <div className="ui-empty">
                                                <span className="ui-empty__icon" aria-hidden="true">
                                                    <Icon name="info" size={18} />
                                                </span>
                                                <p className="ui-empty__text">Tidak ada bukti bayar berstatus ini.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <section
                        className="pby__panel"
                        id="pby-panel"
                        role="tabpanel"
                        aria-labelledby={tabAktif.id}
                    >
                        <h2 className="pby__label">Detail bukti bayar</h2>
                        <div
                            className="pby__detail-body"
                            key={terpilih ? `${tab}-${terpilih.id_pembayaran}` : `empty-${tab}`}
                        >
                        {terpilih ? (
                            <>
                                <p className="pby__label">Kode</p>
                                <p className="pby__kode-besar">
                                    {isLive ? terpilih.kode : kodeBayarMock(terpilih.id_pemesanan)}
                                </p>

                                <div className="pby__foto">
                                    {isLive ? (
                                        <>
                                            <p className="pby__foto-jdl">Bukti pembayaran</p>
                                            {terpilih.has_bukti && terpilih.bukti_url ? (
                                                <>
                                                    {!gambarGagal ? (
                                                        <img
                                                            src={terpilih.bukti_url}
                                                            alt={`Bukti pembayaran ${terpilih.kode}`}
                                                            className="pby__foto-img"
                                                            onError={() => setGambarGagal(true)}
                                                        />
                                                    ) : null}
                                                    <a
                                                        href={terpilih.bukti_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="pby__foto-ket"
                                                    >
                                                        Buka berkas bukti privat
                                                    </a>
                                                </>
                                            ) : (
                                                <p className="pby__foto-ket">Metode bayar di lokasi (tanpa berkas bukti).</p>
                                            )}
                                        </>
                                    ) : (
                                        <>
                                            <p className="pby__foto-jdl">Bukti transfer [CONTOH]</p>
                                            <p className="pby__foto-ket">Berkas gambar tidak disertakan pada prototipe.</p>
                                        </>
                                    )}
                                </div>

                                <dl className="pby__dl">
                                    <div className="pby__dl-row">
                                        <dt>Pengunjung</dt>
                                        <dd>
                                            {typeof infoTerpilih === 'object' && infoTerpilih
                                                ? `${infoTerpilih.nama} · ${infoTerpilih.jumlah} orang`
                                                : '[ISI]'}
                                        </dd>
                                    </div>
                                    <div className="pby__dl-row">
                                        <dt>Jumlah ditransfer</dt>
                                        <dd className="pby__dl-jml">
                                            <span>{rupiah(terpilih.jumlah_bayar)}</span>
                                            <span className="pby__dl-waktu">{waktuLengkap(terpilih.waktu_bayar)}</span>
                                        </dd>
                                    </div>
                                    {isLive && terpilih.catatan ? (
                                        <div className="pby__dl-row">
                                            <dt>Catatan pengunjung</dt>
                                            <dd>{terpilih.catatan}</dd>
                                        </div>
                                    ) : null}
                                </dl>

                                {isLive && terpilih.status === 'menunggu' ? (
                                    <div className="pby__alasan">
                                        <FormField
                                            id="pby-alasan"
                                            name="alasan"
                                            label="Alasan penolakan (opsional)"
                                            placeholder="Contoh: nominal transfer belum sesuai."
                                            value={alasanTolak}
                                            onChange={(e) => setAlasanTolak(e.target.value)}
                                        />
                                    </div>
                                ) : null}

                                <div className="pby__aksi">
                                    {isLive ? (
                                        <>
                                            <Button
                                                variant="primary"
                                                disabled={terpilih.status !== 'menunggu' || memproses}
                                                onClick={() => jalankanAksi('verify')}
                                            >
                                                Verifikasi
                                            </Button>
                                            <Button
                                                variant="danger"
                                                disabled={terpilih.status !== 'menunggu' || memproses}
                                                onClick={() => jalankanAksi('reject')}
                                            >
                                                Tolak
                                            </Button>
                                        </>
                                    ) : (
                                        <>
                                            <Button variant="primary" disabled aria-disabled="true">
                                                Verifikasi
                                            </Button>
                                            <Button variant="danger" disabled aria-disabled="true">
                                                Tolak
                                            </Button>
                                        </>
                                    )}
                                </div>

                                <p className="pby__aksi-note">
                                    Verifikasi mengubah status pembayaran menjadi terverifikasi, pemesanan menjadi lunas, dan menerbitkan e-tiket.
                                </p>
                            </>
                        ) : (
                            <div className="ui-empty">
                                <span className="ui-empty__icon" aria-hidden="true">
                                    <Icon name="info" size={18} />
                                </span>
                                <p className="ui-empty__text">Tidak ada bukti bayar berstatus ini.</p>
                            </div>
                        )}
                        </div>
                    </section>
                </div>

                <footer className="pby__foot">
                    <span>Bali Mesari Farm · Panel Pengelola v1.0</span>
                    <span>{isLive ? 'Terhubung ke basis data' : 'Data diperbarui [CONTOH] 12.40 WITA'}</span>
                </footer>
            </div>
        </AdminLayout>
    );
}
