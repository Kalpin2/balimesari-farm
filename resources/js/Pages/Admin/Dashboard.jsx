import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import Card from '../../Components/Card';
import Icon from '../../Components/Icon';
import { PAKET } from '../../mock/paket';
import { JADWAL } from '../../mock/jadwal';
import { PEMESANAN, PENGUNJUNG } from '../../mock/pemesanan';

/*
 * H03 + B07 — Dashboard admin.
 * Saat menerima props stats & pemesananTerbaru dari server, menampilkan data operasional real-time.
 * Tanpa props server (uji SSR), fallback ke data statis mock/ untuk render deterministik.
 */
const HARI_INI = '2026-11-09'; // [CONTOH]

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tanggalID = (iso) => `${parseInt(iso.slice(8), 10)} ${BULAN[parseInt(iso.slice(5, 7), 10) - 1]} ${iso.slice(0, 4)}`;
const jamID = (jam) => String(jam || '').replace(':', '.');

function labelJadwalMock(idJadwal) {
    const j = JADWAL.find((x) => x.id_jadwal === idJadwal);
    const p = j && PAKET.find((x) => x.id_paket === j.id_paket);
    if (!j || !p) return '[ISI]';
    return `${tanggalID(j.tanggal)} · ${jamID(j.jam_mulai)}–${jamID(j.jam_selesai)} · ${p.nama_paket} [CONTOH]`;
}

function formatTotalRp(nilai) {
    const angka = Number(nilai);
    if (!angka || Number.isNaN(angka) || angka <= 0) return 'Harga menyusul';
    return `Rp${Math.round(angka).toLocaleString('id-ID')}`;
}

const jadwalHariIniMock = JADWAL.filter((j) => j.tanggal === HARI_INI);
const sisaKuotaMock = jadwalHariIniMock.reduce((t, j) => t + j.sisa_kuota, 0);
const totalKuotaMock = jadwalHariIniMock.reduce((t, j) => t + j.kuota, 0);
const pemesananHariIniMock = PEMESANAN.filter((p) => p.tanggal_pemesanan.startsWith(HARI_INI)).length;
const menungguVerifikasiMock = PEMESANAN.filter((p) => p.status === 'menunggu').length;

const KARTU_MOCK = [
    { label: 'Pemesanan hari ini', nilai: `${pemesananHariIniMock} [CONTOH]`, ket: `${tanggalID(HARI_INI)} [CONTOH]` },
    { label: 'Sisa kuota hari ini', nilai: `${sisaKuotaMock} dari ${totalKuotaMock} [CONTOH]`, ket: `Jumlah semua jadwal ${tanggalID(HARI_INI)} [CONTOH]` },
    { label: 'Menunggu verifikasi', nilai: `${menungguVerifikasiMock} [CONTOH]`, ket: 'Pemesanan berstatus menunggu' },
];

const idTampil = (id) => `PM-${String(id).padStart(3, '0')}`;

const STATUS = {
    menunggu: { label: 'Menunggu', icon: 'clock' },
    lunas: { label: 'Lunas', icon: 'check' },
    batal: { label: 'Batal', icon: 'close' },
};

function BadgeStatus({ status }) {
    const s = STATUS[status] ?? { label: '[ISI]', icon: 'info' };
    const mod = status && STATUS[status] ? ` dsh__badge--${status}` : '';
    return (
        <span className={`dsh__badge${mod}`}>
            <Icon name={s.icon} size={14} />
            {s.label}
        </span>
    );
}

export default function Dashboard({ stats, pemesananTerbaru }) {
    const isLive = Boolean(stats) && Array.isArray(pemesananTerbaru);

    const kartu = isLive
        ? [
            { label: 'Pemesanan hari ini', nilai: String(stats.pemesananHariIni), ket: tanggalID(stats.tanggal) },
            { label: 'Sisa kuota hari ini', nilai: `${stats.sisaKuotaHariIni} dari ${stats.totalKuotaHariIni}`, ket: `Semua jadwal ${tanggalID(stats.tanggal)}` },
            { label: 'Menunggu pembayaran', nilai: String(stats.menungguVerifikasi), ket: 'Pemesanan belum lunas' },
            ...(stats.pengajuanRefund !== undefined
                ? [{ label: 'Pengajuan refund', nilai: String(stats.pengajuanRefund), ket: 'Menunggu persetujuan admin' }]
                : []),
        ]
        : KARTU_MOCK;

    const daftarPemesanan = isLive ? pemesananTerbaru : PEMESANAN;

    return (
        <AdminLayout judul="Dashboard">
            <h1 className="adm__h1">Dashboard</h1>
            <p className="adm__note">
                {isLive
                    ? 'Ringkasan operasional Bali Mesari Farm secara real-time.'
                    : 'Angka di halaman ini [CONTOH] — belum terhubung ke basis data.'}
            </p>

            <div className="dsh">
                <div className="dsh__cards">
                    {kartu.map(({ label, nilai, ket }) => (
                        <Card key={label} className="dsh__card">
                            <p className="dsh__card-label">{label}</p>
                            <p className="dsh__card-value">{nilai}</p>
                            <p className="dsh__card-note">{ket}</p>
                        </Card>
                    ))}
                </div>

                <section aria-labelledby="dsh-terbaru">
                    <div className="dsh__head">
                        <h2 id="dsh-terbaru" className="dsh__h2">Pemesanan terbaru</h2>
                        {isLive ? (
                            <Button variant="secondary" href="/admin/pembayaran">
                                Reservasi &amp; Pembayaran
                            </Button>
                        ) : (
                            <Button variant="secondary" disabled>
                                Lihat semua — Segera hadir
                            </Button>
                        )}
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
                                    {isLive
                                        ? 'Daftar pemesanan terbaru pengunjung Bali Mesari Farm.'
                                        : 'Empat pemesanan contoh terbaru: pengunjung, jadwal, jumlah orang, total, dan status.'}
                                </caption>
                                <thead>
                                    <tr>
                                        <th scope="col">ID</th>
                                        <th scope="col">Pengunjung</th>
                                        <th scope="col">Jadwal</th>
                                        <th scope="col" className="num">Jumlah</th>
                                        <th scope="col" className="num">Total</th>
                                        <th scope="col">Status</th>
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
                                                    <td>{p.kode}</td>
                                                    <td>{p.pengunjung}</td>
                                                    <td>
                                                        {jdw}
                                                        {p.catatan ? (
                                                            <span className="dsh__catatan">Catatan: {p.catatan}</span>
                                                        ) : null}
                                                    </td>
                                                    <td className="num">{p.jumlah_pengunjung} orang</td>
                                                    <td className="num">{formatTotalRp(p.total_biaya)}</td>
                                                    <td><BadgeStatus status={p.status} /></td>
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
