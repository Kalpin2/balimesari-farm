import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import SeoHead from '../../Components/SeoHead';
import Navigation from '../../Components/Navigation';
import Footer from '../../Components/Footer';
import Button from '../../Components/Button';
import FormField from '../../Components/FormField';
import Icon from '../../Components/Icon';
import CopyCodeButton from '../../Components/CopyCodeButton';
import { apiPostJson, loadMidtransSnap } from '../../utils/midtransSnap';
import { PEMESANAN, PENGUNJUNG } from '../../mock/pemesanan';
import JADWAL from '../../mock/jadwal';
import PAKET from '../../mock/paket';

/*
 * H14 + Midtrans Snap — Halaman publik Pembayaran (/pembayaran & /pembayaran/{kode}).
 * Alur pembayaran 100% melalui Midtrans Snap (QRIS, VA, GoPay, ShopeePay, Kartu Kredit)
 * dengan verifikasi otomatis, sinkronisasi status aktif, dan pembatalan pesanan pending.
 */
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const METODE_MIDTRANS_BADGES = ['QRIS', 'Virtual Account', 'GoPay', 'ShopeePay', 'Kartu Kredit'];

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

function formatTotal(nilai) {
    const angka = Number(nilai);
    if (!angka || Number.isNaN(angka) || angka <= 0) return 'Harga menyusul';
    return `Rp${angka.toLocaleString('id-ID')}`;
}

function formatPaymentType(type) {
    if (!type) return '-';
    return String(type).replace(/_/g, ' ').toUpperCase();
}

function badgeMeta(status) {
    switch (status) {
        case 'paid':
            return { cls: 'verified', icon: 'check', label: 'LUNAS (OTOMATIS)' };
        case 'verified':
            return { cls: 'verified', icon: 'check', label: 'TERVERIFIKASI' };
        case 'partially_refunded':
            return { cls: 'partial', icon: 'alert', label: 'REFUND PARSIAL' };
        case 'refund_requested':
            return { cls: 'menunggu', icon: 'clock', label: 'PENGAJUAN REFUND DIPROSES' };
        case 'refund_processing':
            return { cls: 'refund-proc', icon: 'clock', label: 'PROSES REFUND' };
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
            return { cls: 'menunggu', icon: 'clock', label: 'MENUNGGU PEMBAYARAN' };
    }
}

