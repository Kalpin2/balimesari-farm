import { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import Icon from '../../Components/Icon';
import { PAKET } from '../../mock/paket';
import { JADWAL } from '../../mock/jadwal';
import { PEMESANAN, PENGUNJUNG } from '../../mock/pemesanan';

/*
 * H03 + B07 — Dashboard Admin (Bento Layout · 100% BMF Design Tokens).
 * Baris 1: 4 Kartu KPI dengan icon-badge & indikator tren.
 * Baris 2: Bento Grid 3 Kolom (Smooth SVG Area/Line Trend · Aktivitas Mingguan Radar · Peringatan Kuota & Aksi).
 * Baris 3: Tabel Reservasi Terbaru gaya Recent Orders.
 */
const HARI_INI = '2026-11-09';
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tanggalID = (iso) => {
    if (!iso) return '—';
    const parts = String(iso).slice(0, 10).split('-');
    if (parts.length !== 3) return iso;
    return `${parseInt(parts[2], 10)} ${BULAN[parseInt(parts[1], 10) - 1]} ${parts[0]}`;
};
const jamID = (jam) => String(jam || '').slice(0, 5).replace(':', '.');

function formatTotalRp(nilai) {
    const angka = Number(nilai);
    if (Number.isNaN(angka) || angka <= 0) return 'Rp0';
    return `Rp${Math.round(angka).toLocaleString('id-ID')}`;
}

function formatRingkasRp(nilai) {
    const n = Number(nilai) || 0;
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}jt`;
    if (n >= 1_000) return `${Math.round(n / 1_000)}rb`;
    return String(Math.round(n));
}

function labelJadwalMock(idJadwal) {
    const j = JADWAL.find((x) => x.id_jadwal === idJadwal);
    const p = j && PAKET.find((x) => x.id_paket === j.id_paket);
    if (!j || !p) return '[ISI]';
    return `${tanggalID(j.tanggal)} · ${jamID(j.jam_mulai)}–${jamID(j.jam_selesai)} · ${p.nama_paket}`;
}

const idTampil = (id) => `PM-${String(id).padStart(3, '0')}`;

const STATUS = {
    menunggu: { label: 'Menunggu', icon: 'clock', cls: 'menunggu' },
    lunas: { label: 'Lunas', icon: 'check', cls: 'lunas' },
    batal: { label: 'Batal', icon: 'close', cls: 'batal' },
    refund_requested: { label: 'Ajukan Refund', icon: 'alert', cls: 'menunggu' },
    refunded: { label: 'Di-refund', icon: 'info', cls: 'batal' },
};

function BadgeStatus({ status, paymentStatus }) {
    const key = paymentStatus === 'refund_requested'
        ? 'refund_requested'
        : paymentStatus === 'refunded'
            ? 'refunded'
            : status;
    const s = STATUS[key] ?? { label: '[ISI]', icon: 'info', cls: '' };
    return (
        <span className={`dsh__badge${s.cls ? ` dsh__badge--${s.cls}` : ''}`}>
            <Icon name={s.icon} size={13} />
            {s.label}
        </span>
    );
}

/** Smooth SVG Line/Area Trend Chart (100% BMF CSS variables). */
function RevenueAreaChart({ data }) {
    const [activeIdx, setActiveIdx] = useState(null);
    const series = Array.isArray(data) && data.length > 0 ? data : [];
    const values = series.map((d) => Number(d.pendapatan || 0));
    const maxVal = Math.max(100000, ...values);
    const niceMax = Math.ceil(maxVal / 100000) * 100000;

    const W = 540;
    const H = 220;
    const padL = 52;
    const padR = 18;
    const padT = 18;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const count = Math.max(1, series.length);

    const pts = series.map((d, idx) => {
        const x = padL + (count > 1 ? (idx / (count - 1)) * plotW : plotW / 2);
        const y = padT + plotH - (niceMax > 0 ? (Number(d.pendapatan || 0) / niceMax) * plotH : 0);
        return { x, y, item: d };
    });

    // Smooth cubic bezier path
    const linePath = pts.reduce((acc, pt, i) => {
        if (i === 0) return `M ${pt.x} ${pt.y}`;
        const prev = pts[i - 1];
        const cx = (prev.x + pt.x) / 2;
        return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    }, '');

    const areaPath = pts.length > 0
        ? `${linePath} L ${pts[pts.length - 1].x} ${padT + plotH} L ${pts[0].x} ${padT + plotH} Z`
        : '';

    const hovered = activeIdx !== null ? pts[activeIdx] : null;
    const tooltipLeftPct = hovered ? Math.min(78, Math.max(22, (hovered.x / W) * 100)) : 50;
    const ticks = [0, 0.33, 0.66, 1].map((r) => Math.round(niceMax * r));

    return (
        <div className="dsh-chart-wrap" onMouseLeave={() => setActiveIdx(null)}>
            {hovered ? (
                <div className="lpr-tooltip" style={{ left: `${tooltipLeftPct}%` }} role="status">
                    <p className="lpr-tooltip__title">{hovered.item.fullLabel}</p>
                    <p className="lpr-tooltip__row">
                        <span>Pendapatan</span>
                        <strong>{formatTotalRp(hovered.item.pendapatan)}</strong>
                    </p>
                    <p className="lpr-tooltip__row">
                        <span>Pemesanan</span>
                        <strong>{hovered.item.pemesanan} · {hovered.item.pengunjung} org</strong>
                    </p>
                </div>
            ) : null}

            <svg className="lpr-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Grafik tren pendapatan 6 bulan terakhir">
                <defs>
                    <linearGradient id="bmfAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" style={{ stopColor: 'var(--primary)', stopOpacity: 0.28 }} />
                        <stop offset="100%" style={{ stopColor: 'var(--primary)', stopOpacity: 0.02 }} />
                    </linearGradient>
                </defs>

                {ticks.map((t) => {
                    const y = padT + plotH - (niceMax > 0 ? (t / niceMax) * plotH : 0);
                    return (
                        <g key={t}>
                            <line x1={padL} y1={y} x2={W - padR} y2={y} className="lpr-svg__grid" />
                            <text x={padL - 8} y={y + 4} textAnchor="end" className="lpr-svg__y">
                                {formatRingkasRp(t)}
                            </text>
                        </g>
                    );
                })}

                {areaPath ? <path d={areaPath} fill="url(#bmfAreaGrad)" /> : null}
                {linePath ? <path d={linePath} fill="none" className="dsh-area__line" /> : null}

                {pts.map((pt, idx) => {
                    const isActive = activeIdx === idx;
                    return (
                        <g
                            key={pt.item.ym}
                            className="lpr-svg__col"
                            tabIndex={0}
                            onMouseEnter={() => setActiveIdx(idx)}
                            onClick={() => setActiveIdx((prev) => (prev === idx ? null : idx))}
                            onFocus={() => setActiveIdx(idx)}
                            onBlur={() => setActiveIdx(null)}
                        >
                            {isActive ? (
                                <line x1={pt.x} y1={padT} x2={pt.x} y2={padT + plotH} className="dsh-area__guide" />
                            ) : null}
                            <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={isActive ? 5.5 : 3.5}
                                className={`dsh-area__dot${isActive ? ' dsh-area__dot--on' : ''}`}
                            />
                            <rect
                                x={pt.x - (plotW / count) / 2}
                                y={padT}
                                width={plotW / count}
                                height={plotH}
                                fill="transparent"
                            />
                            <text
                                x={pt.x}
                                y={H - 8}
                                textAnchor="middle"
                                className={`lpr-svg__x${isActive ? ' lpr-svg__x--on' : ''}`}
                            >
                                {pt.item.label}
                            </text>
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

/** Compact Radar Polygon for Weekly Day-of-Week Activity (100% BMF tokens). */
function WeeklyRadarChart({ data }) {
    const items = Array.isArray(data) && data.length === 7
        ? data
        : [
            { label: 'Sen', n: 0 }, { label: 'Sel', n: 0 }, { label: 'Rab', n: 0 },
            { label: 'Kam', n: 0 }, { label: 'Jum', n: 0 }, { label: 'Sab', n: 0 }, { label: 'Min', n: 0 },
        ];
    const maxN = Math.max(4, ...items.map((d) => Number(d.n || 0)));
    const cx = 110;
    const cy = 110;
    const R = 72;

    const pointFor = (idx, ratio) => {
        const angle = (Math.PI * 2 * idx) / 7 - Math.PI / 2;
        return [cx + Math.cos(angle) * R * ratio, cy + Math.sin(angle) * R * ratio];
    };

    const rings = [0.25, 0.5, 0.75, 1];
    const dataPoly = items
        .map((d, idx) => {
            const ratio = Math.max(0.12, (Number(d.n || 0) / maxN));
            return pointFor(idx, ratio).join(',');
        })
        .join(' ');

    return (
        <svg className="dsh-radar" viewBox="0 0 220 220" role="img" aria-label="Distribusi aktivitas pemesanan per hari">
            {rings.map((r) => (
                <polygon
                    key={r}
                    points={items.map((_, idx) => pointFor(idx, r).join(',')).join(' ')}
                    className="dsh-radar__ring"
                />
            ))}
            {items.map((d, idx) => {
                const [x, y] = pointFor(idx, 1);
                const [lx, ly] = pointFor(idx, 1.2);
                return (
                    <g key={d.label}>
                        <line x1={cx} y1={cy} x2={x} y2={y} className="dsh-radar__axis" />
                        <text x={lx} y={ly + 4} textAnchor="middle" className="lpr-svg__x">
                            {d.label}
                        </text>
                    </g>
                );
            })}
            <polygon points={dataPoly} className="dsh-radar__poly" />
            {items.map((d, idx) => {
                const ratio = Math.max(0.12, (Number(d.n || 0) / maxN));
                const [x, y] = pointFor(idx, ratio);
                return <circle key={`pt-${d.label}`} cx={x} cy={y} r="3" className="dsh-radar__dot" />;
            })}
        </svg>
    );
}

export default function Dashboard({
    stats,
    revenueTrend = [],
    aktivitasMingguan = [],
    jadwalMendatang = [],
    pemesananTerbaru,
}) {
    const page = usePage();
    const adminName = page?.props?.auth?.admin?.nama || 'Admin';
    const isLive = Boolean(stats) && Array.isArray(pemesananTerbaru);

    const pendapatanIni = Number(stats?.pendapatanBulanIni || 0);
    const pendapatanLalu = Number(stats?.pendapatanBulanLalu || 0);
    const trenPendapatan = pendapatanLalu > 0
        ? Math.round(((pendapatanIni - pendapatanLalu) / pendapatanLalu) * 100)
        : null;

    const pesanIni = Number(stats?.pemesananBulanIni ?? stats?.pemesananHariIni ?? 0);
    const pesanLalu = Number(stats?.pemesananBulanLalu ?? 0);
    const trenPesan = pesanLalu > 0
        ? Math.round(((pesanIni - pesanLalu) / pesanLalu) * 100)
        : null;

    const refundCount = Number(stats?.pengajuanRefund || 0);
    const pendingCount = Number(stats?.menungguVerifikasi || 0);

    const kpiCards = isLive
        ? [
            {
                label: 'Pendapatan Bulan Ini',
                nilai: formatTotalRp(pendapatanIni),
                trend: trenPendapatan !== null ? `${trenPendapatan >= 0 ? '↑' : '↓'} ${Math.abs(trenPendapatan)}% vs bln lalu` : 'Bersih non-refund',
                trendTone: trenPendapatan === null ? 'neutral' : (trenPendapatan >= 0 ? 'ok' : 'danger'),
                icon: 'chart',
            },
            {
                label: 'Pemesanan Bulan Ini',
                nilai: String(pesanIni),
                trend: trenPesan !== null ? `${trenPesan >= 0 ? '↑' : '↓'} ${Math.abs(trenPesan)}% vs bln lalu` : `${stats.pemesananHariIni} hari ini`,
                trendTone: trenPesan === null ? 'ok' : (trenPesan >= 0 ? 'ok' : 'danger'),
                icon: 'ticket',
            },
            {
                label: 'Menunggu & Refund',
                nilai: String(pendingCount + refundCount),
                trend: `${pendingCount} pending · ${refundCount} refund`,
                trendTone: refundCount > 0 ? 'warn' : 'neutral',
                icon: 'credit-card',
            },
            {
                label: 'Total Pengunjung',
                nilai: String(stats.totalPengunjungBulanIni ?? 0),
                trend: stats.totalKuotaHariIni > 0
                    ? `Okupansi hari ini ${stats.okupansiHariIniPct ?? 0}%`
                    : `Sisa ${stats.sisaKuotaHariIni} kuota hari ini`,
                trendTone: 'ok',
                icon: 'user',
            },
        ]
        : [
            { label: 'Pendapatan Bulan Ini', nilai: 'Rp0', trend: 'Mode prototipe', trendTone: 'neutral', icon: 'chart' },
            { label: 'Pemesanan Hari Ini', nilai: '2', trend: tanggalID(HARI_INI), trendTone: 'ok', icon: 'ticket' },
            { label: 'Menunggu & Refund', nilai: '1', trend: '1 pending', trendTone: 'warn', icon: 'credit-card' },
            { label: 'Sisa Kuota Hari Ini', nilai: '14/20', trend: '70% tersedia', trendTone: 'ok', icon: 'user' },
        ];

    const daftarPemesanan = isLive ? pemesananTerbaru : PEMESANAN;

    return (
        <AdminLayout judul="Dashboard">
            <div className="dsh-v2">
                <header className="dsh-v2__hero">
                    <div>
                        <h1 className="adm__h1">Selamat datang, {adminName}</h1>
                        <p className="adm__note">
                            {isLive
                                ? `Anda memiliki ${stats.pemesananHariIni} pemesanan hari ini dan ${refundCount} pengajuan refund menunggu tinjauan.`
                                : 'Angka di halaman ini [CONTOH] — belum terhubung ke basis data.'}
                        </p>
                    </div>
                    {isLive ? (
                        <div className="dsh-v2__hero-aksi">
                            <Button variant="primary" href="/admin/jadwal">Kelola Jadwal</Button>
                            <Button variant="secondary" href="/admin/laporan">Lihat Laporan</Button>
                        </div>
                    ) : null}
                </header>

                {/* Baris 1: 4 Kartu KPI */}
                <section className="adm-kpis" aria-label="Ringkasan metrik utama">
                    {kpiCards.map((k) => (
                        <article key={k.label} className="adm-kpi">
                            <div className="adm-kpi__main">
                                <span className="adm-kpi__label">{k.label}</span>
                                <p className="adm-kpi__val">{k.nilai}</p>
                                <span className={`adm-kpi__trend adm-kpi__trend--${k.trendTone}`}>
                                    {k.trend}
                                </span>
                            </div>
                            <span className="adm-kpi__ico" aria-hidden="true">
                                <Icon name={k.icon} size={18} />
                            </span>
                        </article>
                    ))}
                </section>

                {/* Baris 2: Bento Grid 3 Kolom (50% Trend · 25% Weekly Radar · 25% Peringatan Kuota & Aksi) */}
                {isLive ? (
                    <section className="dsh-bento" aria-label="Analitik dan peringatan operasional">
                        <article className="adm-card dsh-bento__trend">
                            <div className="adm-card__head">
                                <div>
                                    <h2 className="adm-card__title">Tren Pendapatan</h2>
                                    <p className="adm-card__sub">6 bulan terakhir (bersih non-refund)</p>
                                </div>
                                <Link href="/admin/laporan?mode=bulanan" className="adm-card__link">
                                    Detail ›
                                </Link>
                            </div>
                            <RevenueAreaChart data={revenueTrend} />
                        </article>

                        <article className="adm-card dsh-bento__radar">
                            <div className="adm-card__head">
                                <div>
                                    <h2 className="adm-card__title">Aktivitas Mingguan</h2>
                                    <p className="adm-card__sub">Sebaran hari pemesanan</p>
                                </div>
                            </div>
                            <WeeklyRadarChart data={aktivitasMingguan} />
                        </article>

                        <article className="adm-card dsh-bento__alerts">
                            <div className="adm-card__head">
                                <div>
                                    <h2 className="adm-card__title">Peringatan Kuota &amp; Aksi</h2>
                                    <p className="adm-card__sub">Sesi terbatas &amp; refund</p>
                                </div>
                                <Link href="/admin/jadwal" className="adm-card__link">
                                    Atur ›
                                </Link>
                            </div>

                            <ul className="dsh-alerts">
                                {refundCount > 0 ? (
                                    <li className="dsh-alert-row dsh-alert-row--warn">
                                        <div>
                                            <p className="dsh-alert-row__title">Pengajuan Refund</p>
                                            <p className="dsh-alert-row__sub">Menunggu keputusan admin</p>
                                        </div>
                                        <Link href="/admin/pembayaran?tab=refund_requested" className="dsh-alert-pill dsh-alert-pill--danger">
                                            {refundCount} ajuan
                                        </Link>
                                    </li>
                                ) : null}

                                {jadwalMendatang.length === 0 ? (
                                    <li className="dsh-alert-row">
                                        <p className="dsh-alert-row__sub">Belum ada sesi mendatang.</p>
                                    </li>
                                ) : jadwalMendatang.map((j) => {
                                    const low = j.sisa_kuota <= 5;
                                    return (
                                        <li key={j.id_jadwal} className="dsh-alert-row">
                                            <div className="dsh-alert-row__info">
                                                <p className="dsh-alert-row__title">{j.paket}</p>
                                                <p className="dsh-alert-row__sub">
                                                    {tanggalID(j.tanggal)} · {jamID(j.jam_mulai)}
                                                </p>
                                            </div>
                                            <span className={`dsh-alert-pill${low ? ' dsh-alert-pill--danger' : ' dsh-alert-pill--ok'}`}>
                                                {j.sisa_kuota === 0 ? 'Penuh' : `Sisa ${j.sisa_kuota}`}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </article>
                    </section>
                ) : null}

                {/* Baris 3: Reservasi Terbaru (Recent Orders style) */}
                <section className="adm-card" aria-labelledby="dsh-terbaru">
                    <div className="adm-card__head">
                        <div>
                            <h2 id="dsh-terbaru" className="adm-card__title">Reservasi Terbaru</h2>
                            <p className="adm-card__sub">Aktivitas pemesanan &amp; pembayaran terkini</p>
                        </div>
                        {isLive ? (
                            <Button variant="secondary" size="sm" href="/admin/pembayaran">
                                Semua Reservasi
                            </Button>
                        ) : null}
                    </div>

                    {daftarPemesanan.length === 0 ? (
                        <div className="ui-empty">
                            <span className="ui-empty__icon" aria-hidden="true">
                                <Icon name="calendar" size={18} />
                            </span>
                            <p className="ui-empty__text">
                                {isLive ? 'Belum ada pemesanan tercatat.' : 'Belum ada pemesanan pada contoh ini.'}
                            </p>
                        </div>
                    ) : (
                        <div className="dsh__scroll">
                            <table className="dsh__table">
                                <caption className="sr-only">
                                    Daftar pemesanan terbaru pengunjung Bali Mesari Farm.
                                </caption>
                                <thead>
                                    <tr>
                                        <th scope="col">KODE</th>
                                        <th scope="col">PENGUNJUNG</th>
                                        <th scope="col">PAKET &amp; JADWAL</th>
                                        <th scope="col" className="num">TAMU</th>
                                        <th scope="col" className="num">TOTAL</th>
                                        <th scope="col">STATUS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {daftarPemesanan.map((p) => {
                                        if (isLive) {
                                            const jdw = p.tanggal_kunjungan
                                                ? `${p.paket} · ${tanggalID(p.tanggal_kunjungan)} (${jamID(p.jam_mulai)})`
                                                : p.paket;
                                            return (
                                                <tr key={p.id_pemesanan}>
                                                    <td>
                                                        <Link href={`/admin/pembayaran?q=${encodeURIComponent(p.kode)}`} className="dsh__kode-link">
                                                            {p.kode}
                                                        </Link>
                                                    </td>
                                                    <td><strong>{p.pengunjung}</strong></td>
                                                    <td>
                                                        {jdw}
                                                        {p.catatan ? (
                                                            <span className="dsh__catatan">Catatan: {p.catatan}</span>
                                                        ) : null}
                                                    </td>
                                                    <td className="num">{p.jumlah_pengunjung} org</td>
                                                    <td className="num">{formatTotalRp(p.total_biaya)}</td>
                                                    <td><BadgeStatus status={p.status} paymentStatus={p.payment_status} /></td>
                                                </tr>
                                            );
                                        }

                                        const u = PENGUNJUNG.find((x) => x.id_pengunjung === p.id_pengunjung);
                                        return (
                                            <tr key={p.id_pemesanan}>
                                                <td>{idTampil(p.id_pemesanan)}</td>
                                                <td>{u ? u.nama : '[ISI]'}</td>
                                                <td>{labelJadwalMock(p.id_jadwal)}</td>
                                                <td className="num">{p.jumlah_pengunjung} org</td>
                                                <td className="num">Harga menyusul</td>
                                                <td><BadgeStatus status={p.status} /></td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </AdminLayout>
    );
}
