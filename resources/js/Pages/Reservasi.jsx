import { useState } from 'react';
import { Head } from '@inertiajs/react';
import Navigation from '../Components/Navigation';
import Footer from '../Components/Footer';
import FormField from '../Components/FormField';
import Button from '../Components/Button';
import PAKET from '../mock/paket';
import JADWAL from '../mock/jadwal';

/*
 * H15 — Wizard reservasi (halaman publik /reservasi).
 * Data lokal dari resources/js/mock/ (tanpa jaringan, tanpa penyimpanan).
 * Spek: design-new/ui-ref/desain/h15.md.
 */

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const BULAN_PENDEK = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export const LANGKAH = [
    { n: 1, label: 'Paket' },
    { n: 2, label: 'Jadwal' },
    { n: 3, label: 'Data' },
    { n: 4, label: 'Bayar' },
    { n: 5, label: 'E-tiket' },
];

const INTRO_LANGKAH = {
    1: 'Pilih paket yang ingin dikunjungi, lalu lanjut ke pemilihan jadwal.',
    2: 'Tentukan tanggal, sesi, dan jumlah pengunjung.',
    3: 'Isi data pengunjung, lalu lanjut ke pembayaran.',
    4: 'Pembayaran Midtrans QRIS belum terhubung di prototipe ini — lihat catatan di panel.',
    5: 'E-tiket terbit setelah pembayaran diverifikasi admin.',
};

function parseTanggal(tgl) {
    if (!tgl) return null;
    const bagian = String(tgl).slice(0, 10);
    const d = new Date(bagian + 'T00:00:00');
    return Number.isNaN(d.getTime()) ? null : d;
}

function formatJam(jam) {
    if (!jam) return '[ISI]';
    return String(jam).slice(0, 5).replace(':', '.');
}

export function labelSesi(jam) {
    if (!jam) return '[ISI]';
    const h = Number(String(jam).split(':')[0]);
    if (Number.isNaN(h)) return '[ISI]';
    if (h < 12) return 'Pagi';
    if (h <= 16) return 'Siang';
    return 'Sore';
}

export function tanggalPendek(tgl) {
    const d = parseTanggal(tgl);
    if (!d) return '[ISI]';
    return `${d.getDate()} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}`;
}

