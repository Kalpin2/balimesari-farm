import { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import Icon from '../../Components/Icon';
import PEMESANAN from '../../mock/pemesanan';
import PAKET from '../../mock/paket';
import JADWAL from '../../mock/jadwal';

/*
 * H09 + B07 — Laporan Admin (Interactive SVG Chart + Mingguan / Bulanan / Tahunan).
 */
const BULAN_PANJANG = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const BULAN_PENDEK = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const MODE_TABS = [
    { key: 'mingguan', label: 'Per Minggu' },
    { key: 'bulanan', label: 'Per Bulan' },
    { key: 'tahunan', label: 'Per Tahun' },
];

export function periodeDari(iso) {
    if (typeof iso !== 'string' || iso.length < 7) return '';
    return iso.slice(0, 7);
}

export function bulanLabel(periode) {
    if (typeof periode !== 'string' || !/^\d{4}-\d{2}$/.test(periode)) {
        return { judul: '-', rentang: '-' };
    }
    const tahun = Number(periode.slice(0, 4));
    const idx = Number(periode.slice(5, 7)) - 1;
    const panjang = BULAN_PANJANG[idx];
    const pendek = BULAN_PENDEK[idx];
    if (!panjang || !pendek) return { judul: '-', rentang: '-' };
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
    return { reservasi: daftar.length, pengunjung, pendapatan: 0 };
}

export function perMinggu(daftar) {
    const hasil = [
        { label: 'Minggu 1', n: 0, pengunjung: 0, pendapatan: 0 },
        { label: 'Minggu 2', n: 0, pengunjung: 0, pendapatan: 0 },
        { label: 'Minggu 3', n: 0, pengunjung: 0, pendapatan: 0 },
        { label: 'Minggu 4', n: 0, pengunjung: 0, pendapatan: 0 },
    ];
    for (const p of daftar) {
        const hari = Number(String(p.tanggal_pemesanan || '').slice(8, 10));
        const idx = hari <= 7 ? 0 : hari <= 14 ? 1 : hari <= 21 ? 2 : 3;
        if (hari >= 1 && hari <= 31) {
            hasil[idx].n += 1;
            hasil[idx].pengunjung += Number(p.jumlah_pengunjung) || 0;
        }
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
        const namaPaket = paket ? paket.nama_paket : '-';
        const key = idPaket ?? '-';
        const entri = rekap.get(key) ?? {
            id_paket: idPaket,
            nama_paket: namaPaket,
            reservasi: 0,
            pengunjung: 0,
            pendapatan: 0,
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
    if (!angka || Number.isNaN(angka) || angka <= 0) return 'Rp 0';
    return `Rp ${Math.round(angka).toLocaleString('id-ID')}`;
}

function formatRingkasRp(nilai) {
    const n = Number(nilai) || 0;
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}jt`;
    if (n >= 1_000) return `${Math.round(n / 1_000)}rb`;
    return String(Math.round(n));
}

function niceMax(rawMax, isCurrency) {
    if (rawMax <= 0) return isCurrency ? 100000 : 4;
    if (!isCurrency) {
        return Math.max(4, Math.ceil(rawMax / 4) * 4);
    }
    const mag = 10 ** Math.floor(Math.log10(rawMax));
    const norm = rawMax / mag;
    const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
    return step * mag;
}

const DAFTAR_PERIODE = Array.from(
    new Set(PEMESANAN.map((p) => periodeDari(p.tanggal_pemesanan)).filter(Boolean)),
).sort((a, b) => b.localeCompare(a));

function InteractiveReportChart({ series, metric, isLive }) {
    const [activeIdx, setActiveIdx] = useState(null);

    const isCurrency = metric === 'pendapatan';
    const values = series.map((item) => (isCurrency ? Number(item.pendapatan || 0) : Number(item.n || 0)));
    const rawMax = Math.max(0, ...values);
    const yMax = niceMax(rawMax, isCurrency);
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(yMax * r));

    // SVG coordinate space
    const W = 760;
    const H = 278;
    const padL = isCurrency ? 58 : 38;
    const padR = 20;
    const padT = 28;
    const padB = 38;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const count = Math.max(1, series.length);
    const slotW = plotW / count;
    const barW = Math.min(48, Math.max(16, slotW * 0.52));

    const hovered = activeIdx !== null ? series[activeIdx] : null;
    const rawPct = activeIdx !== null ? ((padL + activeIdx * slotW + slotW / 2) / W) * 100 : 50;
    const tooltipAlign = rawPct < 24
        ? { left: '8px', transform: 'translateX(0)' }
        : rawPct > 76
            ? { right: '8px', left: 'auto', transform: 'translateX(0)' }
            : { left: `${rawPct}%`, transform: 'translateX(-50%)' };

    return (
        <div className="lpr-svg-wrap" onMouseLeave={() => setActiveIdx(null)}>
            {hovered ? (
                <div
                    className="lpr-tooltip"
                    style={tooltipAlign}
                    role="status"
                >
                    <p className="lpr-tooltip__title">{hovered.label}</p>
                    <p className="lpr-tooltip__row">
                        <span>Pemesanan</span>
                        <strong>{hovered.n}</strong>
                    </p>
                    <p className="lpr-tooltip__row">
                        <span>Pengunjung</span>
                        <strong>{hovered.pengunjung ?? 0} orang</strong>
                    </p>
                    {isLive ? (
                        <p className="lpr-tooltip__row">
                            <span>Pendapatan</span>
                            <strong>{formatPendapatan(hovered.pendapatan)}</strong>
                        </p>
                    ) : null}
                </div>
            ) : null}

            <svg
                className="lpr-svg"
                viewBox={`0 0 ${W} ${H}`}
                role="img"
                aria-label={`Grafik ${isCurrency ? 'pendapatan' : 'pemesanan'}`}
            >
                {/* Horizontal Gridlines & Y-Axis Labels */}
                {ticks.map((tick) => {
                    const y = padT + plotH - (yMax > 0 ? (tick / yMax) * plotH : 0);
                    return (
                        <g key={tick}>
                            <line
                                x1={padL}
                                y1={y}
                                x2={W - padR}
                                y2={y}
                                className="lpr-svg__grid"
                            />
                            <text
                                x={padL - 10}
                                y={y + 4}
                                textAnchor="end"
                                className="lpr-svg__y"
                            >
                                {isCurrency ? formatRingkasRp(tick) : tick}
                            </text>
                        </g>
                    );
                })}

                {/* Bars & X-Axis Labels */}
                {series.map((item, idx) => {
                    const val = values[idx];
                    const h = yMax > 0 ? Math.max(val > 0 ? 4 : 0, (val / yMax) * plotH) : 0;
                    const xCenter = padL + idx * slotW + slotW / 2;
                    const xBar = xCenter - barW / 2;
                    const yBar = padT + plotH - h;
                    const isPeak = rawMax > 0 && val === rawMax;
                    const isActive = activeIdx === idx;

                    return (
                        <g
                            key={item.label}
                            className="lpr-svg__col"
                            tabIndex={0}
                            onMouseEnter={() => setActiveIdx(idx)}
                            onClick={() => setActiveIdx((prev) => (prev === idx ? null : idx))}
                            onFocus={() => setActiveIdx(idx)}
                            onBlur={() => setActiveIdx(null)}
                        >
                            {/* Hover hit area */}
                            <rect
                                x={padL + idx * slotW}
                                y={padT}
                                width={slotW}
                                height={plotH}
                                className={`lpr-svg__hover${isActive ? ' lpr-svg__hover--on' : ''}`}
                                rx="6"
                            />

                            {/* Flat solid data bar (1 BMF accent for peak, calm neutral for others) */}
                            <rect
                                x={xBar}
                                y={yBar}
                                width={barW}
                                height={h}
                                rx="4"
                                fill={isPeak ? 'var(--primary)' : 'var(--border-strong)'}
                                opacity={activeIdx === null || isActive ? 1 : 0.45}
                                className="lpr-svg__bar"
                            />

                            {/* Value label above bar */}
                            {val > 0 ? (
                                <text
                                    x={xCenter}
                                    y={yBar - 8}
                                    textAnchor="middle"
                                    className="lpr-svg__val"
                                >
                                    {isCurrency ? formatRingkasRp(val) : val}
                                </text>
                            ) : null}

                            {/* X-Axis label */}
                            <text
                                x={xCenter}
                                y={H - 12}
                                textAnchor="middle"
                                className={`lpr-svg__x${isActive ? ' lpr-svg__x--on' : ''}`}
                            >
                                {item.label}
                            </text>
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

export default function Laporan({ laporan }) {
    const page = usePage();
    const isSuperadmin = page?.props?.auth?.admin?.role === 'superadmin';
    const isLive = Boolean(laporan);
    const [periodeMock, setPeriodeMock] = useState(DAFTAR_PERIODE[0] ?? '');
    const [metric, setMetric] = useState('pemesanan'); // 'pemesanan' | 'pendapatan'

    const mode = isLive ? (laporan.mode || 'mingguan') : 'mingguan';
    const daftarPeriode = isLive ? laporan.daftarPeriode : DAFTAR_PERIODE;
    const periode = isLive ? laporan.periodeAktif : periodeMock;
    const daftarTahun = isLive ? (laporan.daftarTahun || [String(new Date().getFullYear())]) : [];
    const tahunAktif = isLive ? (laporan.tahunAktif || daftarTahun[0] || '') : '';

    const daftarMock = pemesananPeriode(PEMESANAN, periodeMock);
    const labelPeriode = bulanLabel(periode);

    const total = isLive ? laporan.summary : ringkas(daftarMock);
    const chartSeries = isLive ? (laporan.chartSeries || laporan.mingguan || []) : perMinggu(daftarMock);
    const rekap = isLive ? laporan.rekapPaket : perPaket(daftarMock);

    const subtitle = mode === 'bulanan'
        ? `Tahun ${tahunAktif}`
        : mode === 'tahunan'
            ? 'Perbandingan antar tahun'
            : labelPeriode.judul;

    function gantiMode(nextMode) {
        if (!isLive) return;
        const params = { mode: nextMode };
        if (nextMode === 'mingguan' && periode) params.periode = periode;
        if (nextMode === 'bulanan' && tahunAktif) params.tahun = tahunAktif;
        router.get('/admin/laporan', params, { preserveScroll: true });
    }

    function pilihPeriode(val) {
        if (!isLive) {
            setPeriodeMock(val);
            return;
        }
        router.get('/admin/laporan', { mode: 'mingguan', periode: val }, { preserveScroll: true });
    }

    function pilihTahun(val) {
        if (!isLive) return;
        router.get('/admin/laporan', { mode: 'bulanan', tahun: val }, { preserveScroll: true });
    }

    return (
        <AdminLayout judul="Laporan">
            <div className="lpr">
                <header className="adm-head">
                    <div className="adm-head__copy">
                        <h1 className="adm-head__title">Laporan &amp; Analitik</h1>
                        <p className="adm-head__sub">Rekap kunjungan &amp; pendapatan bersih · {subtitle}</p>
                    </div>
                    {isLive && isSuperadmin ? (
                        <div className="adm-head__actions">
                            <a href={laporan.exportUrl} className="ui-btn ui-btn--primary">
                                Unduh Laporan
                            </a>
                        </div>
                    ) : null}
                </header>

                {!isLive ? (
                    <p className="lpr__note">
                        [CONTOH] Angka di halaman ini dihitung dari data dummy resources/js/mock/ — belum terhubung ke basis data.
                    </p>
                ) : null}

                {/* Period Mode Switcher + Contextual Filter */}
                <div className="lpr__controls">
                    <div className="lpr__mode-tabs" role="tablist" aria-label="Mode periode laporan">
                        {MODE_TABS.map((t) => (
                            <button
                                key={t.key}
                                type="button"
                                role="tab"
                                aria-selected={mode === t.key}
                                className={`lpr__mode-tab${mode === t.key ? ' lpr__mode-tab--on' : ''}`}
                                onClick={() => gantiMode(t.key)}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>

                    {mode === 'mingguan' ? (
                        <div className="lpr__filter">
                            <label className="sr-only" htmlFor="lpr-periode">Bulan laporan</label>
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
                    ) : mode === 'bulanan' ? (
                        <div className="lpr__filter">
                            <label className="sr-only" htmlFor="lpr-tahun">Tahun laporan</label>
                            <select
                                id="lpr-tahun"
                                className="lpr__select"
                                value={tahunAktif}
                                onChange={(e) => pilihTahun(e.target.value)}
                            >
                                {daftarTahun.map((y) => (
                                    <option key={y} value={y}>Tahun {y}</option>
                                ))}
                            </select>
                        </div>
                    ) : (
                        <span className="lpr__year-pill">Semua tahun tercatat</span>
                    )}
                </div>

                {/* Asymmetric Flat Summary (mirrors Dashboard hierarchy) */}
                <section className="lpr-summary-grid" aria-label="Ringkasan laporan">
                    <article className="lpr-hero-card">
                        <span className="adm-metric__label">Pendapatan Bersih</span>
                        <p className="lpr-hero-card__val">
                            {isLive ? formatPendapatan(total.pendapatan) : rupiah(0)}
                        </p>
                        <span className="adm-metric__sub">{subtitle} · Non-refund &amp; non-batal</span>
                    </article>

                    <div className="lpr-sec-group">
                        <div className="lpr-sec-row">
                            <div className="dsh-sec-row__copy">
                                <span className="adm-metric__label">Total Pemesanan</span>
                                <span className="adm-metric__sub">Reservasi periode terpilih</span>
                            </div>
                            <strong className="lpr-sec-row__val">{total.reservasi}</strong>
                        </div>
                        <div className="lpr-sec-row">
                            <div className="dsh-sec-row__copy">
                                <span className="adm-metric__label">Total Pengunjung</span>
                                <span className="adm-metric__sub">Akumulasi peserta</span>
                            </div>
                            <strong className="lpr-sec-row__val">{total.pengunjung} org</strong>
                        </div>
                    </div>
                </section>

                {/* Interactive SVG Chart */}
                <section className="lpr__grafik">
                    <div className="lpr__grafik-top">
                        <div>
                            <h2 className="lpr__label">
                                {mode === 'bulanan'
                                    ? `TREN BULANAN · ${tahunAktif}`
                                    : mode === 'tahunan'
                                        ? 'PERBANDINGAN TAHUNAN'
                                        : `TREN MINGGUAN · ${labelPeriode.judul.toUpperCase()}`}
                            </h2>
                            <p className="lpr__nilai">
                                {metric === 'pendapatan' && isLive
                                    ? formatPendapatan(total.pendapatan)
                                    : `${total.reservasi} pemesanan`}
                            </p>
                        </div>

                        {isLive ? (
                            <div className="lpr__metric-toggle" role="group" aria-label="Pilih metrik grafik">
                                <button
                                    type="button"
                                    className={`lpr__metric-btn${metric === 'pemesanan' ? ' lpr__metric-btn--on' : ''}`}
                                    aria-pressed={metric === 'pemesanan'}
                                    onClick={() => setMetric('pemesanan')}
                                >
                                    Pemesanan
                                </button>
                                <button
                                    type="button"
                                    className={`lpr__metric-btn${metric === 'pendapatan' ? ' lpr__metric-btn--on' : ''}`}
                                    aria-pressed={metric === 'pendapatan'}
                                    onClick={() => setMetric('pendapatan')}
                                >
                                    Pendapatan
                                </button>
                            </div>
                        ) : null}
                    </div>

                    <InteractiveReportChart series={chartSeries} metric={metric} isLive={isLive} />

                    <p className="lpr__catatan">
                        Arahkan kursor atau fokus ke batang grafik untuk detail pemesanan, pengunjung, dan pendapatan. Batang hijau menandai periode tertinggi. Transaksi refund/batal dikecualikan dari pendapatan.
                    </p>
                </section>

                {/* Rekap per Paket */}
                <section className="adm-card adm-card--flush lpr__tabel-blok">
                    <div className="adm-card__meta-bar">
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
                    <span>{isLive ? 'Sistem siap digunakan' : 'Data diperbarui [CONTOH]'}</span>
                </footer>
            </div>
        </AdminLayout>
    );
}
