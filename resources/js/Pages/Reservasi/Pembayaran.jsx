import { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import SeoHead from '../../Components/SeoHead';
import Navigation from '../../Components/Navigation';
import Footer from '../../Components/Footer';
import Button from '../../Components/Button';
import FormField from '../../Components/FormField';
import Icon from '../../Components/Icon';
import { apiPostJson, loadMidtransSnap } from '../../utils/midtransSnap';
import { PEMESANAN, PENGUNJUNG } from '../../mock/pemesanan';
import JADWAL from '../../mock/jadwal';
import PAKET from '../../mock/paket';

/*
 * H14 + B04 + Midtrans Snap — Halaman publik Pembayaran (/pembayaran & /pembayaran/{kode}).
 * Mendukung pembayaran otomatis via Midtrans Snap (Sandbox/Production), sinkronisasi status aktif,
 * pembatalan pesanan pending/unpaid, serta fallback unggah bukti bayar manual.
 */
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export const METODE_BAYAR = [
    {
        id: 'transfer',
        nama: 'Transfer Bank [CONTOH]',
        ringkas: 'Transfer manual ke rekening pengelola, lalu unggah bukti bayar.',
        tujuan: '[ISI: nama bank, nomor rekening, dan nama pemilik rekening]',
        butuhBukti: true,
        langkah: [
            'Lakukan transfer sesuai total tagihan ke rekening resmi Bali Mesari Farm ([ISI: rekening]).',
            'Cantumkan kode pemesanan pada berita transfer agar mudah diverifikasi admin.',
            'Simpan tangkapan layar atau foto struk, lalu pilih berkasnya di bagian unggah bukti di bawah.',
        ],
    },
    {
        id: 'qris',
        nama: 'QRIS [CONTOH]',
        ringkas: 'Pindai QRIS resmi pengelola dan unggah bukti transaksi berhasil.',
        tujuan: '[ISI: kode QRIS resmi Bali Mesari Farm]',
        butuhBukti: true,
        langkah: [
            'Buka aplikasi perbankan atau dompet digital yang mendukung QRIS.',
            'Pindai kode QRIS resmi Bali Mesari Farm ([ISI: QRIS]) dan masukkan nominal sesuai tagihan.',
            'Simpan bukti transaksi berhasil, lalu pilih berkasnya pada kontrol unggah bukti di bawah.',
        ],
    },
    {
        id: 'lokasi',
        nama: 'Bayar di Lokasi [CONTOH]',
        ringkas: 'Konfirmasi rencana pembayaran langsung saat kedatangan.',
        tujuan: '[ISI: ketentuan pembayaran di loket pintu masuk]',
        butuhBukti: false,
        langkah: [
            'Tunjukkan kode pemesanan kepada petugas di loket pintu masuk Kelurahan Kesiman.',
            'Selesaikan pembayaran sebelum sesi kunjungan dimulai ([ISI: batas waktu check-in]).',
            'Konfirmasi metode ini di bawah agar pesanan tercatat menunggu verifikasi pengelola.',
        ],
    },
];

export function kodeBooking(idPemesanan) {
    if (idPemesanan == null) return '[ISI]';
    return `BMF-${String(idPemesanan).padStart(3, '0')}`;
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

export function cariPesananBayar(kode) {
    const target = String(kode || '').trim().toUpperCase();
    if (!target) return null;

    const pemesanan = PEMESANAN.find((p) => kodeBooking(p.id_pemesanan) === target) || null;
    if (!pemesanan) return null;

    const pengunjung = PENGUNJUNG.find((u) => u.id_pengunjung === pemesanan.id_pengunjung) || null;
    const jadwal = JADWAL.find((j) => j.id_jadwal === pemesanan.id_jadwal) || null;
    const paket = jadwal ? PAKET.find((pk) => pk.id_paket === jadwal.id_paket) || null : null;

    return {
        pemesanan,
        kode: kodeBooking(pemesanan.id_pemesanan),
        pemesan: pengunjung ? pengunjung.nama : '[ISI]',
        email: pengunjung ? pengunjung.email : '[ISI]',
        jumlah: pemesanan.jumlah_pengunjung,
        paket: paket ? paket.nama_paket : '[ISI]',
        tanggal: jadwal ? tanggalPanjang(jadwal.tanggal) : '[ISI]',
        jam: jadwal ? `${formatJam(jadwal.jam_mulai)}–${formatJam(jadwal.jam_selesai)} WITA` : '[ISI]',
    };
}

export function validasiPembayaran(metodeId, namaBerkas) {
    if (metodeId === 'midtrans') {
        return { ok: true, metode: { id: 'midtrans', butuhBukti: false } };
    }
    const metode = METODE_BAYAR.find((m) => m.id === metodeId) || null;
    if (!metode) {
        return { ok: false, pesan: 'Pilih salah satu metode pembayaran terlebih dahulu.' };
    }
    if (metode.butuhBukti && !String(namaBerkas || '').trim()) {
        return { ok: false, pesan: 'Pilih berkas bukti pembayaran (JPG, PNG, atau PDF) terlebih dahulu.' };
    }
    return { ok: true, metode };
}

function formatTotal(nilai) {
    const angka = Number(nilai);
    if (!angka || Number.isNaN(angka) || angka <= 0) return 'Harga menyusul';
    return `Rp${angka.toLocaleString('id-ID')}`;
}

function formatPaymentType(type) {
    if (!type) return '-';
    return String(type).replace(/_/g, ' ').toUpperCase();
}

function badgeMeta(status, isMidtrans) {
    switch (status) {
        case 'paid':
            return { cls: 'verified', icon: 'check', label: 'LUNAS (OTOMATIS)' };
        case 'verified':
            return { cls: 'verified', icon: 'check', label: 'TERVERIFIKASI' };
        case 'pending':
            return { cls: 'menunggu', icon: 'clock', label: 'MENUNGGU PEMBAYARAN' };
        case 'expired':
            return { cls: 'ditolak', icon: 'alert', label: 'KEDALUWARSA' };
        case 'cancelled':
            return { cls: 'ditolak', icon: 'alert', label: 'DIBATALKAN' };
        case 'refunded':
            return { cls: 'ditolak', icon: 'alert', label: 'DI-REFUND' };
        case 'ditolak':
            return { cls: 'ditolak', icon: 'alert', label: 'DITOLAK' };
        default:
            return {
                cls: 'menunggu',
                icon: 'clock',
                label: isMidtrans ? 'MENUNGGU PEMBAYARAN' : 'MENUNGGU VERIFIKASI',
            };
    }
}

export default function Pembayaran({
    kode = 'BMF-001',
    pesanan,
    needsVerification,
    verificationFailed = false,
    submissionToken = '',
    midtrans,
}) {
    const page = usePage();
    const serverErrors = page?.props?.errors || {};
    const flashSuccess = page?.props?.flash?.success;
    const bmf = page?.props?.bmf;
    const demo = page?.props?.demo;

    const isLive = pesanan !== undefined || needsVerification !== undefined;
    const midtransEnabled = Boolean(isLive && midtrans?.enabled && midtrans?.client_key && midtrans?.snap_url);

    const metodeList = isLive
        ? [
            ...(midtransEnabled ? [{
                id: 'midtrans',
                nama: 'Pembayaran Online (Midtrans Snap)',
                ringkas: 'QRIS, Virtual Account, GoPay, ShopeePay, Kartu Kredit — verifikasi otomatis & e-tiket langsung terbit.',
                tujuan: midtrans.is_production
                    ? 'Pembayaran aman diproses langsung oleh Midtrans Payment Gateway.'
                    : 'Mode Sandbox Midtrans — gunakan simulator pembayaran Midtrans untuk pengujian.',
                butuhBukti: false,
                isMidtrans: true,
                langkah: [
                    'Klik tombol "Bayar Sekarang" di bawah untuk membuka popup pembayaran Midtrans Snap.',
                    'Pilih metode pembayaran favorit Anda (QRIS, Virtual Account, E-Wallet, atau Kartu).',
                    'Setelah pembayaran berhasil, status pesanan terverifikasi otomatis dan e-tiket langsung aktif.',
                ],
            }] : []),
            {
                id: 'transfer',
                nama: 'Transfer Bank (Manual)',
                ringkas: 'Transfer manual ke rekening resmi pengelola, lalu unggah bukti bayar.',
                tujuan: bmf?.bank_info || 'Transfer ke rekening resmi Bali Mesari Farm (hubungi loket/pengelola bila belum tertera).',
                butuhBukti: true,
                langkah: [
                    `Lakukan transfer sesuai total tagihan ke ${bmf?.bank_info || 'rekening resmi Bali Mesari Farm'}.`,
                    'Cantumkan kode pemesanan pada berita transfer agar mudah diverifikasi admin.',
                    'Simpan tangkapan layar atau foto struk, lalu unggah berkasnya di bagian di bawah ini.',
                ],
            },
            {
                id: 'qris',
                nama: 'QRIS (Manual)',
                ringkas: 'Pindai QRIS resmi pengelola dan unggah bukti transaksi berhasil.',
                tujuan: bmf?.qris_info || 'QRIS resmi Bali Mesari Farm (tersedia di loket / pengelola).',
                butuhBukti: true,
                langkah: [
                    'Buka aplikasi perbankan atau dompet digital yang mendukung QRIS.',
                    `Pindai ${bmf?.qris_info || 'kode QRIS resmi Bali Mesari Farm'} dan masukkan nominal sesuai tagihan.`,
                    'Simpan bukti transaksi berhasil, lalu unggah berkasnya pada kontrol di bawah.',
                ],
            },
            {
                id: 'lokasi',
                nama: 'Bayar di Lokasi',
                ringkas: 'Konfirmasi rencana pembayaran langsung saat kedatangan.',
                tujuan: bmf?.lokasi_info || 'Pembayaran langsung di loket pintu masuk Kelurahan Kesiman sebelum sesi dimulai.',
                butuhBukti: false,
                langkah: [
                    'Tunjukkan kode pemesanan kepada petugas di loket pintu masuk Kelurahan Kesiman.',
                    'Selesaikan pembayaran paling lambat 10 menit sebelum sesi kunjungan dimulai.',
                    'Konfirmasi metode ini di bawah agar pesanan tercatat menunggu verifikasi pengelola.',
                ],
            },
        ]
        : METODE_BAYAR;

    const data = isLive
        ? (pesanan
            ? {
                ...pesanan,
                tanggal: tanggalPanjang(pesanan.tanggal),
                jam: `${formatJam(pesanan.jam_mulai)}–${formatJam(pesanan.jam_selesai)} WITA`,
            }
            : null)
        : cariPesananBayar(kode);

    const demoBayarEmail = () => {
        const up = String(kode || '').trim().toUpperCase();
        if (up === 'BMF-001') return demo?.cekEmail || 'budi.demo@balimesarifarm.test';
        if (up === 'BMF-003') return demo?.ulasanEmail || 'putu.demo@balimesarifarm.test';
        return demo?.bayarEmail || 'sari.demo@balimesarifarm.test';
    };

    const [metodeId, setMetodeId] = useState(() => {
        if (pesanan?.pembayaran?.metode && metodeList.some((m) => m.id === pesanan.pembayaran.metode)) {
            return pesanan.pembayaran.metode;
        }
        if (midtransEnabled) return 'midtrans';
        return demo?.enabled ? 'lokasi' : metodeList[0].id;
    });
    const [berkas, setBerkas] = useState(null);
    const [namaBerkas, setNamaBerkas] = useState('');
    const [emailVerif, setEmailVerif] = useState(pesanan?.email || (demo?.enabled ? demoBayarEmail() : ''));
    const [galat, setGalat] = useState(null);
    const [infoBanner, setInfoBanner] = useState(null);
    const [menungguVerifikasi, setMenungguVerifikasi] = useState(false);
    const [mengirim, setMengirim] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [ubahUlang, setUbahUlang] = useState(false);

    useEffect(() => {
        if (midtransEnabled && data) {
            loadMidtransSnap(midtrans.snap_url, midtrans.client_key).catch(() => {
                // Akan dicoba muat ulang saat tombol bayar diklik.
            });
        }
    }, [midtransEnabled, midtrans?.snap_url, midtrans?.client_key, Boolean(data)]);

    const metodeAktif = metodeList.find((m) => m.id === metodeId) || metodeList[0];
    const pembayaranServer = isLive ? pesanan?.pembayaran : null;
    const isMidtransPayment = Boolean(pembayaranServer?.is_midtrans);
    const isReservationPending = isLive && data?.status === 'menunggu'
        && !['paid', 'verified', 'refunded', 'cancelled', 'expired'].includes(pembayaranServer?.status || '');
    const isReservationCancelled = isLive && data?.status === 'batal';

    const showStatusPanel = isLive
        ? (Boolean(pembayaranServer) && !ubahUlang) || isReservationCancelled
        : menungguVerifikasi;

    const currentStatus = pembayaranServer?.status || (isReservationCancelled ? 'cancelled' : 'menunggu');
    const badge = badgeMeta(currentStatus, isMidtransPayment);

    function pilihMetode(id) {
        setMetodeId(id);
        setGalat(null);
        setInfoBanner(null);
    }

    function pilihBerkas(e) {
        const file = e.target.files?.[0] || null;
        setBerkas(file);
        setNamaBerkas(file ? file.name : '');
        setGalat(null);
    }

    function verifikasiAkses(e) {
        e.preventDefault();
        if (!kode || !emailVerif.trim()) return;

        router.post(
            `/pembayaran/${encodeURIComponent(kode)}/verifikasi`,
            { email: emailVerif.trim() },
            { preserveScroll: true }
        );
    }

    async function syncPaymentStatus({ silent = false } = {}) {
        if (!isLive || !data?.id_pemesanan || syncing) return;
        setSyncing(true);
        if (!silent) {
            setGalat(null);
        }
        try {
            const res = await apiPostJson(`/api/reservations/${data.id_pemesanan}/sync-payment`, {
                email: data.email || emailVerif,
            });
            if (res.status === 'paid') {
                setInfoBanner('Pembayaran terverifikasi otomatis! E-tiket Anda sudah terbit.');
            } else if (res.status === 'pending' && !silent) {
                setInfoBanner('Status transaksi masih menunggu pembayaran. Selesaikan pembayaran pada metode yang dipilih.');
            } else if ((res.status === 'expired' || res.status === 'cancelled') && !silent) {
                setInfoBanner('Transaksi telah kedaluwarsa atau dibatalkan.');
            }
            setUbahUlang(false);
            router.reload({ only: ['pesanan'], preserveScroll: true });
        } catch (err) {
            if (!silent) {
                setGalat(err.message || 'Gagal menyinkronkan status pembayaran.');
            }
        } finally {
            setSyncing(false);
        }
    }

    async function bayarDenganMidtrans(forceNew = false) {
        if (!isLive || !data?.id_pemesanan || mengirim) return;
        setGalat(null);
        setInfoBanner(null);
        setMengirim(true);

        try {
            const tokenRes = await apiPostJson('/api/payments/snap-token', {
                reservation_id: data.id_pemesanan,
                kode: data.kode,
                email: data.email || emailVerif,
                force_new: forceNew,
            });

            const snap = await loadMidtransSnap(
                tokenRes.snap_url || midtrans?.snap_url,
                tokenRes.client_key || midtrans?.client_key
            );

            snap.pay(tokenRes.snap_token, {
                onSuccess: () => {
                    setInfoBanner('Pembayaran berhasil! Sedang memverifikasi status...');
                    syncPaymentStatus();
                },
                onPending: () => {
                    setInfoBanner('Menunggu penyelesaian pembayaran Anda...');
                    syncPaymentStatus();
                },
                onError: () => {
                    setGalat('Pembayaran gagal diproses oleh Midtrans. Silakan coba lagi.');
                },
                onClose: () => {
                    syncPaymentStatus({ silent: true });
                },
            });
        } catch (err) {
            setGalat(err.message || 'Gagal memulai pembayaran Midtrans.');
        } finally {
            setMengirim(false);
        }
    }

    async function batalkanPesanan() {
        if (!isLive || !data?.id_pemesanan || cancelling) return;
        if (typeof window !== 'undefined') {
            const ok = window.confirm(
                `Batalkan pesanan ${data.kode}? Kuota sesi akan dikembalikan dan transaksi yang tertunda akan dibatalkan.`
            );
            if (!ok) return;
        }

        setCancelling(true);
        setGalat(null);
        setInfoBanner(null);

        try {
            const res = await apiPostJson(`/api/reservations/${data.id_pemesanan}/cancel`, {
                email: data.email || emailVerif,
            });
            setInfoBanner(res.message || 'Pesanan berhasil dibatalkan.');
            setUbahUlang(false);
            router.reload({ only: ['pesanan'], preserveScroll: true });
        } catch (err) {
            setGalat(err.message || 'Gagal membatalkan pesanan.');
        } finally {
            setCancelling(false);
        }
    }

    function konfirmasi(e) {
        e.preventDefault();

        if (isLive && metodeId === 'midtrans') {
            bayarDenganMidtrans(false);
            return;
        }

        const cek = validasiPembayaran(metodeId, namaBerkas);
        if (!cek.ok) {
            setGalat(cek.pesan);
            return;
        }

        if (!isLive) {
            setGalat(null);
            setMenungguVerifikasi(true);
            return;
        }

        if (mengirim) return;

        setGalat(null);
        router.visit(`/pembayaran/${encodeURIComponent(kode)}`, {
            method: 'post',
            data: {
                email: data?.email || emailVerif,
                metode: metodeId,
                bukti_bayar: berkas,
                idempotency_key: submissionToken,
            },
            preserveScroll: true,
            onStart: () => setMengirim(true),
            onSuccess: () => setUbahUlang(false),
            onFinish: () => setMengirim(false),
        });
    }

    const galatGabung = galat || serverErrors.bukti_bayar || serverErrors.email || serverErrors.metode || serverErrors.pembayaran;

    return (
        <>
            <SeoHead title={data ? `Pembayaran ${data.kode} — Bali Mesari Farm` : 'Pembayaran — Bali Mesari Farm'} preferPropTitle />
            <Navigation />

            <main id="main" className="pby2">
                <div className="pby2__inner">
                    <nav className="pby2__crumb" aria-label="Breadcrumb">
                        <Link href="/">Beranda</Link>
                        <span aria-hidden="true">/</span>
                        <Link href="/reservasi">Reservasi</Link>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page">Pembayaran</span>
                    </nav>

                    <header className="pby2__head">
                        <p className="pby2__eyebrow">Langkah 4 dari 5 · Pembayaran</p>
                        <h1 className="pby2__judul">Pembayaran reservasi</h1>
                        {!isLive ? (
                            <p className="pby2__note">
                                [CONTOH] Halaman ini mode prototipe memakai data dummy — metode resmi, nomor rekening, dan
                                unggah berkas sungguhan dihubungkan pada tahap backend.
                            </p>
                        ) : infoBanner ? (
                            <p className="pby2__note" role="status">{infoBanner}</p>
                        ) : flashSuccess ? (
                            <p className="pby2__note" role="status">{flashSuccess}</p>
                        ) : null}
                    </header>

                    {isLive && needsVerification ? (
                        <section className="pby2__card" aria-labelledby="pby2-verif-judul">
                            <h2 id="pby2-verif-judul" className="pby2__label">
                                Verifikasi kepemilikan pesanan {kode}
                            </h2>
                            <p className="pby2__status-teks">
                                Masukkan email yang Anda gunakan saat membuat reservasi untuk membuka rincian pembayaran.
                            </p>
                            <form onSubmit={verifikasiAkses}>
                                <FormField
                                    id="pby2-email-verif"
                                    name="email"
                                    type="email"
                                    label="Email pemesan"
                                    required
                                    value={emailVerif}
                                    onChange={(e) => setEmailVerif(e.target.value)}
                                    error={
                                        serverErrors.email
                                        || (verificationFailed ? 'Email tidak cocok dengan data pemesanan ini.' : undefined)
                                    }
                                />
                                <div className="pby2__aksi">
                                    <Button type="submit" variant="primary">
                                        Buka rincian pembayaran
                                    </Button>
                                    <Button variant="secondary" href="/cek">
                                        Cek status reservasi
                                    </Button>
                                </div>
                            </form>
                        </section>
                    ) : data ? (
                        <div className="pby2__grid">
                            <div className="pby2__main">
                                {showStatusPanel ? (
                                    <section className="pby2__status" role="status" aria-labelledby="pby2-status-judul">
                                        <span className={`pby2__badge pby2__badge--${badge.cls}`}>
                                            <Icon name={badge.icon} size={14} />
                                            {badge.label}
                                        </span>
                                        <h2 id="pby2-status-judul" className="pby2__status-judul">
                                            {!isLive
                                                ? 'Prototipe: bukti pembayaran tidak diunggah ke server'
                                                : currentStatus === 'paid'
                                                    ? 'Pembayaran Anda telah lunas & terverifikasi otomatis'
                                                    : currentStatus === 'verified'
                                                        ? 'Pembayaran Anda telah diverifikasi admin'
                                                        : currentStatus === 'refunded'
                                                            ? 'Pembayaran telah di-refund'
                                                            : currentStatus === 'expired'
                                                                ? 'Batas waktu pembayaran telah kedaluwarsa'
                                                                : currentStatus === 'cancelled'
                                                                    ? 'Pesanan telah dibatalkan'
                                                                    : currentStatus === 'ditolak'
                                                                        ? 'Bukti pembayaran ditolak admin'
                                                                        : isMidtransPayment
                                                                            ? 'Menunggu penyelesaian pembayaran Midtrans'
                                                                            : 'Bukti pembayaran menunggu verifikasi admin'}
                                        </h2>
                                        <p className="pby2__status-teks">
                                            {!isLive ? (
                                                <>
                                                    Pada sistem aktif nanti, bukti pembayaran untuk kode{' '}
                                                    <strong>{data.kode}</strong> masuk ke antrean verifikasi admin.
                                                </>
                                            ) : currentStatus === 'paid' || currentStatus === 'verified' ? (
                                                <>
                                                    Pembayaran untuk kode <strong>{data.kode}</strong> telah diterima.
                                                    E-tiket Anda sudah terbit dan siap ditunjukkan saat kedatangan.
                                                </>
                                            ) : currentStatus === 'refunded' ? (
                                                <>
                                                    Dana untuk pesanan <strong>{data.kode}</strong> telah diproses refund oleh admin
                                                    {pembayaranServer?.refund_reason ? ` (${pembayaranServer.refund_reason})` : ''}.
                                                </>
                                            ) : ['expired', 'cancelled', 'ditolak'].includes(currentStatus) ? (
                                                <>
                                                    Pemesanan <strong>{data.kode}</strong> tidak aktif dan kuota sesi telah
                                                    dikembalikan. Silakan buat reservasi baru apabila ingin menjadwalkan ulang kunjungan.
                                                </>
                                            ) : isMidtransPayment ? (
                                                <>
                                                    Selesaikan pembayaran Anda melalui Midtrans Snap untuk kode{' '}
                                                    <strong>{data.kode}</strong>. Setelah berhasil, status akan berubah otomatis
                                                    menjadi lunas dan e-tiket langsung terbit.
                                                </>
                                            ) : (
                                                <>
                                                    Status pembayaran untuk kode <strong>{data.kode}</strong> tercatat dalam
                                                    antrean verifikasi pengelola. Setelah diverifikasi, e-tiket dapat diakses
                                                    di halaman cek status.
                                                </>
                                            )}
                                        </p>

                                        <dl className="pby2__dl">
                                            <div className="pby2__dl-row">
                                                <dt>Metode pembayaran</dt>
                                                <dd>
                                                    {isMidtransPayment
                                                        ? `Midtrans${pembayaranServer?.payment_type ? ` (${formatPaymentType(pembayaranServer.payment_type)})` : ''}`
                                                        : metodeAktif.nama}
                                                </dd>
                                            </div>
                                            {isMidtransPayment && pembayaranServer?.midtrans_order_id ? (
                                                <div className="pby2__dl-row">
                                                    <dt>Order ID Midtrans</dt>
                                                    <dd>{pembayaranServer.midtrans_order_id}</dd>
                                                </div>
                                            ) : null}
                                            {isMidtransPayment && pembayaranServer?.midtrans_transaction_id ? (
                                                <div className="pby2__dl-row">
                                                    <dt>Transaction ID</dt>
                                                    <dd>{pembayaranServer.midtrans_transaction_id}</dd>
                                                </div>
                                            ) : null}
                                            {!isMidtransPayment ? (
                                                <div className="pby2__dl-row">
                                                    <dt>Berkas bukti</dt>
                                                    <dd>
                                                        {isLive
                                                            ? (pembayaranServer?.has_bukti ? 'Tersimpan aman di server' : 'Tidak memerlukan unggah bukti')
                                                            : (namaBerkas || 'Tidak memerlukan unggah bukti')}
                                                    </dd>
                                                </div>
                                            ) : null}
                                            <div className="pby2__dl-row">
                                                <dt>Status pembayaran</dt>
                                                <dd>{badge.label}</dd>
                                            </div>
                                        </dl>

                                        {galatGabung ? (
                                            <p className="ui-field__error" role="alert">
                                                <Icon name="alert" size={16} />
                                                {galatGabung}
                                            </p>
                                        ) : null}

                                        <div className="pby2__aksi">
                                            {isLive && (currentStatus === 'paid' || currentStatus === 'verified') ? (
                                                <Button variant="primary" href={`/tiket/${encodeURIComponent(data.kode)}`}>
                                                    Lihat E-Tiket
                                                </Button>
                                            ) : isLive && ['expired', 'cancelled', 'ditolak', 'refunded'].includes(currentStatus) ? (
                                                <Button variant="primary" href="/reservasi">
                                                    Buat reservasi baru
                                                </Button>
                                            ) : isLive && isMidtransPayment && currentStatus === 'pending' ? (
                                                <>
                                                    <Button
                                                        variant="primary"
                                                        type="button"
                                                        disabled={mengirim}
                                                        onClick={() => bayarDenganMidtrans(false)}
                                                    >
                                                        {mengirim ? 'Membuka Midtrans...' : 'Lanjutkan Pembayaran'}
                                                    </Button>
                                                    <Button
                                                        variant="secondary"
                                                        type="button"
                                                        disabled={syncing}
                                                        onClick={() => syncPaymentStatus()}
                                                    >
                                                        {syncing ? 'Memeriksa...' : 'Periksa Status'}
                                                    </Button>
                                                </>
                                            ) : (
                                                <Button variant="primary" href="/cek">
                                                    Cek status reservasi
                                                </Button>
                                            )}

                                            {(!isLive || (isReservationPending && !isMidtransPayment)) ? (
                                                <Button
                                                    variant="secondary"
                                                    type="button"
                                                    onClick={() => {
                                                        setMenungguVerifikasi(false);
                                                        setUbahUlang(true);
                                                    }}
                                                >
                                                    Ubah metode / bukti
                                                </Button>
                                            ) : null}

                                            {isReservationPending ? (
                                                <Button
                                                    variant="danger"
                                                    type="button"
                                                    disabled={cancelling}
                                                    onClick={batalkanPesanan}
                                                >
                                                    {cancelling ? 'Membatalkan...' : 'Batalkan Pesanan'}
                                                </Button>
                                            ) : null}
                                        </div>
                                    </section>
                                ) : (
                                    <form className="pby2__card" onSubmit={konfirmasi} noValidate>
                                        <fieldset className="pby2__fieldset">
                                            <legend className="pby2__label">1. Pilih metode pembayaran</legend>
                                            <div
                                                className="pby2__metode-list"
                                                role="radiogroup"
                                                aria-label="Pilih metode pembayaran"
                                            >
                                                {metodeList.map((m) => {
                                                    const aktif = m.id === metodeId;
                                                    return (
                                                        <label
                                                            key={m.id}
                                                            className={`pby2__metode${aktif ? ' pby2__metode--on' : ''}`}
                                                        >
                                                            <input
                                                                type="radio"
                                                                name="metode"
                                                                value={m.id}
                                                                checked={aktif}
                                                                onChange={() => pilihMetode(m.id)}
                                                            />
                                                            <span className="pby2__metode-body">
                                                                <span className="pby2__metode-nama">{m.nama}</span>
                                                                <span className="pby2__metode-ket">{m.ringkas}</span>
                                                            </span>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        </fieldset>

                                        <section className="pby2__instruksi" aria-labelledby="pby2-inst-judul">
                                            <h2 id="pby2-inst-judul" className="pby2__label">
                                                2. Instruksi pembayaran
                                            </h2>
                                            <p className="pby2__tujuan">{metodeAktif.tujuan}</p>
                                            <ol className="pby2__steps">
                                                {metodeAktif.langkah.map((item) => (
                                                    <li key={item}>{item}</li>
                                                ))}
                                            </ol>
                                        </section>

                                        {!metodeAktif.isMidtrans ? (
                                            <section className="pby2__upload" aria-labelledby="pby2-up-judul">
                                                <h2 id="pby2-up-judul" className="pby2__label">
                                                    3. Unggah bukti pembayaran {isLive ? '' : '(kontrol tampilan)'}
                                                </h2>

                                                {metodeAktif.butuhBukti ? (
                                                    <div className="pby2__drop">
                                                        <label htmlFor="pby2-file" className="ui-field__label">
                                                            Pilih berkas bukti (JPG, PNG, atau PDF)
                                                        </label>
                                                        <input
                                                            id="pby2-file"
                                                            name="bukti_bayar"
                                                            type="file"
                                                            accept="image/jpeg,image/png,application/pdf"
                                                            className="pby2__file"
                                                            onChange={pilihBerkas}
                                                        />
                                                        <p className="ui-field__hint">
                                                            {isLive
                                                                ? 'Maksimal ukuran berkas 2 MB. File disimpan secara privat untuk verifikasi admin.'
                                                                : 'Mode prototipe: berkas hanya dibaca namanya di layar dan tidak diunggah ke server.'}
                                                        </p>
                                                        {namaBerkas ? (
                                                            <div className="pby2__file-info">
                                                                <span>Berkas dipilih: {namaBerkas}</span>
                                                                <button
                                                                    type="button"
                                                                    className="pby2__hapus"
                                                                    onClick={() => {
                                                                        setBerkas(null);
                                                                        setNamaBerkas('');
                                                                    }}
                                                                >
                                                                    Hapus
                                                                </button>
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                ) : (
                                                    <p className="pby2__upload-skip">
                                                        Metode pembayaran di lokasi tidak memerlukan unggah bukti transfer.
                                                    </p>
                                                )}
                                            </section>
                                        ) : null}

                                        {galatGabung ? (
                                            <p className="ui-field__error" role="alert">
                                                <Icon name="alert" size={16} />
                                                {galatGabung}
                                            </p>
                                        ) : null}

                                        <div className="pby2__aksi">
                                            <Button type="submit" variant="primary" disabled={mengirim}>
                                                {!isLive
                                                    ? 'Konfirmasi pembayaran (prototipe)'
                                                    : metodeAktif.isMidtrans
                                                        ? (mengirim ? 'Membuka Midtrans...' : 'Bayar Sekarang')
                                                        : (mengirim ? 'Mengunggah...' : 'Konfirmasi pembayaran')}
                                            </Button>
                                            {isReservationPending ? (
                                                <Button
                                                    type="button"
                                                    variant="danger"
                                                    disabled={cancelling}
                                                    onClick={batalkanPesanan}
                                                >
                                                    {cancelling ? 'Membatalkan...' : 'Batalkan Pesanan'}
                                                </Button>
                                            ) : (
                                                <Button variant="secondary" href="/reservasi">
                                                    Kembali ke reservasi
                                                </Button>
                                            )}
                                        </div>
                                    </form>
                                )}
                            </div>

                            <aside className="pby2__ringkas" aria-labelledby="pby2-ringkas-judul">
                                <h2 id="pby2-ringkas-judul" className="pby2__label">
                                    Ringkasan pesanan
                                </h2>
                                <div className="pby2__ringkas-head">
                                    <p className="pby2__kode">{data.kode}</p>
                                    <span className={`pby2__badge pby2__badge--${isLive ? (data.status || 'menunggu') : 'menunggu'}`}>
                                        <Icon
                                            name={
                                                data.status === 'lunas'
                                                    ? 'check'
                                                    : data.status === 'batal'
                                                        ? 'alert'
                                                        : 'clock'
                                            }
                                            size={14}
                                        />
                                        {isLive ? String(data.status || 'menunggu').toUpperCase() : 'MENUNGGU'}
                                    </span>
                                </div>

                                <dl className="pby2__dl">
                                    <div className="pby2__dl-row">
                                        <dt>Pemesan</dt>
                                        <dd>{data.pemesan}</dd>
                                    </div>
                                    <div className="pby2__dl-row">
                                        <dt>Paket wisata</dt>
                                        <dd>{`${data.paket} · ${data.jumlah} orang`}</dd>
                                    </div>
                                    <div className="pby2__dl-row">
                                        <dt>Jadwal kunjungan</dt>
                                        <dd>{`${data.tanggal} · ${data.jam}`}</dd>
                                    </div>
                                    <div className="pby2__dl-row pby2__dl-total">
                                        <dt>Total pembayaran</dt>
                                        <dd>{isLive ? formatTotal(data.total_biaya) : 'Harga menyusul'}</dd>
                                    </div>
                                </dl>

                                <p className="pby2__ringkas-note">
                                    {isLive
                                        ? (midtransEnabled
                                            ? 'Pembayaran melalui Midtrans terverifikasi otomatis dan e-tiket langsung terbit.'
                                            : bmf?.whatsapp
                                                ? `E-tiket terbit setelah admin memverifikasi bukti pembayaran. Butuh bantuan? WhatsApp pengelola ${bmf.whatsapp}.`
                                                : 'E-tiket terbit setelah admin memverifikasi bukti pembayaran. Simpan kode pemesanan Anda untuk cek status.')
                                        : 'E-tiket terbit setelah admin memverifikasi bukti pembayaran. Butuh bantuan? WhatsApp pengelola [ISI nomor].'}
                                </p>
                            </aside>
                        </div>
                    ) : (
                        <section className="pby2__kosong" role={isLive ? undefined : 'alert'} aria-labelledby="pby2-kosong-judul">
                            <h2 id="pby2-kosong-judul" className="pby2__kosong-judul">
                                {isLive ? 'Masukkan kode pemesanan terlebih dahulu' : 'Pemesanan tidak ditemukan'}
                            </h2>
                            <p className="pby2__kosong-teks">
                                {isLive ? (
                                    'Buka halaman Cek Status untuk mencari pemesanan Anda menggunakan kode booking dan email, lalu lanjutkan ke halaman pembayaran.'
                                ) : (
                                    <>
                                        Kode <strong>{kode}</strong> tidak cocok dengan data pemesanan contoh.
                                    </>
                                )}
                            </p>
                            <div className="pby2__aksi">
                                {isLive ? (
                                    <Button variant="primary" href="/cek">
                                        Cek status reservasi
                                    </Button>
                                ) : (
                                    <Button variant="primary" href="/pembayaran/BMF-001">
                                        Lihat contoh pembayaran (BMF-001)
                                    </Button>
                                )}
                                <Button variant="secondary" href="/reservasi">
                                    Buat reservasi baru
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
