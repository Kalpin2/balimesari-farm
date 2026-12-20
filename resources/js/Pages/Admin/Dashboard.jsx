import { Suspense, lazy, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import Icon from '../../Components/Icon';
import { PAKET } from '../../mock/paket';
import { JADWAL } from '../../mock/jadwal';
import { PEMESANAN, PENGUNJUNG } from '../../mock/pemesanan';

const QrCheckinModal = lazy(() => import('../../Components/QrCheckinModal'));

/*
 * Admin Dashboard — Ringkasan Operasional Flat (100% BMF Design Tokens).
 * - Header ringkas berkonteks tanpa sapaan generik.
 * - Hierarki asimetris: 1 Hero Primary (Pendapatan + Sparkline SVG flat) + 3 Secondary bertumpuk.
 * - Warna hanya untuk alarm yang butuh tindakan; permukaan flat tanpa box-shadow dekoratif.
 * - Semua angka memakai tabular-nums tanpa desimal ",00".
 */
const HARI_INI = '2026-12-19';
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PANJANG = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const tanggalID = (iso) => {
    if (!iso) return '-';
    const parts = String(iso).slice(0, 10).split('-');
    if (parts.length !== 3) return String(iso);
    const bln = BULAN_PENDEK[parseInt(parts[1], 10) - 1];
    return bln ? `${parseInt(parts[2], 10)} ${bln} ${parts[0]}` : String(iso);
};

const bulanTahunID = (iso) => {
    if (!iso) return '';
    const parts = String(iso).slice(0, 10).split('-');
    if (parts.length < 2) return '';
    const bln = BULAN_PANJANG[parseInt(parts[1], 10) - 1];
    return bln ? `${bln} ${parts[0]}` : '';
};

const jamID = (jam) => String(jam || '').slice(0, 5).replace(':', '.');

function formatRupiah(nilai) {
    const angka = Math.round(Number(nilai) || 0);
    if (angka <= 0) return 'Rp 0';
    return `Rp ${angka.toLocaleString('id-ID')}`;
}

function formatHeroRupiah(nilai) {
    const angka = Math.round(Number(nilai) || 0);
    if (angka >= 10_000_000) {
        const jt = (angka / 1_000_000).toFixed(1).replace('.', ',');
        return `Rp ${jt} jt`;
    }
    return formatRupiah(angka);
}

function labelJadwalMock(idJadwal) {
    const j = JADWAL.find((x) => x.id_jadwal === idJadwal);
    const p = j && PAKET.find((x) => x.id_paket === j.id_paket);
    if (!j || !p) return '-';
    return `${tanggalID(j.tanggal)} · ${jamID(j.jam_mulai)}–${jamID(j.jam_selesai)} · ${p.nama_paket}`;
}

const idTampil = (id) => `PM-${String(id).padStart(3, '0')}`;

const STATUS = {
    menunggu: { label: 'Menunggu', cls: 'neutral' },
    lunas: { label: 'Lunas', cls: 'settled' },
    batal: { label: 'Batal', cls: 'neutral' },
    refund_requested: { label: 'Ajukan Refund', cls: 'warn' },
    refund_processing: { label: 'Proses Refund', cls: 'warn' },
    partially_refunded: { label: 'Refund Parsial', cls: 'warn' },
    refunded: { label: 'Dikembalikan', cls: 'neutral' },
};

function BadgeStatus({ status, paymentStatus }) {
    const key = [
        'refund_requested',
        'refund_processing',
        'partially_refunded',
        'refunded',
    ].includes(paymentStatus)
        ? paymentStatus
        : status;
    const s = STATUS[key] ?? { label: '-', cls: 'neutral' };
    return (
        <span className={`dsh-op-badge dsh-op-badge--${s.cls}`}>
            {s.label}
        </span>
    );
}

/** Flat 1-color SVG sparkline (no gradients, calm baseline, optional hover point). */
function RevenueSparkline({ data, fallbackMonthly = [] }) {
    const [activeIdx, setActiveIdx] = useState(null);

    const series = Array.isArray(data) && data.length > 0
        ? data.map((d) => ({
            key: d.date,
            label: d.label,
            value: Number(d.pendapatan || 0),
            count: Number(d.pemesanan || 0),
        }))
        : (Array.isArray(fallbackMonthly) ? fallbackMonthly : []).map((d) => ({
            key: d.ym,
            label: d.label,
            value: Number(d.pendapatan || 0),
            count: Number(d.pemesanan || 0),
        }));

    if (series.length === 0) {
        return null;
    }

    const values = series.map((d) => d.value);
    const maxVal = Math.max(1, ...values);
    const hasRevenue = values.some((v) => v > 0);

    const W = 520;
    const H = 96;
    const padX = 4;
    const padTop = 14;
    const padBottom = 10;
    const plotW = W - padX * 2;
    const plotH = H - padTop - padBottom;
    const baseY = padTop + plotH;

    const pts = series.map((d, idx) => {
        const x = padX + (series.length > 1 ? (idx / (series.length - 1)) * plotW : plotW / 2);
        const y = hasRevenue ? baseY - (d.value / maxVal) * plotH : baseY - 2;
        return { x, y, item: d };
    });

    const linePath = pts
        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
        .join(' ');

    const active = activeIdx !== null ? pts[activeIdx] : null;
    const tooltipLeftPct = active
        ? Math.min(82, Math.max(18, (active.x / W) * 100))
        : 50;
    const firstLabel = series[0]?.label || '';
    const lastLabel = series[series.length - 1]?.label || '';

    return (
        <div className="dsh-spark" onMouseLeave={() => setActiveIdx(null)}>
            {active ? (
                <div
                    className="dsh-spark__tooltip"
                    style={{ left: `${tooltipLeftPct}%` }}
                    role="status"
                >
                    <span className="dsh-spark__tooltip-date">{active.item.label}</span>
                    <span className="dsh-spark__tooltip-val">{formatRupiah(active.item.value)}</span>
                    <span className="dsh-spark__tooltip-meta">{active.item.count} reservasi</span>
                </div>
            ) : null}

            <div className="dsh-spark__head">
                <span className="dsh-spark__caption">
                    {hasRevenue
                        ? 'Tren pendapatan 14 hari terakhir'
                        : 'Belum ada transaksi lunas 14 hari terakhir'}
                </span>
                <span className="dsh-spark__range">{firstLabel} – {lastLabel}</span>
            </div>

            <svg
                className="dsh-spark__svg"
                viewBox={`0 0 ${W} ${H}`}
                role="img"
                aria-label="Grafik tren pendapatan 14 hari terakhir"
            >
                <line x1={padX} y1={baseY} x2={W - padX} y2={baseY} className="dsh-spark__baseline" />
                <path d={linePath} fill="none" className={hasRevenue ? 'dsh-spark__line' : 'dsh-spark__line dsh-spark__line--flat'} />
                {pts.map((pt, idx) => {
                    const isLast = idx === pts.length - 1 && activeIdx === null;
                    const isHovered = activeIdx === idx;
                    const colW = plotW / Math.max(1, pts.length);
                    return (
                        <g
                            key={pt.item.key || idx}
                            onMouseEnter={() => setActiveIdx(idx)}
                            onFocus={() => setActiveIdx(idx)}
                            onBlur={() => setActiveIdx(null)}
                            tabIndex={0}
                            className="dsh-spark__hit"
                        >
                            {(isHovered || isLast) && hasRevenue ? (
                                <circle
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={isHovered ? 4.5 : 3.5}
                                    className="dsh-spark__dot"
                                />
                            ) : null}
                            <rect
                                x={pt.x - colW / 2}
                                y={0}
                                width={colW}
                                height={H}
                                fill="transparent"
                            />
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

export default function Dashboard({
    stats,
    revenueTrend = [],
    dailyRevenueTrend = [],
    distribusiPaket = [],
    jadwalMendatang = [],
    pemesananTerbaru,
    systemHealth = null,
}) {
    const isLive = Boolean(stats) && Array.isArray(pemesananTerbaru);
    const [scanModalOpen, setScanModalOpen] = useState(false);
    const todayIso = stats?.tanggal || HARI_INI;
    const periodeLabel = bulanTahunID(todayIso);

    const pendapatanIni = Number(stats?.pendapatanBulanIni || 0);
    const pendapatanLalu = Number(stats?.pendapatanBulanLalu || 0);
    const trenPendapatan = pendapatanLalu > 0
        ? Math.round(((pendapatanIni - pendapatanLalu) / pendapatanLalu) * 100)
        : null;
    const transaksiLunas = Number(stats?.transaksiLunasBulanIni ?? 0);
    const refundBulanIni = Number(stats?.refundBulanIni ?? 0);

    const pesanIni = Number(stats?.pemesananBulanIni ?? stats?.pemesananHariIni ?? 0);
    const pengunjungIni = Number(stats?.totalPengunjungBulanIni ?? 0);
    const tiketSiapCheckin = Number(stats?.tiketSiapCheckin ?? 0);
    const pendingCount = Number(stats?.menungguVerifikasi || 0);
    const sisaKuotaHariIni = Number(stats?.sisaKuotaHariIni || 0);
    const totalKuotaHariIni = Number(stats?.totalKuotaHariIni || 0);

    const refundCount = Number(stats?.pengajuanRefund || 0);
    const refundProcessingCount = Number(stats?.refundProcessing || 0);
    const anomaliRefundCount = Number(stats?.anomaliRefundManual || 0);
    const totalRefundQueue = anomaliRefundCount + refundProcessingCount + refundCount;

    const failedJobs = Number(systemHealth?.failed_jobs ?? 0);
    const pendingJobs = Number(systemHealth?.pending_jobs ?? 0);
    const schedulerHealthy = Boolean(systemHealth?.scheduler_healthy);
    const stuckRefunds = Number(systemHealth?.stuck_refund_count ?? 0);
    const manualAnomalies = Number(systemHealth?.manual_refund_anomaly_count ?? 0);
    const healthHasWarning = isLive && systemHealth
        ? (failedJobs > 0 || !schedulerHealthy || stuckRefunds > 0 || manualAnomalies > 0)
        : false;

    const activeAlarms = [];
    if (isLive && anomaliRefundCount > 0) {
        activeAlarms.push({
            key: 'manual-refund',
            tone: 'danger',
            title: 'Perlu Refund Manual',
            detail: `${anomaliRefundCount} kasus pembayaran telat atau ganda terdeteksi otomatis.`,
            href: '/admin/pembayaran',
            cta: 'Tindak lanjuti',
        });
    }
    if (isLive && refundProcessingCount > 0) {
        activeAlarms.push({
            key: 'refund-processing',
            tone: 'warn',
            title: 'Proses Refund Terkunci',
            detail: `${refundProcessingCount} transaksi menunggu konfirmasi akhir dari Midtrans.`,
            href: '/admin/pembayaran?tab=refund_requested',
            cta: 'Periksa status',
        });
    }
    if (isLive && refundCount > 0) {
        activeAlarms.push({
            key: 'refund-request',
            tone: 'warn',
            title: 'Pengajuan Refund Menunggu',
            detail: `${refundCount} pengajuan pengunjung menunggu keputusan pengelola.`,
            href: '/admin/pembayaran?tab=refund_requested',
            cta: 'Tinjau ajuan',
        });
    }
    if (isLive && systemHealth && failedJobs > 0) {
        activeAlarms.push({
            key: 'failed-email',
            tone: 'danger',
            title: 'Email Gagal Terkirim',
            detail: `${failedJobs} email belum berhasil terkirim ke pengunjung.`,
            href: '/admin/pembayaran',
            cta: 'Cek transaksi',
        });
    }
    if (isLive && systemHealth && stuckRefunds > 0 && refundProcessingCount === 0) {
        activeAlarms.push({
            key: 'stuck-refund',
            tone: 'warn',
            title: 'Refund Perlu Pengecekan',
            detail: `${stuckRefunds} proses refund belum menerima konfirmasi akhir.`,
            href: '/admin/pembayaran?tab=refund_requested',
            cta: 'Periksa status',
        });
    }
    if (isLive && systemHealth && manualAnomalies > 0 && anomaliRefundCount === 0) {
        activeAlarms.push({
            key: 'manual-anomaly',
            tone: 'danger',
            title: 'Perlu Refund Manual',
            detail: `${manualAnomalies} anomali pembayaran memerlukan tindak lanjut manual.`,
            href: '/admin/pembayaran',
            cta: 'Tindak lanjuti',
        });
    }
    if (isLive && systemHealth && !schedulerHealthy) {
        activeAlarms.push({
            key: 'scheduler-down',
            tone: 'warn',
            title: 'Pemeriksaan Otomatis Perlu Dicek',
            detail: systemHealth.scheduler_heartbeat_at
                ? `Pembaruan terakhir ${tanggalID(systemHealth.scheduler_heartbeat_at)} · ${String(systemHealth.scheduler_heartbeat_at).slice(11, 16).replace(':', '.')} WITA.`
                : 'Belum ada catatan pemeriksaan otomatis terbaru.',
            href: '/admin/pembayaran',
            cta: 'Buka pembayaran',
        });
    }

    const maxPaketRev = Math.max(
        1,
        ...(Array.isArray(distribusiPaket) ? distribusiPaket.map((p) => Number(p.pendapatan || p.reservasi || 0)) : [0])
    );

    const daftarPemesanan = isLive ? pemesananTerbaru : PEMESANAN;
    const isHeroCompact = pendapatanIni >= 10_000_000;

    return (
        <AdminLayout judul="Ringkasan">
            <div className="dsh-op">
                {/* 1. Header Ringkas Berkonteks */}
                <header className="dsh-op__head">
                    <div>
                        <h1 className="dsh-op__title">Ringkasan</h1>
                        <p className="dsh-op__period">
                            {isLive
                                ? `${periodeLabel} · ${tanggalID(todayIso)} WITA`
                                : `Data contoh · ${tanggalID(HARI_INI)}`}
                        </p>
                    </div>
                    {isLive ? (
                        <div className="dsh-op__actions">
                            <Button
                                variant="secondary"
                                type="button"
                                onClick={() => setScanModalOpen(true)}
                            >
                                <Icon name="camera" size={15} />
                                Check-in QR
                            </Button>
                            <Button variant="primary" href="/admin/jadwal">
                                Kelola Jadwal
                            </Button>
                        </div>
                    ) : null}
                </header>

                {/* Alarm Prioritas — HANYA tampil bila ada tindakan; bila normal cukup indikator hijau tenang */}
                {activeAlarms.length > 0 ? (
                    <section className="dsh-alarms" aria-label="Tindakan prioritas">
                        {activeAlarms.map((alarm) => (
                            <div key={alarm.key} className={`dsh-alarm dsh-alarm--${alarm.tone}`}>
                                <div className="dsh-alarm__main">
                                    <span className={`dsh-alarm__badge dsh-alarm__badge--${alarm.tone}`}>
                                        Perlu tindakan
                                    </span>
                                    <div className="dsh-alarm__text">
                                        <strong>{alarm.title}</strong>
                                        <span>{alarm.detail}</span>
                                    </div>
                                </div>
                                <Link href={alarm.href} className="dsh-alarm__link">
                                    {alarm.cta} ›
                                </Link>
                            </div>
                        ))}
                    </section>
                ) : isLive && systemHealth && !healthHasWarning ? (
                    <p className="dsh-health-inline" role="status">
                        <span className="dsh-health-inline__dot" aria-hidden="true" />
                        Semua layanan berjalan normal
                    </p>
                ) : null}

                {/* 2. Hierarki Asimetris: 1 Hero Primary + 3 Secondary Bertumpuk */}
                <section className="dsh-hero-grid" aria-label="Ringkasan metrik utama">
                    <article className="dsh-primary">
                        <div className="dsh-primary__top">
                            <span className="dsh-label">Pendapatan Bulan Ini</span>
                            {trenPendapatan !== null ? (
                                <span className="dsh-delta">
                                    {trenPendapatan > 0 ? '+' : trenPendapatan < 0 ? '−' : ''}
                                    {Math.abs(trenPendapatan)}% vs bulan lalu
                                </span>
                            ) : null}
                        </div>

                        <p
                            className="dsh-primary__val"
                            title={formatRupiah(pendapatanIni)}
                        >
                            {isLive ? formatHeroRupiah(pendapatanIni) : 'Rp 0'}
                        </p>

                        <p className="dsh-primary__meta">
                            {isLive ? (
                                <>
                                    {isHeroCompact ? <span>{formatRupiah(pendapatanIni)} · </span> : null}
                                    <span>{transaksiLunas} transaksi lunas</span>
                                    {refundBulanIni > 0 ? (
                                        <span> · Refund {formatRupiah(refundBulanIni)}</span>
                                    ) : (
                                        <span> · Bersih non-refund</span>
                                    )}
                                </>
                            ) : (
                                'Belum terhubung ke data transaksi langsung'
                            )}
                        </p>

                        <RevenueSparkline data={dailyRevenueTrend} fallbackMonthly={revenueTrend} />
                    </article>

                    <div className="dsh-secondary" role="region" aria-label="Metrik operasional harian">
                        <Link href="/admin/pembayaran" className="dsh-sec-row">
                            <div className="dsh-sec-row__copy">
                                <span className="dsh-label">Kunjungan Bulan Ini</span>
                                <span className="dsh-sec-row__sub">
                                    {isLive
                                        ? `${pengunjungIni} pengunjung · ${stats.pemesananHariIni} masuk hari ini`
                                        : '2 masuk hari ini'}
                                </span>
                            </div>
                            <strong className="dsh-sec-row__val">{isLive ? pesanIni : 2}</strong>
                        </Link>

                        <Link href="/admin/tiket?status=aktif" className="dsh-sec-row">
                            <div className="dsh-sec-row__copy">
                                <span className="dsh-label">Tiket Siap Check-in</span>
                                <span className="dsh-sec-row__sub">
                                    {isLive
                                        ? `${pendingCount} menunggu bayar · ${totalKuotaHariIni > 0 ? `Sisa ${sisaKuotaHariIni}/${totalKuotaHariIni} kuota` : 'Belum ada sesi hari ini'}`
                                        : 'Sisa 14/20 kuota hari ini'}
                                </span>
                            </div>
                            <strong className="dsh-sec-row__val">{isLive ? tiketSiapCheckin : 1}</strong>
                        </Link>

                        <Link
                            href="/admin/pembayaran?tab=refund_requested"
                            className={`dsh-sec-row${totalRefundQueue > 0 ? ' dsh-sec-row--attn' : ''}`}
                        >
                            <div className="dsh-sec-row__copy">
                                <span className="dsh-sec-row__label-wrap">
                                    <span className="dsh-label">Tindak Lanjut Refund</span>
                                    {totalRefundQueue > 0 ? (
                                        <span className="dsh-inline-badge">Perlu tindakan</span>
                                    ) : null}
                                </span>
                                <span className="dsh-sec-row__sub">
                                    {totalRefundQueue > 0
                                        ? [
                                            anomaliRefundCount > 0 ? `${anomaliRefundCount} manual` : null,
                                            refundProcessingCount > 0 ? `${refundProcessingCount} proses` : null,
                                            refundCount > 0 ? `${refundCount} ajuan` : null,
                                        ].filter(Boolean).join(' · ')
                                        : 'Tidak ada antrean refund'}
                                </span>
                            </div>
                            <strong className={`dsh-sec-row__val${totalRefundQueue > 0 ? ' dsh-sec-row__val--warn' : ''}`}>
                                {isLive ? totalRefundQueue : 0}
                            </strong>
                        </Link>
                    </div>
                </section>

                {/* 3. Grup Bawah: Distribusi Paket (Horizontal Bar Flat) + Reservasi Terbaru */}
                <section className="dsh-lower-grid" aria-label="Distribusi paket dan reservasi terbaru">
                    <article className="dsh-panel">
                        <div className="dsh-panel__head">
                            <div>
                                <h2 className="dsh-panel__title">Distribusi Paket</h2>
                                <p className="dsh-panel__sub">Kontribusi bulan berjalan</p>
                            </div>
                            {isLive ? (
                                <Link href="/admin/laporan" className="dsh-panel__link">
                                    Rincian ›
                                </Link>
                            ) : null}
                        </div>

                        {!isLive || !Array.isArray(distribusiPaket) || distribusiPaket.length === 0 ? (
                            <p className="dsh-empty-inline">Belum ada distribusi paket bulan ini.</p>
                        ) : (
                            <ul className="dsh-bars">
                                {distribusiPaket.map((item, idx) => {
                                    const metric = Number(item.pendapatan || item.reservasi || 0);
                                    const widthPct = Math.max(metric > 0 ? 4 : 0, Math.round((metric / maxPaketRev) * 100));
                                    return (
                                        <li key={item.nama_paket} className="dsh-bar-row">
                                            <div className="dsh-bar-row__top">
                                                <span className="dsh-bar-row__name">{item.nama_paket}</span>
                                                <span className="dsh-bar-row__val">
                                                    {formatRupiah(item.pendapatan)}
                                                    <span className="dsh-bar-row__count"> · {item.reservasi} res</span>
                                                </span>
                                            </div>
                                            <div className="dsh-bar-track" aria-hidden="true">
                                                <div
                                                    className={`dsh-bar-fill${idx === 0 ? ' dsh-bar-fill--lead' : ''}`}
                                                    style={{ width: `${widthPct}%` }}
                                                />
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}

                        {isLive && jadwalMendatang.length > 0 ? (
                            <div className="dsh-upcoming">
                                <div className="dsh-upcoming__head">
                                    <h3 className="dsh-upcoming__title">Kuota Sesi Terdekat</h3>
                                    <Link href="/admin/jadwal" className="dsh-panel__link">Atur ›</Link>
                                </div>
                                <ul className="dsh-upcoming__list">
                                    {jadwalMendatang.slice(0, 4).map((j) => {
                                        const low = Number(j.sisa_kuota) <= 5;
                                        return (
                                            <li key={j.id_jadwal} className="dsh-upcoming__row">
                                                <span className="dsh-upcoming__name">
                                                    {j.paket}
                                                    <span className="dsh-upcoming__time">
                                                        {tanggalID(j.tanggal)} · {jamID(j.jam_mulai)}
                                                    </span>
                                                </span>
                                                <span className={`dsh-quota-pill${low ? ' dsh-quota-pill--warn' : ''}`}>
                                                    {j.sisa_kuota === 0 ? 'Penuh' : `Sisa ${j.sisa_kuota}`}
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        ) : null}
                    </article>

                    <article className="dsh-panel dsh-panel--flush">
                        <div className="dsh-panel__head dsh-panel__head--pad">
                            <div>
                                <h2 className="dsh-panel__title">Reservasi Terbaru</h2>
                                <p className="dsh-panel__sub">Aktivitas pemesanan &amp; pembayaran terkini</p>
                            </div>
                            {isLive ? (
                                <Link href="/admin/pembayaran" className="dsh-panel__link">
                                    Semua reservasi ›
                                </Link>
                            ) : null}
                        </div>

                        {daftarPemesanan.length === 0 ? (
                            <div className="dsh-empty-box">
                                <Icon name="calendar" size={16} />
                                <span>{isLive ? 'Belum ada pemesanan tercatat.' : 'Belum ada pemesanan pada contoh ini.'}</span>
                            </div>
                        ) : (
                            <div className="dsh-table-wrap">
                                <table className="dsh-table">
                                    <caption className="sr-only">
                                        Daftar pemesanan terbaru pengunjung Bali Mesari Farm.
                                    </caption>
                                    <thead>
                                        <tr>
                                            <th scope="col">Kode</th>
                                            <th scope="col">Pengunjung</th>
                                            <th scope="col">Jadwal</th>
                                            <th scope="col" className="num">Total</th>
                                            <th scope="col">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {daftarPemesanan.map((p) => {
                                            if (isLive) {
                                                const jdw = p.tanggal_kunjungan
                                                    ? `${tanggalID(p.tanggal_kunjungan)} · ${jamID(p.jam_mulai)}`
                                                    : p.paket;
                                                return (
                                                    <tr key={p.id_pemesanan}>
                                                        <td>
                                                            <Link
                                                                href={`/admin/pembayaran?q=${encodeURIComponent(p.kode)}`}
                                                                className="dsh-table__kode"
                                                            >
                                                                {p.kode}
                                                            </Link>
                                                        </td>
                                                        <td>
                                                            <span className="dsh-table__primary">{p.pengunjung}</span>
                                                            <span className="dsh-table__sub">{p.paket} · {p.jumlah_pengunjung} org</span>
                                                        </td>
                                                        <td className="dsh-table__date">{jdw}</td>
                                                        <td className="num">{formatRupiah(p.total_biaya)}</td>
                                                        <td><BadgeStatus status={p.status} paymentStatus={p.payment_status} /></td>
                                                    </tr>
                                                );
                                            }

                                            const u = PENGUNJUNG.find((x) => x.id_pengunjung === p.id_pengunjung);
                                            return (
                                                <tr key={p.id_pemesanan}>
                                                    <td className="dsh-table__kode">{idTampil(p.id_pemesanan)}</td>
                                                    <td>{u ? u.nama : '-'}</td>
                                                    <td>{labelJadwalMock(p.id_jadwal)}</td>
                                                    <td className="num">—</td>
                                                    <td><BadgeStatus status={p.status} /></td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </article>
                </section>

                {/* 4. Detail status operasional hanya bila ada perhatian atau antrean email */}
                {isLive && systemHealth && (healthHasWarning || pendingJobs > 0) ? (
                    <section
                        className={`dsh-health-strip${healthHasWarning ? ' dsh-health-strip--warn' : ''}`}
                        aria-label="Status Sistem Operasional"
                    >
                        <div className="dsh-health-strip__lead">
                            <span
                                className={`dsh-health-dot${healthHasWarning ? ' dsh-health-dot--warn' : ''}`}
                                aria-hidden="true"
                            />
                            <span className="dsh-health-strip__title">Status Sistem Operasional</span>
                            <span className="dsh-health-strip__state">
                                {healthHasWarning ? 'Perlu perhatian' : 'Antrean aktif'}
                            </span>
                        </div>

                        <div className="dsh-health-strip__items">
                            <span className={`dsh-health-kv${pendingJobs > 10 ? ' dsh-health-kv--warn' : ''}`}>
                                Antrean email: <strong>{pendingJobs} menunggu</strong>
                            </span>
                            <span className={`dsh-health-kv${failedJobs > 0 ? ' dsh-health-kv--danger' : ''}`}>
                                Email gagal: <strong>{failedJobs}</strong>
                            </span>
                            <span className={`dsh-health-kv${!schedulerHealthy ? ' dsh-health-kv--warn' : ''}`}>
                                Pemeriksaan otomatis:{' '}
                                <strong>
                                    {schedulerHealthy ? 'Aktif' : 'Perlu cek'}
                                    {systemHealth.scheduler_heartbeat_at
                                        ? ` · ${String(systemHealth.scheduler_heartbeat_at).slice(11, 16).replace(':', '.')} WITA`
                                        : ''}
                                </strong>
                            </span>
                            {stuckRefunds > 0 ? (
                                <span className="dsh-health-kv dsh-health-kv--warn">
                                    Refund terkunci: <strong>{stuckRefunds} proses</strong>
                                </span>
                            ) : null}
                            {manualAnomalies > 0 ? (
                                <span className="dsh-health-kv dsh-health-kv--danger">
                                    Perlu refund manual: <strong>{manualAnomalies} kasus</strong>
                                </span>
                            ) : null}
                        </div>
                    </section>
                ) : null}

                {scanModalOpen ? (
                    <Suspense fallback={null}>
                        <QrCheckinModal
                            open={scanModalOpen}
                            onClose={() => setScanModalOpen(false)}
                            onCheckedIn={() => router.reload({ only: ['stats', 'pemesananTerbaru'], preserveScroll: true })}
                        />
                    </Suspense>
                ) : null}

                <footer className="dsh-op__foot">
                    <span>Bali Mesari Farm · Panel Pengelola v1.0</span>
                    <span>{isLive ? 'Sistem siap digunakan' : 'Data contoh'}</span>
                </footer>
            </div>
        </AdminLayout>
    );
}
