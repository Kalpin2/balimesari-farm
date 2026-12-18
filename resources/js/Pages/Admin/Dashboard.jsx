import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import Icon from '../../Components/Icon';
import { PAKET } from '../../mock/paket';
import { JADWAL } from '../../mock/jadwal';
import { PEMESANAN, PENGUNJUNG } from '../../mock/pemesanan';

/*
 * H03 + B07 — Dashboard admin (Elevated Dark-Botanical Operational View).
 * Menampilkan KPI terukur dengan tren, blok Perlu Tindakan, progres kuota jadwal
 * terdekat, dan tabel aktivitas reservasi terbaru secara real-time.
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

export default function Dashboard({ stats, jadwalMendatang = [], pemesananTerbaru }) {
    const isLive = Boolean(stats) && Array.isArray(pemesananTerbaru);

    const pendapatanIni = Number(stats?.pendapatanBulanIni || 0);
    const pendapatanLalu = Number(stats?.pendapatanBulanLalu || 0);
    const trenPendapatan = pendapatanLalu > 0
        ? Math.round(((pendapatanIni - pendapatanLalu) / pendapatanLalu) * 100)
        : null;

    const kpiCards = isLive
        ? [
            {
                label: 'Pendapatan bulan ini',
                nilai: formatTotalRp(pendapatanIni),
                ket: trenPendapatan !== null
                    ? `${trenPendapatan >= 0 ? '+' : ''}${trenPendapatan}% vs bulan lalu`
                    : 'Transaksi lunas bersih (non-refund)',
                accent: 'primary',
                icon: 'chart',
            },
            {
                label: 'Pemesanan hari ini',
                nilai: String(stats.pemesananHariIni),
                ket: tanggalID(stats.tanggal),
                accent: 'neutral',
                icon: 'ticket',
            },
            {
                label: 'Keterisian hari ini',
                nilai: stats.totalKuotaHariIni > 0 ? `${stats.okupansiHariIniPct ?? 0}%` : '—',
                ket: stats.totalKuotaHariIni > 0
                    ? `Sisa ${stats.sisaKuotaHariIni} dari ${stats.totalKuotaHariIni} kuota`
                    : 'Belum ada sesi hari ini',
                accent: 'ok',
                icon: 'calendar',
            },
            {
                label: 'Menunggu & Refund',
                nilai: String((stats.menungguVerifikasi || 0) + (stats.pengajuanRefund || 0)),
                ket: `${stats.menungguVerifikasi || 0} pending · ${stats.pengajuanRefund || 0} ajuan refund`,
                accent: (stats.pengajuanRefund || 0) > 0 ? 'warn' : 'neutral',
                icon: 'credit-card',
            },
        ]
        : [
            { label: 'Pemesanan hari ini', nilai: '2', ket: tanggalID(HARI_INI), accent: 'neutral', icon: 'ticket' },
            { label: 'Sisa kuota hari ini', nilai: '14 dari 20', ket: tanggalID(HARI_INI), accent: 'ok', icon: 'calendar' },
            { label: 'Menunggu pembayaran', nilai: '1', ket: 'Pemesanan belum lunas', accent: 'warn', icon: 'credit-card' },
        ];

    const daftarPemesanan = isLive ? pemesananTerbaru : PEMESANAN;
    const refundCount = Number(stats?.pengajuanRefund || 0);
    const pendingCount = Number(stats?.menungguVerifikasi || 0);

    return (
        <AdminLayout judul="Dashboard">
            <div className="dsh-v2">
                <header className="dsh-v2__hero">
                    <div>
                        <h1 className="adm__h1">Dashboard Operasional</h1>
                        <p className="adm__note">
                            {isLive
                                ? `Ringkasan real-time Bali Mesari Farm · ${tanggalID(stats.tanggal)}`
                                : 'Angka di halaman ini [CONTOH] — belum terhubung ke basis data.'}
                        </p>
                    </div>
                    {isLive ? (
                        <div className="dsh-v2__hero-aksi">
                            <Button variant="primary" href="/admin/jadwal">
                                Kelola Jadwal
                            </Button>
                            <Button variant="secondary" href="/admin/pembayaran">
                                Reservasi &amp; Pembayaran
                            </Button>
                        </div>
                    ) : null}
                </header>

                {/* KPI Grid */}
                <section className="dsh-v2__kpis" aria-label="Ringkasan metrik utama">
                    {kpiCards.map((k) => (
                        <article key={k.label} className={`dsh-kpi dsh-kpi--${k.accent}`}>
                            <div className="dsh-kpi__top">
                                <span className="dsh-kpi__label">{k.label}</span>
                                <span className="dsh-kpi__ico" aria-hidden="true">
                                    <Icon name={k.icon} size={16} />
                                </span>
                            </div>
                            <p className="dsh-kpi__val">{k.nilai}</p>
                            <p className="dsh-kpi__sub">{k.ket}</p>
                        </article>
                    ))}
                </section>

                {/* Operational Split: Action Queue + Upcoming Schedule Occupancy */}
                {isLive ? (
                    <div className="dsh-v2__split">
                        <section className="dsh-panel" aria-labelledby="dsh-aksi-judul">
                            <div className="dsh-panel__head">
                                <h2 id="dsh-aksi-judul" className="dsh-panel__title">Perlu Tindakan</h2>
                                <span className="dsh-panel__tag">Prioritas</span>
                            </div>

                            <ul className="dsh-action-list">
                                <li className={`dsh-action-item${refundCount > 0 ? ' dsh-action-item--alert' : ''}`}>
                                    <div>
                                        <p className="dsh-action-item__title">Pengajuan Refund Pengunjung</p>
                                        <p className="dsh-action-item__desc">
                                            {refundCount > 0
                                                ? `${refundCount} transaksi menunggu persetujuan atau penolakan admin.`
                                                : 'Tidak ada pengajuan refund yang tertunda.'}
                                        </p>
                                    </div>
                                    <Button variant={refundCount > 0 ? 'danger' : 'secondary'} size="sm" href="/admin/pembayaran">
                                        {refundCount > 0 ? 'Tinjau' : 'Buka'}
                                    </Button>
                                </li>
                                <li className="dsh-action-item">
                                    <div>
                                        <p className="dsh-action-item__title">Pesanan Menunggu Pembayaran</p>
                                        <p className="dsh-action-item__desc">
                                            {pendingCount > 0
                                                ? `${pendingCount} reservasi belum menyelesaikan pembayaran Midtrans.`
                                                : 'Semua reservasi aktif telah lunas.'}
                                        </p>
                                    </div>
                                    <Button variant="secondary" size="sm" href="/admin/pembayaran">
                                        Lihat
                                    </Button>
                                </li>
                                <li className="dsh-action-item">
                                    <div>
                                        <p className="dsh-action-item__title">Check-in E-Tiket Pintu Masuk</p>
                                        <p className="dsh-action-item__desc">
                                            Verifikasi kehadiran pengunjung dan tandai e-tiket digunakan.
                                        </p>
                                    </div>
                                    <Button variant="secondary" size="sm" href="/admin/tiket">
                                        Check-in
                                    </Button>
                                </li>
                            </ul>
                        </section>

                        <section className="dsh-panel" aria-labelledby="dsh-jadwal-judul">
                            <div className="dsh-panel__head">
                                <h2 id="dsh-jadwal-judul" className="dsh-panel__title">Jadwal Terdekat</h2>
                                <Button variant="secondary" size="sm" href="/admin/jadwal">
                                    Kalender
                                </Button>
                            </div>

                            {jadwalMendatang.length === 0 ? (
                                <div className="ui-empty">
                                    <span className="ui-empty__icon" aria-hidden="true">
                                        <Icon name="calendar" size={18} />
                                    </span>
                                    <p className="ui-empty__text">Belum ada sesi mendatang. Gunakan Generate Jadwal Massal.</p>
                                </div>
                            ) : (
                                <ul className="dsh-occ-list">
                                    {jadwalMendatang.map((j) => {
                                        const pct = j.kuota > 0 ? Math.round((j.terisi / j.kuota) * 100) : 0;
                                        return (
                                            <li key={j.id_jadwal} className="dsh-occ-item">
                                                <div className="dsh-occ-item__top">
                                                    <span className="dsh-occ-item__paket">{j.paket}</span>
                                                    <span className="dsh-occ-item__nums">{j.terisi}/{j.kuota}</span>
                                                </div>
                                                <p className="dsh-occ-item__meta">
                                                    {tanggalID(j.tanggal)} · {jamID(j.jam_mulai)}–{jamID(j.jam_selesai)} WITA
                                                </p>
                                                <div className="jdw-bar jdw-bar--sm" aria-hidden="true">
                                                    <span className="jdw-bar__fill" style={{ width: `${pct}%` }} />
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </section>
                    </div>
                ) : null}

                {/* Recent Reservations Table */}
                <section className="dsh-panel" aria-labelledby="dsh-terbaru">
                    <div className="dsh-panel__head">
                        <h2 id="dsh-terbaru" className="dsh-panel__title">Pemesanan Terbaru</h2>
                        {isLive ? (
                            <Button variant="secondary" size="sm" href="/admin/pembayaran">
                                Lihat semua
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
                                        <th scope="col">JADWAL</th>
                                        <th scope="col" className="num">JUMLAH</th>
                                        <th scope="col" className="num">TOTAL</th>
                                        <th scope="col">STATUS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {daftarPemesanan.map((p) => {
                                        if (isLive) {
                                            const jdw = p.tanggal_kunjungan
                                                ? `${tanggalID(p.tanggal_kunjungan)} · ${jamID(p.jam_mulai)}–${jamID(p.jam_selesai)} · ${p.paket}`
                                                : p.paket;
                                            return (
                                                <tr key={p.id_pemesanan}>
                                                    <td><strong>{p.kode}</strong></td>
                                                    <td>{p.pengunjung}</td>
                                                    <td>
                                                        {jdw}
                                                        {p.catatan ? (
                                                            <span className="dsh__catatan">Catatan: {p.catatan}</span>
                                                        ) : null}
                                                    </td>
                                                    <td className="num">{p.jumlah_pengunjung} orang</td>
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
                                                <td className="num">{p.jumlah_pengunjung} orang</td>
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
