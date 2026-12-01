import { useState } from 'react';
import { router } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import Icon from '../../Components/Icon';
import PEMESANAN from '../../mock/pemesanan';
import PAKET from '../../mock/paket';
import JADWAL from '../../mock/jadwal';

/*
 * H09 + B07 — Laporan Admin.
 * Saat menerima prop laporan dari Laravel/Inertia, menampilkan agregasi real
 * pendapatan, pemesanan, rekap per paket, dan ekspor CSV aman.
 * Tanpa prop server (uji SSR), fallback ke data mock/ untuk 100% kompatibilitas h09.
 */
const BULAN_PANJANG = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const BULAN_PENDEK = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export function periodeDari(iso) {
    if (typeof iso !== 'string' || iso.length < 7) return '';
    return iso.slice(0, 7);
}

export function bulanLabel(periode) {
    if (typeof periode !== 'string' || !/^\d{4}-\d{2}$/.test(periode)) {
        return { judul: '[ISI]', rentang: '[ISI]' };
    }
    const tahun = Number(periode.slice(0, 4));
    const idx = Number(periode.slice(5, 7)) - 1;
    const panjang = BULAN_PANJANG[idx];
    const pendek = BULAN_PENDEK[idx];
    if (!panjang || !pendek) return { judul: '[ISI]', rentang: '[ISI]' };
    const hariAkhir = String(new Date(tahun, idx + 1, 0).getDate()).padStart(2, '0');
    return {
        judul: `${panjang} ${tahun}`,
        rentang: `01 ${pendek} – ${hariAkhir} ${pendek} ${tahun}`,
    };
}

export function pemesananPeriode(daftar, periode) {
    return daftar.filter((p) => periodeDari(p.tanggal_pemesanan) === periode);
}

export function ringkas(daftar) {
    let pengunjung = 0;
    for (const p of daftar) {
        pengunjung += Number(p.jumlah_pengunjung) || 0;
    }
    return { reservasi: daftar.length, pengunjung };
}

export function perMinggu(daftar) {
    const hasil = [
        { label: 'Minggu 1', n: 0 },
        { label: 'Minggu 2', n: 0 },
        { label: 'Minggu 3', n: 0 },
        { label: 'Minggu 4', n: 0 },
    ];
    for (const p of daftar) {
        const hari = Number(String(p.tanggal_pemesanan || '').slice(8, 10));
        if (hari >= 1 && hari <= 7) hasil[0].n += 1;
        else if (hari >= 8 && hari <= 14) hasil[1].n += 1;
        else if (hari >= 15 && hari <= 21) hasil[2].n += 1;
        else if (hari >= 22 && hari <= 31) hasil[3].n += 1;
    }
    return hasil;
}

export function perPaket(daftar) {
    const jadwalById = new Map(JADWAL.map((j) => [j.id_jadwal, j]));
    const paketById = new Map(PAKET.map((k) => [k.id_paket, k]));
    const rekap = new Map();

    for (const p of daftar) {
        const jadwal = jadwalById.get(p.id_jadwal);
        const idPaket = jadwal ? jadwal.id_paket : null;
        const paket = idPaket != null ? paketById.get(idPaket) : null;
        const namaPaket = paket ? paket.nama_paket : '[ISI]';
        const key = idPaket ?? '[ISI]';
        const entri = rekap.get(key) ?? {
            id_paket: idPaket,
            nama_paket: namaPaket,
            reservasi: 0,
            pengunjung: 0,
        };
        entri.reservasi += 1;
        entri.pengunjung += Number(p.jumlah_pengunjung) || 0;
        rekap.set(key, entri);
    }

    return Array.from(rekap.values())
        .filter((r) => r.reservasi > 0)
        .sort((a, b) => b.reservasi - a.reservasi || b.pengunjung - a.pengunjung);
}