export default function Pembayaran({
    kode = 'BMF-001',
    pesanan,
    needsVerification,
    verificationFailed = false,
    midtrans,
}) {
    const page = usePage();
    const serverErrors = page?.props?.errors || {};
    const flashSuccess = page?.props?.flash?.success;
    const flashError = page?.props?.flash?.error;
    const demo = page?.props?.demo;

    const isLive = pesanan !== undefined || needsVerification !== undefined;
    const midtransReady = Boolean(isLive && midtrans?.enabled && midtrans?.client_key && midtrans?.snap_url);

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

    const [emailVerif, setEmailVerif] = useState(pesanan?.email || (demo?.enabled ? demoBayarEmail() : ''));
    const [galat, setGalat] = useState(null);
    const [infoBanner, setInfoBanner] = useState(null);
    const [mengirim, setMengirim] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [cancelModalOpen, setCancelModalOpen] = useState(false);
    const syncingRef = useRef(false);
    const lastSyncAtRef = useRef(0);
    const retryTimerRef = useRef(null);

    useEffect(() => {
        if (!cancelModalOpen) return undefined;
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && !cancelling) {
                setCancelModalOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [cancelModalOpen, cancelling]);

    const pembayaranServer = isLive ? pesanan?.pembayaran : null;
    const currentStatus = pembayaranServer?.status || (data?.status === 'batal' ? 'cancelled' : 'unpaid');
    const isFinalPaid = ['paid', 'verified', 'partially_refunded', 'refund_requested', 'refund_processing'].includes(currentStatus);
    const isFinalClosed = ['expired', 'cancelled', 'ditolak', 'refunded'].includes(currentStatus) || data?.status === 'batal';
    const isPendingOrder = isLive && data?.status === 'menunggu' && !isFinalPaid && !isFinalClosed;
    const hasActiveSnapOrder = Boolean(pembayaranServer?.midtrans_order_id && currentStatus === 'pending');

    useEffect(() => {
        if (midtransReady && data && !isFinalPaid && !isFinalClosed) {
            loadMidtransSnap(midtrans.snap_url, midtrans.client_key).catch(() => {
                // Akan dicoba muat ulang saat tombol Bayar Sekarang diklik.
            });
        }
    }, [midtransReady, midtrans?.snap_url, midtrans?.client_key, Boolean(data), isFinalPaid, isFinalClosed]);

    const badge = badgeMeta(currentStatus);

    function verifikasiAkses(e) {
        e.preventDefault();
        if (!kode || !emailVerif.trim()) return;

        router.post(
            `/pembayaran/${encodeURIComponent(kode)}/verifikasi`,
            { email: emailVerif.trim() },
            { preserveScroll: true }
        );
    }

    const syncPaymentStatus = useCallback(async ({ silent = false, force = false, retryCount = 0 } = {}) => {
        if (!isLive || !data?.id_pemesanan || syncingRef.current) return;
        const now = Date.now();
        if (!force && now - lastSyncAtRef.current < 1500) return;

        syncingRef.current = true;
        lastSyncAtRef.current = now;
        setSyncing(true);
        if (!silent) {
            setGalat(null);
            setInfoBanner('Sedang memverifikasi status pembayaran langsung ke Midtrans...');
        }

        try {
            const res = await apiPostJson(`/api/reservations/${encodeURIComponent(data.kode || data.id_pemesanan)}/sync-payment`, {
                email: data.email || emailVerif,
            });
            const paidNow = Boolean(res.is_paid || res.status === 'paid' || res.reservation_status === 'lunas');
            const closedNow = ['expired', 'cancelled', 'refunded'].includes(res.status) || res.reservation_status === 'batal';

            if (paidNow) {
                setInfoBanner('Pembayaran terverifikasi otomatis! E-tiket Anda sudah terbit.');
                router.reload({ only: ['pesanan'], preserveScroll: true });
                return;
            }

            if (closedNow) {
                setInfoBanner('Transaksi telah kedaluwarsa atau dibatalkan.');
                router.reload({ only: ['pesanan'], preserveScroll: true });
                return;
            }

            if (res.status === 'pending' && retryCount > 0) {
                if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
                retryTimerRef.current = setTimeout(() => {
                    syncPaymentStatus({ silent: true, force: true, retryCount: retryCount - 1 });
                }, 2500);
            } else if (res.status === 'pending' && !silent) {
                setInfoBanner('Transaksi masih menunggu penyelesaian pembayaran.');
            }
        } catch (err) {
            if (!silent) {
                setGalat(err.message || 'Gagal menyinkronkan status pembayaran.');
            }
        } finally {
            syncingRef.current = false;
            setSyncing(false);
        }
    }, [isLive, data?.id_pemesanan, data?.kode, data?.email, emailVerif]);

    useEffect(() => () => {
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    }, []);

    // Auto-sync when returning to this payment page or switching back to this browser tab.
    useEffect(() => {
        if (!isLive || !isPendingOrder || !hasActiveSnapOrder) return undefined;

        syncPaymentStatus({ silent: true, force: true });

        const onReturn = () => {
            if (document.visibilityState === 'visible') {
                syncPaymentStatus({ silent: true });
            }
        };

        window.addEventListener('focus', onReturn);
        document.addEventListener('visibilitychange', onReturn);
        return () => {
            window.removeEventListener('focus', onReturn);
            document.removeEventListener('visibilitychange', onReturn);
        };
    }, [isLive, isPendingOrder, hasActiveSnapOrder, syncPaymentStatus]);

    async function bayarDenganMidtrans() {
        if (!isLive || !data?.id_pemesanan || mengirim || syncingRef.current) return;
        setGalat(null);
        setInfoBanner(null);
        setMengirim(true);

        try {
            const tokenRes = await apiPostJson('/api/payments/snap-token', {
                reservation_id: data.id_pemesanan,
                kode: data.kode,
                email: data.email || emailVerif,
            });

            const snap = await loadMidtransSnap(
                tokenRes.snap_url || midtrans?.snap_url,
                tokenRes.client_key || midtrans?.client_key
            );

            snap.pay(tokenRes.snap_token, {
                onSuccess: () => {
                    syncPaymentStatus({ force: true, retryCount: 2 });
                },
                onPending: () => {
                    syncPaymentStatus({ force: true, retryCount: 1 });
                },
                onError: () => {
                    setGalat('Pembayaran gagal diproses oleh Midtrans. Silakan coba lagi.');
                },
                onClose: () => {
                    syncPaymentStatus({ force: true, retryCount: 1 });
                },
            });
        } catch (err) {
            if (err?.status === 409 || err?.data?.already_paid) {
                setInfoBanner(err.message || 'Pembayaran sudah lunas! Memuat e-tiket...');
                router.reload({ only: ['pesanan'], preserveScroll: true });
            } else {
                setGalat(err.message || 'Gagal memulai pembayaran Midtrans.');
            }
        } finally {
            setMengirim(false);
        }
    }

    async function batalkanPesanan() {
        if (!isLive || !data?.id_pemesanan || cancelling) return;

        setCancelling(true);
        setGalat(null);
        setInfoBanner(null);

        try {
            const res = await apiPostJson(`/api/reservations/${encodeURIComponent(data.kode || data.id_pemesanan)}/cancel`, {
                email: data.email || emailVerif,
            });
            setCancelModalOpen(false);
            setInfoBanner(res.message || 'Pesanan berhasil dibatalkan.');
            router.reload({ only: ['pesanan'], preserveScroll: true });
        } catch (err) {
            setCancelModalOpen(false);
            setGalat(err.message || 'Gagal membatalkan pesanan.');
        } finally {
            setCancelling(false);
        }
    }

    const galatGabung = galat || serverErrors.email || serverErrors.pembayaran;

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
                        <h1 className="pby2__judul">Pembayaran <em>reservasi</em></h1>
                        {infoBanner ? (
                            <p className="ui-flash ui-flash--info pby2__flash" role="status">
                                <Icon name="info" size={16} />
                                {infoBanner}
                            </p>
                        ) : flashError ? (
                            <p className="ui-flash ui-flash--error pby2__flash" role="alert">
                                <Icon name="alert" size={16} />
                                {flashError}
                            </p>
                        ) : flashSuccess ? (
                            <p className="ui-flash ui-flash--ok pby2__flash" role="status">
                                <Icon name="check" size={16} />
                                {flashSuccess}
                            </p>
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
                            <form onSubmit={verifikasiAkses} className="pby2__verif-form">
                                <FormField
                                    id="pby2-email-verif"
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
                                {isFinalPaid || isFinalClosed ? (
                                    <section className="pby2__status" role="status" aria-labelledby="pby2-status-judul">
                                        <span className={`pby2__badge pby2__badge--${badge.cls}`}>
                                            <Icon name={badge.icon} size={14} />
                                            {badge.label}
                                        </span>
                                        <h2 id="pby2-status-judul" className="pby2__status-judul">
                                            {currentStatus === 'paid' || currentStatus === 'verified'
                                                ? 'Pembayaran Anda telah lunas & terverifikasi otomatis'
                                                : currentStatus === 'partially_refunded'
                                                    ? 'Pembayaran telah menerima refund parsial'
                                                    : currentStatus === 'refund_processing'
                                                        ? 'Refund pembayaran Anda sedang diproses ke Midtrans'
                                                        : currentStatus === 'refund_requested'
                                                            ? 'Pengajuan refund Anda sedang diproses admin'
                                                            : currentStatus === 'refunded'
                                                                ? 'Pembayaran telah di-refund'
                                                                : currentStatus === 'expired'
                                                                    ? 'Batas waktu pembayaran telah kedaluwarsa'
                                                                    : 'Pesanan telah dibatalkan'}
                                        </h2>
                                        <p className="pby2__status-teks">
                                            {currentStatus === 'paid' || currentStatus === 'verified' ? (
                                                <>
                                                    Pembayaran untuk kode <strong>{data.kode}</strong> telah diterima.
                                                    E-tiket Anda sudah terbit dan siap ditunjukkan saat kedatangan.
                                                </>
                                            ) : currentStatus === 'partially_refunded' ? (
                                                <>
                                                    Midtrans mencatat pengembalian dana parsial untuk <strong>{data.kode}</strong>
                                                    {pembayaranServer?.refund_amount != null ? ` sebesar ${formatTotal(pembayaranServer.refund_amount)}` : ''}.
                                                    Pemesanan dan e-tiket Anda tetap aktif. Hubungi pengelola bila memerlukan bantuan lebih lanjut.
                                                </>
                                            ) : currentStatus === 'refund_processing' ? (
                                                <>
                                                    Proses pengembalian dana untuk <strong>{data.kode}</strong> sedang berlangsung ke Midtrans.
                                                    Kode QR e-tiket disembunyikan sementara hingga proses refund selesai dikonfirmasi.
                                                </>
                                            ) : currentStatus === 'refund_requested' ? (
                                                <>
                                                    Pengajuan refund untuk <strong>{data.kode}</strong> sedang ditinjau oleh admin
                                                    {pembayaranServer?.refund_reason ? ` (${pembayaranServer.refund_reason})` : ''}.
                                                    Kode QR e-tiket disembunyikan sementara selama menunggu keputusan.
                                                </>
                                            ) : currentStatus === 'refunded' ? (
                                                <>
                                                    Dana untuk pesanan <strong>{data.kode}</strong> telah diproses refund oleh admin
                                                    {pembayaranServer?.refund_reason ? ` (${pembayaranServer.refund_reason})` : ''}.
                                                </>
                                            ) : (
                                                <>
                                                    Pemesanan <strong>{data.kode}</strong> tidak aktif dan kuota sesi telah
                                                    dikembalikan. Silakan buat reservasi baru apabila ingin menjadwalkan ulang kunjungan.
                                                </>
                                            )}
                                        </p>

                                        <dl className="pby2__dl">
                                            <div className="pby2__dl-row">
                                                <dt>Metode pembayaran</dt>
                                                <dd>
                                                    {pembayaranServer?.payment_type
                                                        ? `Midtrans (${formatPaymentType(pembayaranServer.payment_type)})`
                                                        : 'Pembayaran Online Midtrans'}
                                                </dd>
                                            </div>
                                            {pembayaranServer?.midtrans_order_id ? (
                                                <div className="pby2__dl-row">
                                                    <dt>Nomor transaksi</dt>
                                                    <dd>{pembayaranServer.midtrans_order_id}</dd>
                                                </div>
                                            ) : null}
                                            {pembayaranServer?.midtrans_transaction_id ? (
                                                <div className="pby2__dl-row">
                                                    <dt>Kode referensi pembayaran</dt>
                                                    <dd>{pembayaranServer.midtrans_transaction_id}</dd>
                                                </div>
                                            ) : null}
                                            <div className="pby2__dl-row">
                                                <dt>Status pembayaran</dt>
                                                <dd>{badge.label}</dd>
                                            </div>
                                            {pembayaranServer?.refund_amount != null ? (
                                                <div className="pby2__dl-row">
                                                    <dt>Nominal refund tercatat</dt>
                                                    <dd>{formatTotal(pembayaranServer.refund_amount)}</dd>
                                                </div>
                                            ) : null}
                                        </dl>

                                        <div className="pby2__aksi">
                                            {isFinalPaid ? (
                                                <>
                                                    <Button variant="primary" href={`/tiket/${encodeURIComponent(data.kode)}`}>
                                                        Lihat E-Tiket
                                                    </Button>
                                                    <Button variant="secondary" href={`/cek?kode=${encodeURIComponent(data.kode)}`}>
                                                        Cek Status Reservasi
                                                    </Button>
                                                </>
                                            ) : (
                                                <Button variant="primary" href="/reservasi">
                                                    Buat reservasi baru
                                                </Button>
                                            )}
                                        </div>
                                    </section>
                                ) : (
                                    <section className="pby2__card" aria-labelledby="pby2-snap-judul">
                                        <span className={`pby2__badge pby2__badge--${badge.cls}`}>
                                            <Icon name={badge.icon} size={14} />
                                            {badge.label}
                                        </span>

                                        <h2 id="pby2-snap-judul" className="pby2__status-judul">
                                            {hasActiveSnapOrder
                                                ? 'Selesaikan pembayaran Anda'
                                                : 'Bayar instan via Midtrans Snap'}
                                        </h2>

                                        <p className="pby2__status-teks">
                                            Pilih metode pembayaran langsung di jendela aman Midtrans. Begitu transaksi
                                            berhasil, status reservasi <strong>{data.kode}</strong> terverifikasi otomatis dan
                                            e-tiket langsung terbit tanpa perlu unggah bukti transfer.
                                        </p>

                                        <p className="pby2__deadline">
                                            <Icon name="clock" size={15} />
                                            <span>
                                                {(pembayaranServer?.expired_at_label || data?.expired_at_label)
                                                    ? `Selesaikan pembayaran sebelum ${pembayaranServer?.expired_at_label || data?.expired_at_label} WITA agar kuota sesi tetap terjaga.`
                                                    : 'Selesaikan pembayaran mengikuti batas waktu di jendela Midtrans agar kuota sesi tetap terjaga.'}
                                            </span>
                                        </p>

                                        <div className="pby2__snap-methods" aria-label="Metode pembayaran yang didukung">
                                            {METODE_MIDTRANS_BADGES.map((label) => (
                                                <span key={label} className="pby2__snap-chip">{label}</span>
                                            ))}
                                        </div>

                                        {hasActiveSnapOrder ? (
                                            <dl className="pby2__dl">
                                                <div className="pby2__dl-row">
                                                    <dt>Nomor transaksi</dt>
                                                    <dd>{pembayaranServer.midtrans_order_id}</dd>
                                                </div>
                                                {pembayaranServer.payment_type ? (
                                                    <div className="pby2__dl-row">
                                                        <dt>Metode dipilih</dt>
                                                        <dd>{formatPaymentType(pembayaranServer.payment_type)}</dd>
                                                    </div>
                                                ) : null}
                                            </dl>
                                        ) : null}

                                        {isLive && !midtransReady ? (
                                            <p className="ui-field__error" role="alert">
                                                <Icon name="alert" size={16} />
                                                Konfigurasi pembayaran online belum aktif saat ini. Hubungi pengelola.
                                            </p>
                                        ) : null}

                                        {galatGabung ? (
                                            <p className="ui-field__error" role="alert">
                                                <Icon name="alert" size={16} />
                                                {galatGabung}
                                            </p>
                                        ) : null}

                                        <div className="pby2__aksi pby2__aksi--checkout">
                                            <Button
                                                type="button"
                                                variant="primary"
                                                className="pby2__cta-main"
                                                disabled={!isLive || !midtransReady || mengirim || syncing}
                                                onClick={bayarDenganMidtrans}
                                            >
                                                {syncing
                                                    ? 'Memverifikasi pembayaran...'
                                                    : mengirim
                                                        ? 'Membuka Midtrans...'
                                                        : hasActiveSnapOrder
                                                            ? 'Lanjutkan Pembayaran'
                                                            : 'Bayar Sekarang'}
                                            </Button>

                                            {hasActiveSnapOrder || isPendingOrder ? (
                                                <div className="pby2__aksi-sub">
                                                    {hasActiveSnapOrder ? (
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            size="sm"
                                                            disabled={syncing}
                                                            onClick={() => syncPaymentStatus({ force: true })}
                                                        >
                                                            {syncing ? 'Memverifikasi...' : 'Periksa Status'}
                                                        </Button>
                                                    ) : null}

                                                    {isPendingOrder ? (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            className="pby2__cancel-btn"
                                                            disabled={cancelling}
                                                            onClick={() => setCancelModalOpen(true)}
                                                        >
                                                            {cancelling ? 'Membatalkan...' : 'Batalkan Pesanan'}
                                                        </Button>
                                                    ) : null}
                                                </div>
                                            ) : null}
                                        </div>
                                    </section>
                                )}
                            </div>

                            <aside className="pby2__ringkas" aria-labelledby="pby2-ringkas-judul">
                                <div className="pby2__total-hero">
                                    <h2 id="pby2-ringkas-judul" className="pby2__label">
                                        Total pembayaran
                                    </h2>
                                    <p className="pby2__total-amount">
                                        {isLive ? formatTotal(data.total_biaya) : 'Harga menyusul'}
                                    </p>
                                    <span className={`pby2__badge pby2__badge--${badge.cls}`}>
                                        <Icon name={badge.icon} size={14} />
                                        {badge.label}
                                    </span>
                                </div>

                                <div className="pby2__ringkas-head">
                                    <span className="pby2__kode-label">Kode booking</span>
                                    <div className="pby2__kode-row">
                                        <p className="pby2__kode">{data.kode}</p>
                                        <CopyCodeButton
                                            value={data.kode}
                                            ariaLabel={`Salin kode booking ${data.kode}`}
                                        />
                                    </div>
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
                                </dl>

                                <p className="pby2__ringkas-note">
                                    Pembayaran diproses aman oleh Midtrans dan diverifikasi otomatis. E-tiket langsung aktif
                                    setelah transaksi berhasil.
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

            {cancelModalOpen && data ? (
                <div
                    className="pby__modal-backdrop"
                    role="presentation"
                    onClick={() => !cancelling && setCancelModalOpen(false)}
                >
                    <div
                        className="pby__modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="pby2-cancel-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 id="pby2-cancel-title" className="pby__modal-title">
                            Batalkan pesanan {data.kode}?
                        </h2>
                        <p className="pby__modal-desc">
                            Kuota sesi akan dikembalikan dan transaksi Midtrans yang tertunda akan dibatalkan. Anda perlu membuat reservasi baru jika ingin menjadwalkan ulang.
                        </p>
                        <div className="pby__aksi">
                            <Button
                                type="button"
                                variant="danger"
                                disabled={cancelling}
                                onClick={batalkanPesanan}
                            >
                                {cancelling ? 'Membatalkan...' : 'Ya, Batalkan Pesanan'}
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={cancelling}
                                onClick={() => setCancelModalOpen(false)}
                            >
                                Kembali
                            </Button>
                        </div>
                    </div>
                </div>
            ) : null}

            <Footer />
        </>
    );
}
