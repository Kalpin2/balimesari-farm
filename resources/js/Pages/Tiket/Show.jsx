import { useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import useWalletTilt from '../../hooks/useWalletTilt';
import SeoHead from '../../Components/SeoHead';
import Navigation from '../../Components/Navigation';
import Footer from '../../Components/Footer';
import Button from '../../Components/Button';
import FormField from '../../Components/FormField';
import Icon from '../../Components/Icon';
import CopyCodeButton from '../../Components/CopyCodeButton';
import Logo from '../../Components/Logo';
import QrCode from '../../Components/QrCode';
import TIKET from '../../mock/tiket';
import { PEMESANAN, PENGUNJUNG } from '../../mock/pemesanan';
import JADWAL from '../../mock/jadwal';
import PAKET from '../../mock/paket';

/*
 * H12 + B06 — Halaman publik E-Tiket (/tiket & /tiket/{kode}).
 * Apple Wallet Pass Grade: header logo transparan + nama paket + pill status jelas,
 * metadata 2-kolom seimbang, garis perforasi halus, dan QR besar terpusat penuh.
 */
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const LABEL_STATUS = {
    aktif: 'Aktif',
    digunakan: 'Digunakan',
    batal: 'Dibatalkan',
};

const IKON_STATUS = {
    aktif: 'check',
    digunakan: 'ticket',
    batal: 'alert',
};

export function kodeBooking(idPemesanan) {
    if (idPemesanan == null) return '[ISI]';
    return `BMF-${String(idPemesanan).padStart(3, '0')}`;
}

export function labelStatus(status) {
    return LABEL_STATUS[status] ?? '[ISI]';
}

export function tanggalPanjang(iso) {
    if (!iso) return '[ISI]';
    const bagian = String(iso).slice(0, 10);
    const d = new Date(`${bagian}T00:00:00`);
    if (Number.isNaN(d.getTime())) return '[ISI]';
    return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatJam(jam) {
    if (!jam) return '[ISI]';
    return String(jam).slice(0, 5).replace(':', '.');
}

export function cariTiket(kode) {
    const target = String(kode || '').trim().toUpperCase();
    if (!target) return null;

    const tiket =
        TIKET.find(
            (t) =>
                kodeBooking(t.id_pemesanan).toUpperCase() === target ||
                String(t.nomor_tiket || '').toUpperCase() === target
        ) || null;

    if (!tiket) return null;

    const pemesanan = PEMESANAN.find((p) => p.id_pemesanan === tiket.id_pemesanan) || null;
    const pengunjung = pemesanan
        ? PENGUNJUNG.find((u) => u.id_pengunjung === pemesanan.id_pengunjung) || null
        : null;
    const jadwal = pemesanan ? JADWAL.find((j) => j.id_jadwal === pemesanan.id_jadwal) || null : null;
    const paket = jadwal ? PAKET.find((pk) => pk.id_paket === jadwal.id_paket) || null : null;

    return {
        tiket,
        kode: kodeBooking(tiket.id_pemesanan),
        pemesan: pengunjung ? pengunjung.nama : '[ISI]',
        email: pengunjung ? pengunjung.email : '[ISI]',
        jumlah: pemesanan ? pemesanan.jumlah_pengunjung : null,
        paket: paket ? paket.nama_paket : '[ISI]',
        tanggal: jadwal ? tanggalPanjang(jadwal.tanggal) : '[ISI]',
        jam: jadwal ? `${formatJam(jadwal.jam_mulai)}–${formatJam(jadwal.jam_selesai)} WITA` : '[ISI]',
    };
}

function formatTotalBiaya(nilai) {
    const angka = Number(nilai);
    if (!angka || Number.isNaN(angka) || angka <= 0) return 'Harga menyusul';
    return `Rp${angka.toLocaleString('id-ID')}`;
}

export default function Show({
    kode = 'BMF-003',
    isLive = false,
    needsVerification = false,
    verificationFailed = false,
    belumLunas = false,
    dataTiket = null,
}) {
    const page = usePage();
    const serverErrors = page?.props?.errors || {};
    const demo = page?.props?.demo;
    const demoTiketEmail = () => {
        const up = String(kode || '').trim().toUpperCase();
        if (up === 'BMF-002') return demo?.bayarEmail || 'sari.demo@balimesarifarm.test';
        if (up === 'BMF-003') return demo?.ulasanEmail || 'putu.demo@balimesarifarm.test';
        return demo?.cekEmail || 'budi.demo@balimesarifarm.test';
    };
    const [emailVerif, setEmailVerif] = useState(demo?.enabled ? demoTiketEmail() : '');
    const walletRef = useRef(null);
    useWalletTilt(walletRef, 3.5);

    const data = isLive
        ? (dataTiket
            ? {
                ...dataTiket,
                tanggal: tanggalPanjang(dataTiket.tanggal),
                jam: `${formatJam(dataTiket.jam_mulai)}–${formatJam(dataTiket.jam_selesai)} WITA`,
            }
            : null)
        : cariTiket(kode);

    function cetakTiket() {
        if (typeof window !== 'undefined' && typeof window.print === 'function') {
            window.print();
        }
    }

    function verifikasiAkses(e) {
        e.preventDefault();
        if (!kode || !emailVerif.trim()) return;
        router.post(
            `/tiket/${encodeURIComponent(kode)}/verifikasi`,
            { email: emailVerif.trim() },
            { preserveScroll: true }
        );
    }

    const kodeTampil = data ? (isLive ? (data.kode || data.tiket.nomor_tiket) : data.tiket.nomor_tiket) : '';

    return (
        <>
            <SeoHead title={data ? `E-Tiket ${data.tiket.nomor_tiket} — Bali Mesari Farm` : 'E-Tiket — Bali Mesari Farm'} preferPropTitle />
            <Navigation />

            <main id="main" className="tkt">
                <div className="tkt__inner">
                    <nav className="tkt__crumb" aria-label="Breadcrumb">
                        <Link href="/">Beranda</Link>
                        <span aria-hidden="true">/</span>
                        <Link href="/cek">Status &amp; e-tiket</Link>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page">E-tiket</span>
                    </nav>

                    <header className="tkt__head">
                        <p className="tkt__eyebrow">E-Tiket Kunjungan</p>
                        <h1 className="tkt__judul">E-tiket <em>Bali Mesari Farm</em></h1>
                        {!isLive ? (
                            <p className="tkt__note">
                                [CONTOH] Tampilan prototipe e-tiket memakai data dummy di resources/js/mock/tiket.js — kode
                                QR sungguhan dibuat pada tahap backend.
                            </p>
                        ) : null}
                    </header>

                    {isLive && needsVerification ? (
                        <section className="tkt__kosong" aria-labelledby="tkt-verif-judul">
                            <h2 id="tkt-verif-judul" className="tkt__kosong-judul">
                                Verifikasi akses e-tiket {kode || ''}
                            </h2>
                            <p className="tkt__kosong-teks">
                                Masukkan email pemesan untuk membuka e-tiket dan kode QR kunjungan Anda.
                            </p>
                            {kode ? (
                                <form onSubmit={verifikasiAkses} className="tkt__verif-form">
                                    <FormField
                                        id="tkt-email-verif"
                                        name="email"
                                        type="email"
                                        inputMode="email"
                                        autoComplete="email"
                                        spellCheck={false}
                                        label="Email pemesan"
                                        required
                                        value={emailVerif}
                                        onChange={(e) => setEmailVerif(e.target.value)}
                                        error={
                                            serverErrors.email
                                            || (verificationFailed ? 'Email tidak cocok dengan data pemesanan ini.' : undefined)
                                        }
                                    />
                                    <div className="tkt__aksi" style={{ padding: 0, borderTop: 0 }}>
                                        <Button variant="primary" type="submit">
                                            Buka e-tiket
                                        </Button>
                                        <Button variant="secondary" href="/cek">
                                            Cek status reservasi
                                        </Button>
                                    </div>
                                </form>
                            ) : (
                                <div className="tkt__aksi" style={{ padding: 0, borderTop: 0 }}>
                                    <Button variant="primary" href="/cek">
                                        Buka halaman cek status
                                    </Button>
                                </div>
                            )}
                        </section>
                    ) : data ? (
                        <article ref={walletRef} className="tkt__card tkt__card--wallet" aria-labelledby="tkt-nomor-judul">
                            <div className="tkt__card-head">
                                <div className="tkt__brand-row">
                                    <Logo src="/images/logo/bmf.png" height={36} />
                                    <div>
                                        <p className="tkt__merek">Bali Mesari Farm</p>
                                        <h2 id="tkt-nomor-judul" className="tkt__nomor">
                                            {data.paket}
                                        </h2>
                                    </div>
                                </div>
                                <span className={`tkt__badge tkt__badge--${data.tiket.status}`}>
                                    <Icon name={IKON_STATUS[data.tiket.status] || 'info'} size={14} />
                                    {labelStatus(data.tiket.status)}
                                </span>
                            </div>

                            <div className="tkt__body">
                                <dl className="tkt__dl">
                                    <div className="tkt__dl-item">
                                        <dt>Tanggal &amp; sesi</dt>
                                        <dd>{data.tanggal}</dd>
                                        <dd style={{ fontFamily: 'var(--font-mono)', fontSize: '13.5px', fontWeight: 500, color: 'var(--leaf)' }}>
                                            {data.jam}
                                        </dd>
                                    </div>
                                    <div className="tkt__dl-item tkt__dl-item--mono">
                                        <dt>Pengunjung &amp; kode</dt>
                                        <dd>{kodeTampil}</dd>
                                        <dd style={{ fontFamily: 'var(--font-sans)', fontSize: '13.5px', color: 'var(--ink-muted)' }}>
                                            {data.jumlah != null ? `${data.jumlah} orang` : '1 orang'}
                                        </dd>
                                    </div>
                                    <div className="tkt__dl-item">
                                        <dt>Nama pemesan</dt>
                                        <dd>{data.pemesan}</dd>
                                    </div>
                                    <div className="tkt__dl-item tkt__dl-item--mono">
                                        <dt>Total biaya</dt>
                                        <dd>{isLive ? formatTotalBiaya(data.total_biaya) : 'Harga menyusul'}</dd>
                                    </div>
                                    <div className="tkt__dl-item tkt__dl-item--wide">
                                        <dt>Lokasi kebun</dt>
                                        <dd>Kelurahan Kesiman, Kecamatan Denpasar Timur, Bali</dd>
                                    </div>
                                </dl>

                                <hr className="tkt__perf" aria-hidden="true" />

                                <aside className="tkt__qr-wrap" aria-label="Kode QR e-tiket">
                                    {isLive && data.tiket.kode_qr ? (
                                        <div className="tkt__qr">
                                            <QrCode
                                                value={data.tiket.kode_qr}
                                                size={240}
                                                label={`Kode QR untuk e-tiket ${data.tiket.nomor_tiket}`}
                                            />
                                        </div>
                                    ) : isLive ? (
                                        <div
                                            className="tkt__qr"
                                            role="img"
                                            aria-label={data.qr_hidden_reason || 'Kode QR disembunyikan sementara'}
                                        >
                                            <span className="tkt__qr-teks" aria-hidden="true">QR</span>
                                            <span className="tkt__qr-tag" aria-hidden="true">DITAHAN</span>
                                        </div>
                                    ) : (
                                        <div
                                            className="tkt__qr"
                                            role="img"
                                            aria-label={`Kode QR untuk e-tiket ${data.tiket.nomor_tiket}`}
                                        >
                                            <span className="tkt__qr-teks" aria-hidden="true">QR</span>
                                            <span className="tkt__qr-tag" aria-hidden="true">[QR SEGERA]</span>
                                            <span className="tkt__qr-kode" aria-hidden="true">{data.tiket.kode_qr}</span>
                                        </div>
                                    )}
                                    {isLive && data.tiket.kode_qr ? (
                                        <div className="tkt__qr-kode-row">
                                            <p className="tkt__qr-kode">{kodeTampil}</p>
                                            <CopyCodeButton
                                                value={kodeTampil}
                                                ariaLabel={`Salin kode booking ${kodeTampil}`}
                                            />
                                        </div>
                                    ) : null}
                                    <p className="tkt__qr-ket">
                                        {isLive && !data.tiket.kode_qr
                                            ? (data.qr_hidden_reason || 'Kode QR disembunyikan sementara karena status pembayaran atau e-tiket tidak aktif.')
                                            : 'Tunjukkan kode QR ini kepada petugas di pintu masuk 10 menit sebelum sesi dimulai.'}
                                    </p>
                                </aside>
                            </div>

                            <div className="tkt__panduan">
                                <p className="tkt__panduan-judul">Ketentuan penggunaan</p>
                                <ul className="tkt__panduan-list">
                                    <li>Berlaku untuk satu kali kunjungan sesuai tanggal dan sesi yang dipilih.</li>
                                    <li>Status tiket berubah menjadi &ldquo;Digunakan&rdquo; setelah dipindai petugas.</li>
                                </ul>
                            </div>

                            <div className="tkt__aksi">
                                <Button variant="primary" type="button" onClick={cetakTiket}>
                                    Cetak e-tiket
                                </Button>
                                <Button variant="secondary" href="/cek">
                                    Kembali ke status reservasi
                                </Button>
                            </div>
                        </article>
                    ) : (
                        <section className="tkt__kosong" role="alert" aria-labelledby="tkt-kosong-judul">
                            <h2 id="tkt-kosong-judul" className="tkt__kosong-judul">
                                {isLive && belumLunas ? 'E-tiket belum terbit' : 'E-tiket tidak ditemukan'}
                            </h2>
                            <p className="tkt__kosong-teks">
                                {isLive
                                    ? `E-tiket untuk kode ${kode} otomatis terbit setelah pembayaran melalui Midtrans berhasil dan status menjadi lunas.`
                                    : (
                                        <>
                                            Kode <strong>{kode}</strong> tidak cocok dengan data contoh yang tersedia. E-tiket
                                            hanya terbit untuk pemesanan berstatus lunas.
                                        </>
                                    )}
                            </p>
                            <div className="tkt__aksi" style={{ padding: 0, borderTop: 0 }}>
                                {!isLive ? (
                                    <Button variant="primary" href="/tiket/BMF-003">
                                        Lihat contoh e-tiket (BMF-003)
                                    </Button>
                                ) : null}
                                <Button variant="secondary" href="/cek">
                                    Cek status reservasi
                                </Button>
                            </div>
                        </section>
                    )}
                </div>
            </main>

            <Footer />
        </>
    );
}