export function persenBatang(daftar) {
    const nilai = daftar.map((x) => (typeof x === 'number' ? x : Number(x?.n) || 0));
    const maks = Math.max(0, ...nilai);
    if (maks === 0) return nilai.map(() => 0);
    return nilai.map((v) => Math.round((v / maks) * 100));
}

export function rupiah() {
    return 'Harga menyusul';
}

function formatPendapatan(nilai) {
    const angka = Number(nilai);
    if (!angka || Number.isNaN(angka) || angka <= 0) return 'Rp0';
    return `Rp${Math.round(angka).toLocaleString('id-ID')}`;
}

const DAFTAR_PERIODE = Array.from(
    new Set(PEMESANAN.map((p) => periodeDari(p.tanggal_pemesanan)).filter(Boolean)),
).sort((a, b) => b.localeCompare(a));

export default function Laporan({ laporan }) {
    const isLive = Boolean(laporan);
    const [periodeMock, setPeriodeMock] = useState(DAFTAR_PERIODE[0] ?? '');

    const daftarPeriode = isLive ? laporan.daftarPeriode : DAFTAR_PERIODE;
    const periode = isLive ? laporan.periodeAktif : periodeMock;
    const daftarMock = pemesananPeriode(PEMESANAN, periodeMock);
    const labelPeriode = bulanLabel(periode);

    const total = isLive ? laporan.summary : ringkas(daftarMock);
    const mingguan = isLive ? laporan.mingguan : perMinggu(daftarMock);
    const persen = persenBatang(mingguan);
    const maksMinggu = Math.max(0, ...mingguan.map((m) => m.n));
    const rekap = isLive ? laporan.rekapPaket : perPaket(daftarMock);
    const labelGrafik = `Pemesanan per minggu: ${mingguan.map((m) => `${m.label} ${m.n}`).join(', ')}`;

    function pilihPeriode(val) {
        if (!isLive) {
            setPeriodeMock(val);
            return;
        }
        router.visit(`/admin/laporan?periode=${encodeURIComponent(val)}`);
    }

    return (
        <AdminLayout judul="Laporan">
            <div className="lpr">
                <h1 className="adm__h1">Laporan</h1>
                <p className="lpr__sub">Rekap kunjungan &amp; pendapatan · {labelPeriode.judul}</p>
                {!isLive ? (
                    <p className="lpr__note">
                        [CONTOH] Angka di halaman ini dihitung dari data dummy resources/js/mock/ — belum terhubung ke basis data.
                    </p>
                ) : null}

                <div className="lpr__bar">
                    <div className="lpr__filter">
                        <label className="sr-only" htmlFor="lpr-periode">Periode laporan</label>
                        <select
                            id="lpr-periode"
                            className="lpr__select"
                            value={periode}
                            onChange={(e) => pilihPeriode(e.target.value)}
                        >
                            {daftarPeriode.map((p) => (
                                <option key={p} value={p}>{bulanLabel(p).rentang}</option>
                            ))}
                        </select>
                    </div>

                    <div className="lpr__ekspor">
                        {isLive ? (
                            <a href={laporan.exportUrl} className="ui-btn ui-btn--primary">
                                Unduh CSV
                            </a>
                        ) : (
                            <>
                                <Button
                                    variant="secondary"
                                    disabled
                                    aria-disabled="true"
                                    aria-describedby="lpr-ekspor-hint"
                                >
                                    Ekspor PDF
                                </Button>
                                <Button
                                    variant="primary"
                                    disabled
                                    aria-disabled="true"
                                    aria-describedby="lpr-ekspor-hint"
                                >
                                    Ekspor Excel
                                </Button>
                                <span id="lpr-ekspor-hint" className="sr-only">
                                    Mode prototipe — ekspor belum tersedia.
                                </span>
                            </>
                        )}
                    </div>
                </div>

                <div className="lpr__kartu-grid">
                    <div className="lpr__kartu">
                        <p className="lpr__kartu-label">Total pemesanan</p>
                        <p className="lpr__kartu-nilai">{total.reservasi}</p>
                    </div>
                    <div className="lpr__kartu">
                        <p className="lpr__kartu-label">Total pengunjung</p>
                        <p className="lpr__kartu-nilai">{total.pengunjung}</p>
                    </div>
                    <div className="lpr__kartu">
                        <p className="lpr__kartu-label">Pendapatan</p>
                        <p className="lpr__kartu-nilai">
                            {isLive ? formatPendapatan(total.pendapatan) : rupiah(0)}
                        </p>
                    </div>
                </div>

                <section className="lpr__grafik">
                    <h2 className="lpr__label">PEMESANAN PER MINGGU</h2>
                    <div className="lpr__grafik-head">
                        <p className="lpr__nilai">{total.reservasi} pemesanan</p>
                        <p className="lpr__periode">{labelPeriode.judul}</p>
                    </div>

                    <div className="lpr__chart" role="img" aria-label={labelGrafik}>
                        {mingguan.map((m, i) => {
                            const tertinggi = maksMinggu > 0 && m.n === maksMinggu;
                            return (
                                <div className="lpr__bar" key={m.label}>
                                    <span className="lpr__bar-n">{m.n}</span>
                                    <span className="lpr__bar-wadah">
                                        {/* Satu-satunya style= yang diizinkan (§3.6): tinggi batang berasal dari data dinamis (compositor scaleY). */}
                                        <span
                                            className={`lpr__bar-isi${tertinggi ? ' lpr__bar-isi--maks' : ''}`}
                                            style={{ transform: `scaleY(${Math.max(0.015, (persen[i] || 0) / 100)})` }}
                                        />
                                    </span>
                                    <span className="lpr__bar-label">{m.label}</span>
                                </div>
                            );
                        })}
                    </div>
                    <p className="lpr__catatan">Batang kuning = minggu dengan pemesanan terbanyak.</p>
                </section>

                <section className="lpr__tabel-blok">
                    <div className="lpr__tabel-head">
                        <h2 className="lpr__label">REKAP PER PAKET</h2>
                        <p className="lpr__total">
                            Total {total.reservasi} pemesanan · {total.pengunjung} pengunjung
                        </p>
                    </div>

                    <div className="lpr__scroll" tabIndex={0} role="region" aria-label="Rekap per paket">
                        <table className="lpr__table">
                            <caption className="sr-only">
                                {isLive ? 'Rekap pemesanan per paket' : 'Rekap pemesanan per paket [CONTOH]'}
                            </caption>
                            <colgroup>
                                <col />
                                <col />
                                <col />
                                <col />
                            </colgroup>
                            <thead>
                                <tr>
                                    <th scope="col">PAKET</th>
                                    <th scope="col" className="num">RESERVASI</th>
                                    <th scope="col" className="num">PENGUNJUNG</th>
                                    <th scope="col" className="num">PENDAPATAN</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rekap.length ? rekap.map((r) => (
                                    <tr key={r.id_paket ?? r.nama_paket}>
                                        <td className="lpr__paket">{r.nama_paket}</td>
                                        <td className="num">{r.reservasi}</td>
                                        <td className="num">{r.pengunjung}</td>
                                        <td className="num">{isLive ? formatPendapatan(r.pendapatan) : rupiah(0)}</td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan="4" className="td-empty">
                                            <div className="ui-empty">
                                                <span className="ui-empty__icon" aria-hidden="true">
                                                    <Icon name="info" size={18} />
                                                </span>
                                                <p className="ui-empty__text">Tidak ada pemesanan pada periode ini.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                <footer className="lpr__foot">
                    <span>Bali Mesari Farm · Panel Pengelola v1.0</span>
                    <span>{isLive ? 'Terhubung ke basis data' : 'Data diperbarui [CONTOH] 12.40 WITA'}</span>
                </footer>
            </div>
        </AdminLayout>
    );
}
