import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import Card from '../../Components/Card';
import Icon from '../../Components/Icon';
import { PAKET } from '../../mock/paket';
import { JADWAL } from '../../mock/jadwal';
import { PEMESANAN, PENGUNJUNG } from '../../mock/pemesanan';

/*
 * H03 — Dashboard admin (prototipe): 3 kartu ringkasan + tabel pemesanan terbaru.
 *
 * Keadaan memuat TIDAK dirender: semua data statis dari resources/js/mock/,
 * tanpa jaringan/fetch, jadi tidak ada momen "memuat" untuk ditampilkan —
 * skeleton hanya akan menambah kebisingan.
 *
 * "Hari ini" = tanggal tetap [CONTOH], bukan new Date(): halaman harus
 * deterministik (render server dan uji) dan tidak berubah sendiri besok.
 */
const HARI_INI = '2026-11-09'; // [CONTOH]

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tanggalID = (iso) => `${parseInt(iso.slice(8), 10)} ${BULAN[parseInt(iso.slice(5, 7), 10) - 1]} ${iso.slice(0, 4)}`;
const jamID = (jam) => jam.replace(':', '.');

function labelJadwal(idJadwal) {
    const j = JADWAL.find((x) => x.id_jadwal === idJadwal);
    const p = j && PAKET.find((x) => x.id_paket === j.id_paket);
    if (!j || !p) return '[ISI]';
    return `${tanggalID(j.tanggal)} · ${jamID(j.jam_mulai)}–${jamID(j.jam_selesai)} · ${p.nama_paket} [CONTOH]`;
}

// Keputusan PM: kartu sisa kuota = jumlah sisa_kuota SEMUA jadwal hari ini.
const jadwalHariIni = JADWAL.filter((j) => j.tanggal === HARI_INI);
const sisaKuota = jadwalHariIni.reduce((t, j) => t + j.sisa_kuota, 0);
const totalKuota = jadwalHariIni.reduce((t, j) => t + j.kuota, 0);

// Keputusan PM: menunggu verifikasi dihitung dari status pemesanan (mock
// pembayaran belum ada), bukan dari tabel pembayaran.
const pemesananHariIni = PEMESANAN.filter((p) => p.tanggal_pemesanan.startsWith(HARI_INI)).length;
const menungguVerifikasi = PEMESANAN.filter((p) => p.status === 'menunggu').length;

const KARTU = [
    { label: 'Pemesanan hari ini', nilai: `${pemesananHariIni} [CONTOH]`, ket: `${tanggalID(HARI_INI)} [CONTOH]` },
    { label: 'Sisa kuota hari ini', nilai: `${sisaKuota} dari ${totalKuota} [CONTOH]`, ket: `Jumlah semua jadwal ${tanggalID(HARI_INI)} [CONTOH]` },
    { label: 'Menunggu verifikasi', nilai: `${menungguVerifikasi} [CONTOH]`, ket: 'Pemesanan berstatus menunggu' },
];

// Format ID sengaja [CONTOH]: format ID pemesanan belum ditetapkan pemilik.
const idTampil = (id) => `PM-${String(id).padStart(3, '0')}`;

const STATUS = {
    menunggu: { label: 'Menunggu', icon: 'clock' },
    lunas: { label: 'Lunas', icon: 'check' },
    batal: { label: 'Batal', icon: 'close' },
};

function BadgeStatus({ status }) {
    const s = STATUS[status] ?? { label: '[ISI]', icon: 'info' };
    return (
        <span className="dsh__badge">
            <Icon name={s.icon} size={14} />
            {s.label}
        </span>
    );
}

export default function Dashboard() {
    return (
        <AdminLayout judul="Dashboard">
            <h1 className="adm__h1">Dashboard</h1>
            <p className="adm__note">
                Angka di halaman ini [CONTOH] — belum terhubung ke basis data.
            </p>

            <div className="dsh">
                <div className="dsh__cards">
                    {KARTU.map(({ label, nilai, ket }) => (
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
                        <Button variant="secondary" disabled>
                            Lihat semua — Segera hadir
                        </Button>
                    </div>

                    {PEMESANAN.length === 0 ? (
                        <p className="dsh__kosong">Belum ada pemesanan pada contoh ini.</p>
                    ) : (
                        <div className="dsh__scroll">
                            <table className="dsh__table">
                                <caption className="sr-only">
                                    Empat pemesanan contoh terbaru: pengunjung, jadwal, jumlah orang, total, dan status.
                                </caption>
                                <thead>
                                    <tr>
                                        <th scope="col">ID</th>
                                        <th scope="col">Pengunjung</th>
                                        <th scope="col">Jadwal</th>
                                        <th scope="col">Jumlah</th>
                                        <th scope="col">Total</th>
                                        <th scope="col">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {PEMESANAN.map((p) => {
                                        const u = PENGUNJUNG.find((x) => x.id_pengunjung === p.id_pengunjung);
                                        return (
                                            <tr key={p.id_pemesanan}>
                                                <td>{idTampil(p.id_pemesanan)}</td>
                                                <td>{u ? u.nama : '[ISI]'}</td>
                                                <td>{labelJadwal(p.id_jadwal)}</td>
                                                <td>{p.jumlah_pengunjung} orang</td>
                                                <td>Harga menyusul</td>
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