export function tanggalPanjang(tgl) {
    const d = parseTanggal(tgl);
    if (!d) return '[ISI]';
    return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

export function jamRapat(mulai, selesai) {
    if (!mulai || !selesai) return '[ISI]';
    return `${formatJam(mulai)}–${formatJam(selesai)}`;
}

export function jadwalPaket(idPaket) {
    const target = Number(idPaket);
    if (!target) return [];
    return JADWAL
        .filter((j) => j.id_paket === target)
        .sort((a, b) => (
            String(a.tanggal).localeCompare(String(b.tanggal)) ||
            String(a.jam_mulai).localeCompare(String(b.jam_mulai))
        ));
}

export function teksSesi(j) {
    if (!j) return '[ISI]';
    return `${tanggalPanjang(j.tanggal)} · ${labelSesi(j.jam_mulai)} ${jamRapat(j.jam_mulai, j.jam_selesai)} · sisa ${j.sisa_kuota} dari ${j.kuota}`;
}

export function validasiJumlah(nilai, sisaKuota) {
    const teks = String(nilai ?? '').trim();
    const angka = Number(teks);
    const maks = Number(sisaKuota);

    if (!teks || !Number.isInteger(angka)) {
        return { ok: false, pesan: 'Jumlah pengunjung harus angka.' };
    }
    if (angka < 1 || angka > maks) {
        return { ok: false, pesan: `Jumlah pengunjung harus antara 1 dan ${maks}.` };
    }
    return { ok: true, pesan: null };
}

export function validasiData({ nama, hp, email, setuju }) {
    const galat = {};
    const namaBersih = String(nama || '').trim();
    const hpBersih = String(hp || '').replace(/[\s-]+/g, '');
    const emailBersih = String(email || '').trim();

    if (namaBersih.length < 2) {
        galat.nama = 'Nama lengkap minimal 2 karakter.';
    }
    if (!/^\+?\d{10,15}$/.test(hpBersih)) {
        galat.hp = 'Nomor HP 10–15 digit, contoh 081200000000.';
    }
    const posisiAt = emailBersih.indexOf('@');
    if (
        !emailBersih ||
        posisiAt < 1 ||
        emailBersih.indexOf('.', posisiAt + 2) === -1 ||
        emailBersih.endsWith('.')
    ) {
        galat.email = 'Format email belum benar.';
    }
    if (setuju !== true) {
        galat.setuju = 'Centang persetujuan sebelum melanjutkan.';
    }

    return { ok: Object.keys(galat).length === 0, galat };
}

export function ringkasPesanan({ paket, jadwal, jumlah }) {
    const n = Number(jumlah);
    const jumlahTampil = Number.isInteger(n) && n > 0 ? n : 0;

    return {
        namaPaket: paket ? paket.nama_paket : 'Paket belum dipilih',
        jadwalTeks: jadwal
            ? `${tanggalPanjang(jadwal.tanggal)} · sesi ${labelSesi(jadwal.jam_mulai).toLowerCase()}`
            : 'Jadwal belum dipilih',
        baris: [
            { label: `${jumlahTampil} orang × harga paket`, nilai: 'Harga menyusul' },
            { label: 'Tiket masuk kebun', nilai: '[ISI]' },
            { label: 'Biaya layanan', nilai: '[ISI]' },
        ],
        total: 'Harga menyusul',
    };
}

export function Ringkasan({ paket, jadwal, jumlah, dataSiap }) {
    const ringkas = ringkasPesanan({ paket, jadwal, jumlah });

    return (
        <aside className="rsv__ringkas" aria-labelledby="rsv-ringkas-judul">
            <h2 id="rsv-ringkas-judul" className="rsv__label">Ringkasan pesanan</h2>
            <p className="rsv__ringkas-paket">{ringkas.namaPaket}</p>
            <p className="rsv__ringkas-jadwal">{ringkas.jadwalTeks}</p>

            <hr className="rsv__divider" />

            <dl className="rsv__rincian">
                {ringkas.baris.map((b) => (
                    <div className="rsv__rincian-row" key={b.label}>
                        <dt>{b.label}</dt>
                        <dd>{b.nilai}</dd>
                    </div>
                ))}
                <div className="rsv__rincian-row rsv__rincian-total">
                    <dt>Total bayar</dt>
                    <dd>{ringkas.total}</dd>
                </div>
            </dl>

            <div className="rsv__tahan">
                <h3 className="rsv__kotak-judul">Belum ada kursi yang ditahan</h3>
                <p className="rsv__kotak-teks">
                    Prototipe ini tidak menyimpan data, jadi tidak ada batas waktu pembayaran. Nomor pesanan terbit setelah backend aktif.
                </p>
            </div>

            <div className="rsv__kebijakan">
                <h3 className="rsv__kotak-judul">Kebijakan singkat</h3>
                <p className="rsv__kotak-teks">
                    [ISI] Kebijakan pembatalan dan penjadwalan ulang belum ditetapkan pengelola. Hubungi pengelola lewat WhatsApp [ISI nomor].
                </p>
            </div>

            {dataSiap ? (
                <p className="rsv__siap">
                    Data siap dikirim — pengiriman ke server belum aktif di prototipe.
                </p>
            ) : null}
        </aside>
    );
}

export function LangkahBayar({ ringkas, onKembali }) {
    return (
        <div className="rsv__card">
            <h2 id="rsv-form-judul" className="rsv__label">Pembayaran</h2>
            <p className="rsv__pesan">
                Pembayaran QRIS lewat Midtrans belum terhubung. Di prototipe ini tidak ada transaksi, tidak ada nomor virtual account, dan tidak ada kode QR yang bisa dipindai.
            </p>

            <dl className="rsv__rincian">
                {ringkas.baris.map((b) => (
                    <div className="rsv__rincian-row" key={b.label}>
                        <dt>{b.label}</dt>
                        <dd>{b.nilai}</dd>
                    </div>
                ))}
                <div className="rsv__rincian-row rsv__rincian-total">
                    <dt>Total bayar</dt>
                    <dd>{ringkas.total}</dd>
                </div>
            </dl>

            <div className="rsv__aksi">
                <Button variant="primary" href="/cek">
                    Cek status reservasi
                </Button>
                <Button variant="secondary" onClick={onKembali}>
                    Kembali ke data pengunjung
                </Button>
            </div>
        </div>
    );
}

export function LangkahEtiket({ onAwal }) {
    return (
        <div className="rsv__card">
            <h2 id="rsv-form-judul" className="rsv__label">E-tiket</h2>
            <p className="rsv__pesan">
                E-tiket terbit setelah admin memverifikasi pembayaran. Nomor tiket dan kode QR akan muncul di halaman status.
            </p>

            <div className="rsv__aksi">
                <Button variant="primary" href="/cek">
                    Buka halaman status
                </Button>
                <Button variant="secondary" onClick={onAwal}>
                    Kembali ke awal
                </Button>
            </div>
        </div>
    );
}

export default function Reservasi({ langkahAwal = 1 }) {
    // Urutan state: langkah aktif + paket + jadwal + jumlah + data pengunjung + setuju.
    const [langkah, setLangkah] = useState(langkahAwal);
    const [idPaket, setIdPaket] = useState(null);
    const [idJadwal, setIdJadwal] = useState(null);
    const [jumlah, setJumlah] = useState('1');
    const [nama, setNama] = useState('');
    const [hp, setHp] = useState('');
    const [email, setEmail] = useState('');
    const [instansi, setInstansi] = useState('');
    const [catatan, setCatatan] = useState('');
    const [setuju, setSetuju] = useState(false);
    const [sentuh, setSentuh] = useState({});

    const paketAktif = PAKET.find((p) => p.id_paket === idPaket) || null;
    const daftarJadwal = idPaket ? jadwalPaket(idPaket) : [];
    const jadwalAktif = daftarJadwal.find((j) => j.id_jadwal === idJadwal) || null;
    const hasilJumlah = jadwalAktif
        ? validasiJumlah(jumlah, jadwalAktif.sisa_kuota)
        : { ok: false, pesan: null };
    const hasilData = validasiData({ nama, hp, email, setuju });
    const ringkas = ringkasPesanan({ paket: paketAktif, jadwal: jadwalAktif, jumlah });

    function pilihPaket(idBaru) {
        const idNum = Number(idBaru) || null;
        setIdPaket(idNum);
        setIdJadwal(null);
        setJumlah('1');
    }

    function pilihJadwal(idBaru) {
        const idNum = Number(idBaru) || null;
        setIdJadwal(idNum);
        setJumlah('1');
    }

    function tandaiSentuh(kunci) {
        setSentuh((prev) => (prev[kunci] ? prev : { ...prev, [kunci]: true }));
    }

    const teksSesiRincian = jadwalAktif
        ? `${labelSesi(jadwalAktif.jam_mulai)} · ${formatJam(jadwalAktif.jam_mulai)}`
        : 'Jadwal belum dipilih';

    return (
        <>
            <Head title="Reservasi kunjungan" />
            <Navigation />
            <main id="main" className="rsv">
                <div className="rsv__inner">
                    <header className="rsv__head">
                        <div className="rsv__head-kiri">
                            <p className="rsv__eyebrow">RESERVASI · LANGKAH {langkah} DARI 5</p>
                            <h1 className="rsv__judul">Pesan kunjungan Anda</h1>
                        </div>
                        <p className="rsv__intro">{INTRO_LANGKAH[langkah] || INTRO_LANGKAH[1]}</p>
                    </header>

                    <div
                        className="rsv__steps-wrap"
                        role="region"
                        aria-label="Langkah reservasi"
                        tabIndex={0}
                    >
                        <ol className="rsv__steps">
                            {LANGKAH.map((s) => {
                                const aktif = s.n === langkah;
                                const lewat = s.n < langkah;
                                const nomor = String(s.n).padStart(2, '0');

                                return (
                                    <li
                                        key={s.n}
                                        className="rsv__step"
                                        aria-current={aktif ? 'step' : undefined}
                                    >
                                        {aktif ? (
                                            <span className="rsv__step-box rsv__step-box--aktif">
                                                <span className="rsv__step-num">{nomor}</span>
                                                <span className="rsv__step-label">{s.label}</span>
                                            </span>
                                        ) : lewat ? (
                                            <button
                                                type="button"
                                                className="rsv__step-box rsv__step-box--lewat"
                                                onClick={() => setLangkah(s.n)}
                                            >
                                                <span className="rsv__step-num">{nomor}</span>
                                                <span className="rsv__step-label">{s.label}</span>
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                className="rsv__step-box rsv__step-box--belum"
                                                disabled
                                                aria-disabled="true"
                                            >
                                                <span className="rsv__step-num">{nomor}</span>
                                                <span className="rsv__step-label">{s.label}</span>
                                            </button>
                                        )}
                                    </li>
                                );
                            })}
                        </ol>
                    </div>

                    <div className="rsv__grid">
                        <section className="rsv__form" aria-labelledby="rsv-form-judul">
                            {langkah === 1 ? (
                                <div className="rsv__card">
                                    <h2 id="rsv-form-judul" className="rsv__label">Pilih paket</h2>
                                    <fieldset className="rsv__pilih">
                                        <legend className="sr-only">Pilih paket wisata</legend>
                                        <div className="rsv__paket-grid">
                                            {PAKET.map((p) => {
                                                const terpilih = idPaket === p.id_paket;
                                                return (
                                                    <label
                                                        key={p.id_paket}
                                                        className={`rsv__paket-kartu${terpilih ? ' rsv__paket-kartu--on' : ''}`}
                                                    >
                                                        <input
                                                            type="radio"
                                                            name="rsv-paket"
                                                            value={p.id_paket}
                                                            checked={terpilih}
                                                            onChange={() => pilihPaket(p.id_paket)}
                                                            className="sr-only"
                                                        />
                                                        <span className="rsv__paket-head">
                                                            <span className="rsv__paket-nama">{p.nama_paket}</span>
                                                            {terpilih ? (
                                                                <span className="rsv__paket-badge">Dipilih</span>
                                                            ) : null}
                                                        </span>
                                                        <span className="rsv__paket-desc">{p.deskripsi}</span>
                                                        <span className="rsv__paket-harga">Harga menyusul</span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </fieldset>

                                    <div className="rsv__aksi">
                                        <Button
                                            variant="primary"
                                            disabled={!paketAktif}
                                            onClick={() => setLangkah(2)}
                                        >
                                            Lanjut ke jadwal
                                        </Button>
                                    </div>
                                </div>
                            ) : null}

                            {langkah === 2 ? (
                                <div className="rsv__card">
                                    <h2 id="rsv-form-judul" className="rsv__label">Pilih jadwal</h2>

                                    <FormField
                                        id="rsv-paket-select"
                                        name="paket"
                                        as="select"
                                        label="Paket wisata"
                                        value={idPaket ?? ''}
                                        onChange={(e) => pilihPaket(e.target.value)}
                                    >
                                        <option value="">Pilih paket wisata</option>
                                        {PAKET.map((p) => (
                                            <option key={p.id_paket} value={p.id_paket}>
                                                {p.nama_paket}
                                            </option>
                                        ))}
                                    </FormField>

                                    <fieldset className="rsv__sesi-fieldset">
                                        <legend className="rsv__sub">Daftar sesi tersedia</legend>
                                        {daftarJadwal.length === 0 ? (
                                            <p className="rsv__pesan">
                                                Pilih paket wisata untuk melihat daftar sesi.
                                            </p>
                                        ) : (
                                            <div className="rsv__sesi-list">
                                                {daftarJadwal.map((j) => {
                                                    const penuh = j.sisa_kuota === 0;
                                                    const terpilih = idJadwal === j.id_jadwal;
                                                    return (
                                                        <label
                                                            key={j.id_jadwal}
                                                            className={`rsv__sesi-opsi${terpilih ? ' rsv__sesi-opsi--on' : ''}${penuh ? ' rsv__sesi-opsi--penuh' : ''}`}
                                                        >
                                                            <input
                                                                type="radio"
                                                                name="rsv-jadwal"
                                                                value={j.id_jadwal}
                                                                checked={terpilih}
                                                                disabled={penuh}
                                                                onChange={() => pilihJadwal(j.id_jadwal)}
                                                            />
                                                            <span className="rsv__sesi-teks">{teksSesi(j)}</span>
                                                            {penuh ? (
                                                                <span className="rsv__sesi-penuh">Penuh</span>
                                                            ) : null}
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </fieldset>

                                    <FormField
                                        id="rsv-jumlah"
                                        name="jumlah"
                                        type="number"
                                        min={1}
                                        max={jadwalAktif ? jadwalAktif.sisa_kuota : 1}
                                        label="Jumlah pengunjung"
                                        value={jumlah}
                                        onChange={(e) => setJumlah(e.target.value)}
                                        disabled={!jadwalAktif}
                                        hint={
                                            jadwalAktif
                                                ? `Maksimal ${jadwalAktif.sisa_kuota} orang untuk sesi ini.`
                                                : 'Pilih sesi terlebih dahulu.'
                                        }
                                        error={jadwalAktif && !hasilJumlah.ok ? hasilJumlah.pesan : undefined}
                                    />

                                    <div className="rsv__aksi">
                                        <Button
                                            variant="primary"
                                            disabled={!jadwalAktif || !hasilJumlah.ok}
                                            onClick={() => setLangkah(3)}
                                        >
                                            Lanjut ke data pengunjung
                                        </Button>
                                        <Button variant="secondary" onClick={() => setLangkah(1)}>
                                            Kembali ke paket
                                        </Button>
                                    </div>
                                </div>
                            ) : null}

                            {langkah === 3 ? (
                                <div className="rsv__card">
                                    <h2 id="rsv-form-judul" className="rsv__label">Data pengunjung</h2>

                                    <div className="rsv__fields">
                                        <FormField
                                            id="rsv-nama"
                                            name="nama"
                                            label="Nama lengkap"
                                            required
                                            placeholder="Nama Anda"
                                            value={nama}
                                            onChange={(e) => {
                                                setNama(e.target.value);
                                                tandaiSentuh('nama');
                                            }}
                                            onBlur={() => tandaiSentuh('nama')}
                                            error={sentuh.nama ? hasilData.galat.nama : undefined}
                                        />

                                        <FormField
                                            id="rsv-hp"
                                            name="hp"
                                            type="tel"
                                            label="Nomor HP / WhatsApp"
                                            required
                                            placeholder="0812 0000 0000"
                                            hint="Angka 10–15 digit, boleh diawali +62."
                                            value={hp}
                                            onChange={(e) => {
                                                setHp(e.target.value);
                                                tandaiSentuh('hp');
                                            }}
                                            onBlur={() => tandaiSentuh('hp')}
                                            error={sentuh.hp ? hasilData.galat.hp : undefined}
                                        />

                                        <FormField
                                            id="rsv-email"
                                            name="email"
                                            type="email"
                                            label="Email (untuk e-tiket)"
                                            required
                                            placeholder="nama@email.com"
                                            value={email}
                                            onChange={(e) => {
                                                setEmail(e.target.value);
                                                tandaiSentuh('email');
                                            }}
                                            onBlur={() => tandaiSentuh('email')}
                                            error={sentuh.email ? hasilData.galat.email : undefined}
                                        />

                                        <FormField
                                            id="rsv-instansi"
                                            name="instansi"
                                            label="Instansi / sekolah (opsional)"
                                            placeholder="—"
                                            value={instansi}
                                            onChange={(e) => setInstansi(e.target.value)}
                                        />
                                    </div>

                                    <hr className="rsv__divider" />

                                    <div className="rsv__sub-head">
                                        <h3 className="rsv__sub">Rincian kunjungan</h3>
                                        <div className="rsv__ubah-bar">
                                            <button
                                                type="button"
                                                className="rsv__ubah"
                                                onClick={() => setLangkah(1)}
                                            >
                                                Ubah di langkah 1
                                            </button>
                                            <button
                                                type="button"
                                                className="rsv__ubah"
                                                onClick={() => setLangkah(2)}
                                            >
                                                Ubah di langkah 2
                                            </button>
                                        </div>
                                    </div>

                                    <div className="rsv__fields">
                                        <FormField
                                            id="rsv-ro-tanggal"
                                            label="Tanggal kunjungan"
                                            disabled
                                            value={jadwalAktif ? tanggalPendek(jadwalAktif.tanggal) : 'Jadwal belum dipilih'}
                                            readOnly
                                        />

                                        <FormField
                                            id="rsv-ro-sesi"
                                            label="Sesi"
                                            disabled
                                            value={teksSesiRincian}
                                            readOnly
                                        />

                                        <FormField
                                            id="rsv-ro-jumlah"
                                            label="Jumlah pengunjung"
                                            disabled
                                            value={`${Number(jumlah) || 0} orang`}
                                            readOnly
                                        />

                                        <FormField
                                            id="rsv-ro-paket"
                                            label="Paket wisata"
                                            disabled
                                            value={paketAktif ? paketAktif.nama_paket : 'Paket belum dipilih'}
                                            readOnly
                                        />

                                        <FormField
                                            id="rsv-ro-promo"
                                            label="Kode promo (opsional)"
                                            disabled
                                            value="—"
                                            hint="Kode promo belum tersedia di prototipe."
                                            readOnly
                                        />
                                    </div>

                                    <div className="rsv__catatan-field">
                                        <FormField
                                            as="textarea"
                                            id="rsv-catatan"
                                            name="catatan"
                                            label="Catatan untuk pemandu"
                                            placeholder="Contoh: dua anak usia 6 dan 9 tahun, butuh kursi roda untuk nenek."
                                            value={catatan}
                                            onChange={(e) => setCatatan(e.target.value)}
                                        />
                                    </div>

                                    <div className="rsv__setuju">
                                        <label className="rsv__cek-label" htmlFor="rsv-setuju">
                                            <input
                                                id="rsv-setuju"
                                                type="checkbox"
                                                checked={setuju}
                                                required
                                                onChange={(e) => {
                                                    setSetuju(e.target.checked);
                                                    tandaiSentuh('setuju');
                                                }}
                                            />
                                            <span>Saya setuju dengan syarat kunjungan &amp; kebijakan pembatalan.</span>
                                        </label>
                                        {sentuh.setuju && hasilData.galat.setuju ? (
                                            <p className="ui-field__error" role="alert">
                                                {hasilData.galat.setuju}
                                            </p>
                                        ) : null}
                                    </div>

                                    <div className="rsv__aksi">
                                        <Button
                                            variant="primary"
                                            disabled={!hasilData.ok}
                                            aria-describedby={!hasilData.ok ? 'rsv-lanjut-hint' : undefined}
                                            onClick={() => {
                                                if (hasilData.ok) setLangkah(4);
                                            }}
                                        >
                                            Lanjut ke pembayaran
                                        </Button>
                                        <span id="rsv-lanjut-hint" className="sr-only">
                                            Lengkapi nama, nomor HP, email, dan centang persetujuan.
                                        </span>
                                        <Button variant="secondary" onClick={() => setLangkah(2)}>
                                            Kembali ke jadwal
                                        </Button>
                                    </div>
                                </div>
                            ) : null}

                            {langkah === 4 ? (
                                <LangkahBayar
                                    ringkas={ringkas}
                                    onKembali={() => setLangkah(3)}
                                />
                            ) : null}

                            {langkah === 5 ? (
                                <LangkahEtiket onAwal={() => setLangkah(1)} />
                            ) : null}
                        </section>

                        <Ringkasan
                            paket={paketAktif}
                            jadwal={jadwalAktif}
                            jumlah={jumlah}
                            dataSiap={langkah >= 3 && hasilData.ok}
                        />
                    </div>

                    <p className="rsv__catatan">
                        [CONTOH] Halaman ini memakai data dummy di resources/js/mock/ — belum terhubung ke basis data dan tidak mengirim pesanan.
                    </p>
                </div>
            </main>
            <Footer />
        </>
    );
}
