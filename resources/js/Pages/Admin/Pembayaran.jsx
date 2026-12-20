import { useEffect, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import AdminPagination from '../../Components/AdminPagination';
import Button from '../../Components/Button';
import CopyCodeButton from '../../Components/CopyCodeButton';
import FormField from '../../Components/FormField';
import Icon from '../../Components/Icon';
import useAdminShortcuts from '../../hooks/useAdminShortcuts';
import { apiPostJson } from '../../utils/midtransSnap';
import PEMBAYARAN from '../../mock/pembayaran';
import { PEMESANAN, PENGUNJUNG } from '../../mock/pemesanan';

/*
 * H08 + B05 + Midtrans Admin — Manajemen & Verifikasi Pembayaran.
 * - Transaksi Midtrans: status read-only (otomatis dari Midtrans), tampilkan payment_type &
 *   midtrans_transaction_id, tanpa tombol verifikasi manual, dan tombol Refund (khusus status paid).
 * - Transaksi manual (transfer/qris/lokasi): tetap mendukung verifikasi & tolak manual.
 */
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const TABS = [
    { key: 'menunggu', id: 'pby-tab-menunggu', label: 'Menunggu' },
    { key: 'refund_requested', id: 'pby-tab-refund-req', label: 'Pengajuan Refund' },
    { key: 'verified', id: 'pby-tab-terverifikasi', label: 'Lunas / Terverifikasi' },
    { key: 'ditolak', id: 'pby-tab-ditolak', label: 'Ditolak / Batal' },
    { key: 'refunded', id: 'pby-tab-refunded', label: 'Refund' },
];

const LABEL_STATUS = {
    menunggu: 'MENUNGGU',
    pending: 'MENUNGGU',
    verified: 'TERVERIFIKASI',
    paid: 'LUNAS',
    partially_refunded: 'REFUND PARSIAL',
    refund_requested: 'PENGAJUAN REFUND',
    refund_processing: 'PROSES REFUND',
    ditolak: 'DITOLAK',
    cancelled: 'DIBATALKAN',
    expired: 'KEDALUWARSA',
    refunded: 'DIKEMBALIKAN',
};

export function labelStatus(status) {
    return LABEL_STATUS[status] ?? '-';
}

function badgeClass(status) {
    if (status === 'paid' || status === 'verified') return 'verified';
    if (status === 'partially_refunded') return 'partial';
    if (status === 'refund_requested') return 'refund-req';
    if (status === 'refund_processing') return 'refund-proc';
    if (status === 'menunggu' || status === 'pending') return 'menunggu';
    if (status === 'refunded') return 'refunded';
    return 'ditolak';
}

function tabGroupForStatus(status) {
    if (status === 'menunggu' || status === 'pending') return 'menunggu';
    if (status === 'refund_requested' || status === 'refund_processing') return 'refund_requested';
    if (status === 'verified' || status === 'paid' || status === 'partially_refunded') return 'verified';
    if (status === 'refunded') return 'refunded';
    return 'ditolak';
}

function formatPaymentType(type) {
    if (!type) return '-';
    return String(type).replace(/_/g, ' ').toUpperCase();
}

export function rupiah(n) {
    if (n == null) return 'Harga menyusul';
    const num = Number(n);
    if (Number.isNaN(num)) return '-';
    const bulat = Math.round(num);
    const ribuan = String(Math.abs(bulat)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${bulat < 0 ? '-' : ''}Rp ${ribuan}`;
}

export function waktuID(iso) {
    if (!iso) return '-';
    const hari = Number(iso.slice(8, 10));
    const bulan = BULAN[Number(iso.slice(5, 7)) - 1];
    if (!bulan || Number.isNaN(hari)) return '-';
    const jam = `${iso.slice(11, 13)}.${iso.slice(14, 16)}`;
    return `${hari} ${bulan} · ${jam}`;
}

export function waktuLengkap(iso) {
    if (!iso) return '-';
    const tahun = iso.slice(0, 4);
    const hari = Number(iso.slice(8, 10));
    const bulan = BULAN[Number(iso.slice(5, 7)) - 1];
    if (!bulan || Number.isNaN(hari)) return '-';
    const jam = `${iso.slice(11, 13)}.${iso.slice(14, 16)}`;
    return `${hari} ${bulan} ${tahun}, ${jam}`;
}

export function saringStatus(daftar, tabKey) {
    return daftar.filter((b) => tabGroupForStatus(b.status) === tabKey);
}

export function hitungStatus(daftar) {
    const hasil = { menunggu: 0, refund_requested: 0, verified: 0, ditolak: 0, refunded: 0 };
    for (const b of daftar) {
        const group = tabGroupForStatus(b.status);
        if (group in hasil) hasil[group] += 1;
    }
    return hasil;
}

export function pemesanDari(idPemesanan) {
    const p = PEMESANAN.find((x) => x.id_pemesanan === idPemesanan);
    const u = p && PENGUNJUNG.find((x) => x.id_pengunjung === p.id_pengunjung);
    if (!p || !u) return '-';
    return { nama: u.nama, jumlah: p.jumlah_pengunjung };
}

const kodeBayarMock = (idPemesanan) => `PM-${String(idPemesanan).padStart(3, '0')}`;

export default function Pembayaran({ pembayaranList, tabCounts, filters, pagination }) {
    const page = usePage();
    const errors = page?.props?.errors || {};
    const flashSuccess = page?.props?.flash?.success;
    const flashError = page?.props?.flash?.error;
    const isSuperadmin = page?.props?.auth?.admin?.role === 'superadmin';
    const isLive = Array.isArray(pembayaranList);
    const sumber = isLive ? pembayaranList : PEMBAYARAN;

    const [tab, setTab] = useState(() => {
        if (isLive && filters?.tab && TABS.some((t) => t.key === filters.tab)) {
            return filters.tab;
        }
        if (typeof window === 'undefined') return 'menunggu';
        const qTab = new URLSearchParams(window.location.search).get('tab');
        return TABS.some((t) => t.key === qTab) ? qTab : 'menunggu';
    });
    const [kueri, setKueri] = useState(() => {
        if (isLive && typeof filters?.q === 'string') return filters.q;
        if (typeof window === 'undefined') return '';
        return new URLSearchParams(window.location.search).get('q') || '';
    });
    const rowKey = (b) => b.id_pemesanan ?? b.id_pembayaran;
    const [terpilihId, setTerpilihId] = useState(() => {
        const awal = saringStatus(sumber, 'menunggu');
        return awal.length ? rowKey(awal[0]) : null;
    });
    const [memproses, setMemproses] = useState(false);
    const [alasanTolak, setAlasanTolak] = useState('');
    const [gambarGagal, setGambarGagal] = useState(false);

    // Refund modal & notification state
    const [refundModalOpen, setRefundModalOpen] = useState(false);
    const [refundReason, setRefundReason] = useState('');
    const [refundSubmitting, setRefundSubmitting] = useState(false);
    const [refundNotice, setRefundNotice] = useState(null); // { type: 'success' | 'error', text: string }

    // Reject refund request modal state
    const [rejectRefundModalOpen, setRejectRefundModalOpen] = useState(false);
    const [rejectRefundReason, setRejectRefundReason] = useState('');
    const [rejectRefundSubmitting, setRejectRefundSubmitting] = useState(false);
    const [rejectManualModalOpen, setRejectManualModalOpen] = useState(false);
    const [trashModalOpen, setTrashModalOpen] = useState(false);
    const [trashing, setTrashing] = useState(false);
    const [reconcilingRefund, setReconcilingRefund] = useState(false);
    const [resendingEtiket, setResendingEtiket] = useState(false);
    const searchRef = useRef(null);

    useAdminShortcuts({ searchRef });

    // Close active modal via Escape when not submitting
    useEffect(() => {
        if (!refundModalOpen && !rejectRefundModalOpen && !rejectManualModalOpen && !trashModalOpen) return undefined;
        const onKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            if (trashModalOpen && !trashing) setTrashModalOpen(false);
            else if (rejectManualModalOpen && !memproses) setRejectManualModalOpen(false);
            else if (refundModalOpen && !refundSubmitting) setRefundModalOpen(false);
            else if (rejectRefundModalOpen && !rejectRefundSubmitting) setRejectRefundModalOpen(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [refundModalOpen, refundSubmitting, rejectRefundModalOpen, rejectRefundSubmitting, rejectManualModalOpen, memproses, trashModalOpen, trashing]);

    useEffect(() => {
        if (!isLive) return;
        if (filters?.tab && TABS.some((t) => t.key === filters.tab) && filters.tab !== tab) {
            setTab(filters.tab);
        }
    }, [isLive, filters?.tab]);

    useEffect(() => {
        if (!isLive) return undefined;
        const cleanQ = kueri.trim();
        const serverQ = String(filters?.q || '').trim();
        if (cleanQ === serverQ) return undefined;
        const timer = setTimeout(() => {
            router.get(
                '/admin/pembayaran',
                cleanQ ? { tab, q: cleanQ } : { tab },
                { preserveState: true, preserveScroll: true, replace: true }
            );
        }, 300);
        return () => clearTimeout(timer);
    }, [isLive, kueri, tab, filters?.q]);

    const kueriBersih = kueri.trim().toLowerCase();
    const sumberTersaring = isLive
        ? sumber
        : (kueriBersih
            ? sumber.filter((b) => [
                b.kode,
                b.pemesan,
                b.email,
                b.no_hp,
                b.instansi,
                b.paket,
                b.midtrans_order_id,
                b.midtrans_transaction_id,
                b.tiket_nomor,
            ].filter(Boolean).some((v) => String(v).toLowerCase().includes(kueriBersih)))
            : sumber);

    const hitungan = isLive && tabCounts ? tabCounts : hitungStatus(sumberTersaring);
    const daftar = isLive ? sumber : saringStatus(sumberTersaring, tab);
    const tabAktif = TABS.find((t) => t.key === tab) ?? TABS[0];
    const terpilih = daftar.find((b) => rowKey(b) === terpilihId) ?? daftar[0] ?? null;
    const infoTerpilih = terpilih
        ? (isLive
            ? { nama: terpilih.pemesan, jumlah: terpilih.jumlah_pengunjung }
            : pemesanDari(terpilih.id_pemesanan))
        : null;

    const isMidtransSelected = Boolean(isLive && terpilih?.is_midtrans);

    function pilihTab(key) {
        setTab(key);
        setGambarGagal(false);
        setAlasanTolak('');
        if (isLive) {
            const cleanQ = kueri.trim();
            router.get(
                '/admin/pembayaran',
                cleanQ ? { tab: key, q: cleanQ } : { tab: key },
                { preserveState: true, preserveScroll: true, replace: true }
            );
            return;
        }
        const baru = saringStatus(sumberTersaring, key);
        setTerpilihId(baru.length ? rowKey(baru[0]) : null);
    }

    function pilihItem(id) {
        setTerpilihId(id);
        setGambarGagal(false);
        setAlasanTolak('');
        setRefundNotice(null);
    }

    function jalankanAksi(aksi) {
        if (!isLive || !terpilih || !terpilih.id_pembayaran || memproses || isMidtransSelected) return;

        router.visit(`/admin/pembayaran/${terpilih.id_pembayaran}/${aksi}`, {
            method: 'post',
            data: aksi === 'reject'
                ? { alasan: alasanTolak.trim() || 'Bukti pembayaran ditolak admin.' }
                : {},
            preserveScroll: true,
            onStart: () => setMemproses(true),
            onSuccess: () => {
                setAlasanTolak('');
                setRejectManualModalOpen(false);
            },
            onFinish: () => setMemproses(false),
        });
    }

    function bukaModalRefund() {
        setRefundReason(terpilih?.status === 'refund_requested' ? (terpilih.refund_reason || '') : '');
        setRefundNotice(null);
        setRefundModalOpen(true);
    }

    function bukaModalTolakRefund() {
        setRejectRefundReason('');
        setRefundNotice(null);
        setRejectRefundModalOpen(true);
    }

    async function kirimRefund(e) {
        e.preventDefault();
        if (!terpilih || refundSubmitting) return;

        const cleanReason = refundReason.trim();
        const fallbackReason = (terpilih.refund_reason || '').trim();
        if (cleanReason === '' && fallbackReason === '') {
            setRefundNotice({ type: 'error', text: 'Alasan refund wajib diisi (minimal 3 karakter).' });
            return;
        }
        if (cleanReason !== '' && cleanReason.length < 3) {
            setRefundNotice({ type: 'error', text: 'Alasan refund minimal 3 karakter.' });
            return;
        }

        const payload = {};
        if (cleanReason !== '') {
            payload.reason = cleanReason;
        }

        setRefundSubmitting(true);
        setRefundNotice(null);

        try {
            const res = await apiPostJson(`/api/admin/reservations/${terpilih.id_pemesanan}/refund`, payload);
            setRefundModalOpen(false);
            setRefundReason('');
            setRefundNotice({
                type: 'success',
                text: res.message || `Refund untuk ${terpilih.kode} berhasil diproses.`,
            });
            router.reload({ only: ['pembayaranList'], preserveScroll: true });
        } catch (err) {
            setRefundNotice({
                type: 'error',
                text: err.message || 'Gagal memproses pengembalian dana melalui Midtrans.',
            });
        } finally {
            setRefundSubmitting(false);
        }
    }

    async function kirimTolakRefund(e) {
        e.preventDefault();
        if (!terpilih || rejectRefundSubmitting) return;

        const cleanReason = rejectRefundReason.trim();
        if (cleanReason.length < 3) {
            setRefundNotice({ type: 'error', text: 'Alasan penolakan refund wajib diisi (minimal 3 karakter).' });
            return;
        }

        setRejectRefundSubmitting(true);
        setRefundNotice(null);

        try {
            const res = await apiPostJson(`/api/admin/reservations/${terpilih.id_pemesanan}/reject-refund`, {
                rejection_reason: cleanReason,
            });
            setRejectRefundModalOpen(false);
            setRejectRefundReason('');
            setRefundNotice({
                type: 'success',
                text: res.message || `Pengajuan refund ${terpilih.kode} telah ditolak.`,
            });
            router.reload({ only: ['pembayaranList'], preserveScroll: true });
        } catch (err) {
            setRefundNotice({
                type: 'error',
                text: err.message || 'Gagal menolak pengajuan refund.',
            });
        } finally {
            setRejectRefundSubmitting(false);
        }
    }

    function hapusKeSampah() {
        if (!isLive || !isSuperadmin || !terpilih || trashing) return;

        router.visit(`/admin/pemesanan/${terpilih.id_pemesanan}`, {
            method: 'delete',
            preserveScroll: true,
            onStart: () => setTrashing(true),
            onSuccess: () => setTrashModalOpen(false),
            onFinish: () => setTrashing(false),
        });
    }

    async function cekStatusRefund() {
        if (!isLive || !isSuperadmin || !terpilih || reconcilingRefund) return;

        setReconcilingRefund(true);
        setRefundNotice(null);

        try {
            const res = await apiPostJson(`/api/admin/reservations/${terpilih.id_pemesanan}/reconcile-refund`, {});
            setRefundNotice({
                type: res.reconcile_outcome === 'unknown' ? 'error' : 'success',
                text: res.message || `Status refund ${terpilih.kode} selesai diperiksa.`,
            });
            router.reload({ only: ['pembayaranList'], preserveScroll: true });
        } catch (err) {
            setRefundNotice({
                type: 'error',
                text: err.message || 'Gagal mengecek status refund ke Midtrans.',
            });
        } finally {
            setReconcilingRefund(false);
        }
    }

    async function kirimUlangEtiket() {
        if (!isLive || !terpilih || resendingEtiket) return;

        setResendingEtiket(true);
        setRefundNotice(null);

        try {
            const res = await apiPostJson(`/api/admin/reservations/${terpilih.id_pemesanan}/resend-etiket`, {});
            setRefundNotice({
                type: 'success',
                text: res.message || `E-tiket ${terpilih.kode} dijadwalkan untuk dikirim ulang.`,
            });
        } catch (err) {
            setRefundNotice({
                type: 'error',
                text: err.message || 'Gagal mengirim ulang email e-tiket.',
            });
        } finally {
            setResendingEtiket(false);
        }
    }

    function resetFilters() {
        setKueri('');
        setTab('menunggu');
        setGambarGagal(false);
        setAlasanTolak('');
        if (isLive) {
            router.get('/admin/pembayaran', { tab: 'menunggu' }, { preserveState: true, preserveScroll: true, replace: true });
            return;
        }
        const baru = saringStatus(sumber, 'menunggu');
        setTerpilihId(baru.length ? rowKey(baru[0]) : null);
    }

    const hasActiveFilter = kueri.trim() !== '' || tab !== 'menunggu';

    return (
        <AdminLayout judul="Pembayaran">
            <div className="pby adm-page">
                <header className="adm-head">
                    <div className="adm-head__copy">
                        <h1 className="adm-head__title">Reservasi &amp; Pembayaran</h1>
                        <p className="adm-head__sub">
                            Pantau data pengunjung, status Midtrans otomatis, pengajuan refund, dan e-tiket dalam satu layar.
                        </p>
                    </div>
                </header>

                <section className="adm-metrics adm-metrics--4" aria-label="Ringkasan status pembayaran">
                    <article className="adm-metric">
                        <span className="adm-metric__label">Menunggu Bayar</span>
                        <p className="adm-metric__val">{hitungan.menunggu}</p>
                        <span className="adm-metric__sub">Belum diselesaikan</span>
                    </article>
                    <article className={`adm-metric${hitungan.refund_requested > 0 ? ' adm-metric--warn' : ''}`}>
                        <span className="adm-metric__label-row">
                            <span className="adm-metric__label">Pengajuan Refund</span>
                            {hitungan.refund_requested > 0 ? (
                                <span className="dsh-inline-badge">Perlu tindakan</span>
                            ) : null}
                        </span>
                        <p className={`adm-metric__val${hitungan.refund_requested > 0 ? ' adm-metric__val--warn' : ''}`}>
                            {hitungan.refund_requested}
                        </p>
                        <span className="adm-metric__sub">
                            {hitungan.refund_requested > 0 ? 'Menunggu tindak lanjut' : 'Tidak ada antrean'}
                        </span>
                    </article>
                    <article className="adm-metric">
                        <span className="adm-metric__label">Lunas / Terverifikasi</span>
                        <p className="adm-metric__val">{hitungan.verified}</p>
                        <span className="adm-metric__sub">E-tiket terbit</span>
                    </article>
                    <article className="adm-metric">
                        <span className="adm-metric__label">Di-refund</span>
                        <p className="adm-metric__val">{hitungan.refunded}</p>
                        <span className="adm-metric__sub">{hitungan.ditolak} batal / ditolak</span>
                    </article>
                </section>

                {!isLive ? (
                    <p className="pby__note">
                        [CONTOH] Bukti bayar dan status di bawah data dummy — belum terhubung ke basis data.
                    </p>
                ) : flashSuccess ? (
                    <p className="ui-flash" role="status">
                        <Icon name="check" size={16} />
                        {flashSuccess}
                    </p>
                ) : null}

                {refundNotice ? (
                    <p
                        className={`ui-flash${refundNotice.type === 'error' ? ' ui-flash--error' : ''}`}
                        role={refundNotice.type === 'error' ? 'alert' : 'status'}
                    >
                        <Icon name={refundNotice.type === 'error' ? 'alert' : 'check'} size={16} />
                        {refundNotice.text}
                    </p>
                ) : null}

                {isLive && (errors.pembayaran || flashError) ? (
                    <p className="ui-flash ui-flash--error" role="alert">
                        <Icon name="alert" size={16} />
                        {errors.pembayaran || flashError}
                    </p>
                ) : null}

                <div className="adm-toolbar">
                    <div className="adm-toolbar__tabs">
                        <div className="pby__tabs" role="tablist">
                            {TABS.map((t) => (
                                <button
                                    key={t.key}
                                    type="button"
                                    role="tab"
                                    id={t.id}
                                    className={`pby__tab${tab === t.key ? ' pby__tab--on' : ''}`}
                                    aria-selected={tab === t.key}
                                    aria-controls="pby-panel"
                                    onClick={() => pilihTab(t.key)}
                                >
                                    {t.label}
                                    <span className="pby__tab-n">{hitungan[t.key]}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="adm-toolbar__controls">
                        <div className="adm-toolbar__search">
                            <label htmlFor="pby-search" className="sr-only">
                                Cari reservasi atau pengunjung
                            </label>
                            <div className="adm-search-wrap">
                                <Icon name="search" size={15} className="adm-search-wrap__ico" />
                                <input
                                    ref={searchRef}
                                    id="pby-search"
                                    name="kueri"
                                    type="search"
                                    className="adm-search-wrap__input"
                                    placeholder="Cari kode booking, nama, email, HP, atau transaksi..."
                                    value={kueri}
                                    onChange={(e) => setKueri(e.target.value)}
                                    autoComplete="off"
                                />
                                <span className="adm-search-wrap__end">
                                    {kueri ? (
                                        <button
                                            type="button"
                                            className="adm-search-clear"
                                            aria-label="Hapus kata pencarian"
                                            onClick={() => {
                                                setKueri('');
                                                searchRef.current?.focus();
                                            }}
                                        >
                                            <Icon name="close" size={13} />
                                        </button>
                                    ) : (
                                        <kbd className="adm-kbd" aria-hidden="true">/</kbd>
                                    )}
                                </span>
                            </div>
                        </div>
                        <p className="adm-toolbar__count" aria-live="polite">
                            <span className="adm-mono">{daftar.length}</span> ditampilkan
                        </p>
                    </div>

                    {hasActiveFilter ? (
                        <div className="adm-filter-chips" aria-label="Filter aktif">
                            {tab !== 'menunggu' ? (
                                <span className="adm-chip">
                                    <span className="adm-chip__label">Status:</span>
                                    <span>{tabAktif.label}</span>
                                    <button
                                        type="button"
                                        className="adm-chip__x"
                                        aria-label="Kembali ke status Menunggu"
                                        onClick={() => pilihTab('menunggu')}
                                    >
                                        <Icon name="close" size={12} />
                                    </button>
                                </span>
                            ) : null}
                            {kueri.trim() ? (
                                <span className="adm-chip">
                                    <span className="adm-chip__label">Pencarian:</span>
                                    <span>{kueri.trim()}</span>
                                    <button
                                        type="button"
                                        className="adm-chip__x"
                                        aria-label="Hapus filter pencarian"
                                        onClick={() => setKueri('')}
                                    >
                                        <Icon name="close" size={12} />
                                    </button>
                                </span>
                            ) : null}
                            <button type="button" className="adm-chip-reset" onClick={resetFilters}>
                                Reset filter
                            </button>
                        </div>
                    ) : null}
                </div>

                <div className="pby__grid">
                    {daftar.length ? (
                        <div className="adm-card adm-card--flush">
                            <div className="pby__scroll" tabIndex={0} role="region" aria-label="Tabel pembayaran">
                            <table className="pby__table">
                                <caption className="sr-only">
                                    {isLive ? 'Daftar pembayaran Bali Mesari Farm' : 'Daftar bukti bayar [CONTOH]'}
                                </caption>
                                <colgroup>
                                    <col />
                                    <col />
                                    <col />
                                    <col />
                                    <col />
                                    <col />
                                </colgroup>
                                <thead>
                                    <tr>
                                        <th scope="col">KODE</th>
                                        <th scope="col">PEMESAN</th>
                                        <th scope="col" className="num">JUMLAH</th>
                                        <th scope="col">METODE</th>
                                        <th scope="col">WAKTU</th>
                                        <th scope="col">STATUS</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {daftar.map((b) => {
                                        const info = isLive
                                            ? { nama: b.pemesan, jumlah: b.jumlah_pengunjung }
                                            : pemesanDari(b.id_pemesanan);
                                        const nama = typeof info === 'object' ? info.nama : info;
                                        const kodeTampil = isLive ? b.kode : kodeBayarMock(b.id_pemesanan);
                                        const aktif = terpilih != null && rowKey(terpilih) === rowKey(b);
                                        const metodeLabel = b.is_midtrans
                                            ? (b.payment_type ? `Midtrans (${formatPaymentType(b.payment_type)})` : 'Midtrans')
                                            : b.metode;
                                        return (
                                            <tr
                                                key={rowKey(b)}
                                                className={`adm-row-click${aktif ? ' pby__row--on' : ''}`}
                                                onClick={() => pilihItem(rowKey(b))}
                                            >
                                                <td>
                                                    <button
                                                        type="button"
                                                        className="pby__kode"
                                                        aria-pressed={aktif}
                                                        onClick={() => pilihItem(rowKey(b))}
                                                    >
                                                        {kodeTampil}
                                                    </button>
                                                </td>
                                                <td>{nama}</td>
                                                <td className="num">{rupiah(b.jumlah_bayar)}</td>
                                                <td>{metodeLabel}</td>
                                                <td>{waktuID(b.waktu_bayar)}</td>
                                                <td>
                                                    <span className={`pby__badge pby__badge--${badgeClass(b.status)}`}>
                                                        {labelStatus(b.status)}
                                                    </span>
                                                    {b.has_refund_anomaly ? (
                                                        <>
                                                            {' '}
                                                            <span className="pby__badge pby__badge--anomaly">
                                                                Perlu Refund Manual
                                                            </span>
                                                        </>
                                                    ) : null}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                            </div>
                        </div>
                    ) : (
                        <div className="ui-empty" role="status">
                            <span className="ui-empty__icon" aria-hidden="true">
                                <Icon name="info" size={18} />
                            </span>
                            <p className="ui-empty__text">Tidak ada transaksi berstatus ini.</p>
                        </div>
                    )}

                    <section
                        className="pby__panel"
                        id="pby-panel"
                        role="tabpanel"
                        aria-labelledby={tabAktif.id}
                    >
                        <div
                            className="pby__detail-body"
                            key={terpilih ? `${tab}-${rowKey(terpilih)}` : `empty-${tab}`}
                        >
                            {terpilih ? (
                                <>
                                    <div className="pby__panel-head">
                                        <div>
                                            <p className="pby__label">Detail pembayaran</p>
                                            <div className="adm-kode-head">
                                                <p className="pby__kode-besar">
                                                    {isLive ? terpilih.kode : kodeBayarMock(terpilih.id_pemesanan)}
                                                </p>
                                                <CopyCodeButton
                                                    value={isLive ? terpilih.kode : kodeBayarMock(terpilih.id_pemesanan)}
                                                    ariaLabel={`Salin kode booking ${isLive ? terpilih.kode : kodeBayarMock(terpilih.id_pemesanan)}`}
                                                />
                                            </div>
                                        </div>
                                        <span className={`pby__badge pby__badge--${badgeClass(terpilih.status)}`}>
                                            {labelStatus(terpilih.status)}
                                        </span>
                                    </div>

                                    {isLive && isSuperadmin && terpilih.can_trash !== false ? (
                                        <div className="pby__quick-trash">
                                            <span>Belum lunas / uji coba</span>
                                            <Button
                                                variant="danger"
                                                size="sm"
                                                type="button"
                                                disabled={trashing}
                                                onClick={() => setTrashModalOpen(true)}
                                            >
                                                <Icon name="trash" size={14} />
                                                Pindahkan ke Tempat Sampah
                                            </Button>
                                        </div>
                                    ) : null}

                                    {isMidtransSelected ? (
                                        <div
                                            className={`pby__midtrans-box${
                                                terpilih.has_refund_anomaly
                                                    ? ' pby__midtrans-box--danger'
                                                    : ['refund_requested', 'refund_processing', 'partially_refunded'].includes(terpilih.status)
                                                        ? ' pby__midtrans-box--attn'
                                                        : ''
                                            }`}
                                        >
                                            <div className="pby__midtrans-head">
                                                <span className="pby__label">Status Midtrans (Otomatis)</span>
                                            </div>
                                            <p className="pby__aksi-note">
                                                Status transaksi diperbarui otomatis setelah pembayaran diterima.
                                                Verifikasi manual tidak diperlukan untuk transaksi ini.
                                            </p>
                                            {terpilih.has_refund_anomaly ? (
                                                <p className="ui-flash ui-flash--error" role="alert">
                                                    <Icon name="alert" size={16} />
                                                    Perlu Refund Manual — terdeteksi pembayaran lunas terlambat atau ganda.
                                                </p>
                                            ) : null}
                                            {terpilih.status === 'refund_processing' ? (
                                                <p className="pby__aksi-note">
                                                    <strong>Proses Refund terkunci:</strong> tunggu konfirmasi atau periksa ulang status pembayaran di Midtrans sebelum melakukan tindakan ulang agar tidak terjadi pengembalian dana ganda.
                                                </p>
                                            ) : null}
                                            {terpilih.status === 'partially_refunded' ? (
                                                <p className="pby__aksi-note">
                                                    <strong>Refund Parsial tercatat dari Midtrans:</strong> pemesanan dan e-tiket tidak dibatalkan otomatis. Periksa dashboard Midtrans bila memerlukan tindakan lanjutan.
                                                </p>
                                            ) : null}
                                        </div>
                                    ) : (
                                        <div className="pby__foto">
                                            {isLive ? (
                                                <>
                                                    <p className="pby__foto-jdl">Bukti pembayaran</p>
                                                    {terpilih.has_bukti && terpilih.bukti_url ? (
                                                        <>
                                                            {!gambarGagal ? (
                                                                <img
                                                                    src={terpilih.bukti_url}
                                                                    alt={`Bukti pembayaran ${terpilih.kode}`}
                                                                    className="pby__foto-img"
                                                                    onError={() => setGambarGagal(true)}
                                                                />
                                                            ) : null}
                                                            <a
                                                                href={terpilih.bukti_url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="pby__foto-ket"
                                                            >
                                                                Buka berkas bukti privat
                                                            </a>
                                                        </>
                                                    ) : (
                                                        <p className="pby__foto-ket">Metode bayar di lokasi (tanpa berkas bukti).</p>
                                                    )}
                                                </>
                                            ) : (
                                                <>
                                                    <p className="pby__foto-jdl">Bukti transfer [CONTOH]</p>
                                                    <p className="pby__foto-ket">Berkas gambar tidak disertakan pada prototipe.</p>
                                                </>
                                            )}
                                        </div>
                                    )}

                                    <dl className="pby__dl">
                                        <div className="pby__dl-row">
                                            <dt>Pengunjung</dt>
                                            <dd>
                                                {typeof infoTerpilih === 'object' && infoTerpilih
                                                    ? `${infoTerpilih.nama} · ${infoTerpilih.jumlah} orang`
                                                    : '-'}
                                            </dd>
                                        </div>
                                        {isLive && terpilih.email ? (
                                            <div className="pby__dl-row">
                                                <dt>Kontak pengunjung</dt>
                                                <dd>{terpilih.email}{terpilih.no_hp ? ` · ${terpilih.no_hp}` : ''}</dd>
                                            </div>
                                        ) : null}
                                        {isLive && terpilih.instansi ? (
                                            <div className="pby__dl-row">
                                                <dt>Instansi</dt>
                                                <dd>{terpilih.instansi}</dd>
                                            </div>
                                        ) : null}
                                        {isLive && terpilih.paket ? (
                                            <div className="pby__dl-row">
                                                <dt>Paket &amp; jadwal</dt>
                                                <dd>
                                                    {terpilih.paket}
                                                    {terpilih.tanggal_kunjungan ? ` · ${terpilih.tanggal_kunjungan}` : ''}
                                                    {terpilih.jam_mulai ? ` (${terpilih.jam_mulai}–${terpilih.jam_selesai})` : ''}
                                                </dd>
                                            </div>
                                        ) : null}
                                        {isLive ? (
                                            <div className="pby__dl-row">
                                                <dt>Status e-tiket</dt>
                                                <dd>
                                                    {terpilih.tiket_nomor
                                                        ? `${terpilih.tiket_nomor === terpilih.kode ? 'Terbit' : terpilih.tiket_nomor} · ${String(terpilih.tiket_status || 'aktif').toUpperCase()}`
                                                        : 'Belum terbit'}
                                                </dd>
                                            </div>
                                        ) : null}
                                        <div className="pby__dl-row">
                                            <dt>Nominal pembayaran</dt>
                                            <dd className="pby__dl-jml">
                                                <span>{rupiah(terpilih.jumlah_bayar)}</span>
                                                <span className="pby__dl-waktu">{waktuLengkap(terpilih.waktu_bayar)}</span>
                                            </dd>
                                        </div>

                                        {isMidtransSelected ? (
                                            <>
                                                <div className="pby__dl-row">
                                                    <dt>Cara bayar</dt>
                                                    <dd>{formatPaymentType(terpilih.payment_type)}</dd>
                                                </div>
                                                <div className="pby__dl-row">
                                                    <dt>Nomor transaksi</dt>
                                                    <dd className="pby__mono">{terpilih.midtrans_order_id || '-'}</dd>
                                                </div>
                                                <div className="pby__dl-row">
                                                    <dt>Kode referensi pembayaran</dt>
                                                    <dd className="pby__mono">{terpilih.midtrans_transaction_id || '-'}</dd>
                                                </div>
                                                {terpilih.refund_amount != null ? (
                                                    <div className="pby__dl-row">
                                                        <dt>Nominal refund tercatat</dt>
                                                        <dd>{rupiah(terpilih.refund_amount)}</dd>
                                                    </div>
                                                ) : null}
                                                {terpilih.refund_requested_at ? (
                                                    <div className="pby__dl-row">
                                                        <dt>Waktu pengajuan refund</dt>
                                                        <dd>{waktuLengkap(terpilih.refund_requested_at)}</dd>
                                                    </div>
                                                ) : null}
                                                {terpilih.refunded_at ? (
                                                    <div className="pby__dl-row">
                                                        <dt>Waktu refund selesai</dt>
                                                        <dd>{waktuLengkap(terpilih.refunded_at)}</dd>
                                                    </div>
                                                ) : null}
                                                {terpilih.refund_reason ? (
                                                    <div className="pby__dl-row">
                                                        <dt>
                                                            {terpilih.status === 'refund_requested'
                                                                ? 'Alasan pengajuan refund (pengunjung)'
                                                                : 'Alasan refund'}
                                                        </dt>
                                                        <dd>{terpilih.refund_reason}</dd>
                                                    </div>
                                                ) : null}
                                                {terpilih.refund_rejected_reason ? (
                                                    <div className="pby__dl-row">
                                                        <dt>Alasan penolakan refund terakhir</dt>
                                                        <dd>{terpilih.refund_rejected_reason}</dd>
                                                    </div>
                                                ) : null}
                                            </>
                                        ) : null}

                                        {isLive && terpilih.catatan ? (
                                            <div className="pby__dl-row">
                                                <dt>Catatan pengunjung</dt>
                                                <dd>{terpilih.catatan}</dd>
                                            </div>
                                        ) : null}
                                    </dl>

                                    {isMidtransSelected ? (
                                        isSuperadmin ? (
                                            terpilih.status === 'refund_requested' ? (
                                                <div className="pby__aksi">
                                                    <Button
                                                        variant="danger"
                                                        type="button"
                                                        onClick={bukaModalRefund}
                                                    >
                                                        Setujui Refund
                                                    </Button>
                                                    <Button
                                                        variant="secondary"
                                                        type="button"
                                                        onClick={bukaModalTolakRefund}
                                                    >
                                                        Tolak Refund
                                                    </Button>
                                                </div>
                                            ) : terpilih.status === 'paid' ? (
                                                <div className="pby__aksi">
                                                    <Button
                                                        variant="danger"
                                                        type="button"
                                                        onClick={bukaModalRefund}
                                                    >
                                                        Refund
                                                    </Button>
                                                </div>
                                            ) : terpilih.status === 'refund_processing' ? (
                                                <div className="pby__aksi">
                                                    <Button
                                                        variant="secondary"
                                                        type="button"
                                                        disabled={reconcilingRefund}
                                                        onClick={cekStatusRefund}
                                                    >
                                                        {reconcilingRefund ? 'Mengecek status...' : 'Cek Status Refund'}
                                                    </Button>
                                                </div>
                                            ) : null
                                        ) : (
                                            (terpilih.status === 'refund_requested' || terpilih.status === 'paid' || terpilih.status === 'refund_processing') ? (
                                                <p className="adm-readonly-note">
                                                    <Icon name="info" size={14} />
                                                    Tindakan &amp; pengecekan refund khusus Superadmin.
                                                </p>
                                            ) : null
                                        )
                                    ) : (
                                        <>
                                            {isLive && terpilih.status === 'menunggu' ? (
                                                <div className="pby__alasan">
                                                    <FormField
                                                        id="pby-alasan"
                                                        name="alasan"
                                                        label="Alasan penolakan (opsional)"
                                                        placeholder="Contoh: nominal transfer belum sesuai."
                                                        value={alasanTolak}
                                                        onChange={(e) => setAlasanTolak(e.target.value)}
                                                    />
                                                </div>
                                            ) : null}

                                            <div className="pby__aksi">
                                                {isLive ? (
                                                    <>
                                                        <Button
                                                            variant="primary"
                                                            disabled={terpilih.status !== 'menunggu' || memproses}
                                                            onClick={() => jalankanAksi('verify')}
                                                        >
                                                            {memproses ? 'Memproses...' : 'Verifikasi'}
                                                        </Button>
                                                        <Button
                                                            variant="danger"
                                                            className="adm-aksi-danger"
                                                            disabled={terpilih.status !== 'menunggu' || memproses}
                                                            onClick={() => setRejectManualModalOpen(true)}
                                                        >
                                                            Tolak
                                                        </Button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Button variant="primary" disabled aria-disabled="true">
                                                            Verifikasi
                                                        </Button>
                                                        <Button variant="danger" disabled aria-disabled="true">
                                                            Tolak
                                                        </Button>
                                                    </>
                                                )}
                                            </div>

                                            <p className="pby__aksi-note">
                                                Verifikasi manual hanya berlaku untuk pembayaran non-Midtrans.
                                            </p>
                                        </>
                                    )}

                                    {isLive
                                        && terpilih.reservation_status === 'lunas'
                                        && terpilih.tiket_nomor
                                        && terpilih.tiket_status !== 'batal'
                                        && ['paid', 'verified', 'partially_refunded'].includes(terpilih.status) ? (
                                        <div className="pby__aksi">
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                type="button"
                                                disabled={resendingEtiket}
                                                onClick={kirimUlangEtiket}
                                            >
                                                {resendingEtiket ? 'Mengirim ulang...' : 'Kirim Ulang E-Tiket'}
                                            </Button>
                                        </div>
                                    ) : null}
                                </>
                            ) : (
                                <div className="ui-empty">
                                    <span className="ui-empty__icon" aria-hidden="true">
                                        <Icon name="info" size={18} />
                                    </span>
                                    <p className="ui-empty__text">Tidak ada transaksi berstatus ini.</p>
                                </div>
                            )}
                        </div>
                    </section>
                </div>

                {refundModalOpen && terpilih ? (
                    <div className="pby__modal-backdrop" role="presentation" onClick={() => !refundSubmitting && setRefundModalOpen(false)}>
                        <div
                            className="pby__modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="pby-refund-title"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h2 id="pby-refund-title" className="pby__modal-title">
                                Konfirmasi Full Refund {terpilih.kode}
                            </h2>
                            <p className="pby__modal-desc">
                                Pengembalian dana penuh (<strong>Full Refund</strong>) akan dikirim ke Midtrans untuk pemesanan atas nama{' '}
                                <strong>{terpilih.pemesan}</strong> sebesar <strong>{rupiah(terpilih.jumlah_bayar)}</strong>.
                                E-tiket aktif akan dibatalkan dan kuota sesi dikembalikan.
                            </p>

                            {refundNotice?.type === 'error' ? (
                                <p className="ui-flash ui-flash--error" role="alert">
                                    <Icon name="alert" size={16} />
                                    {refundNotice.text}
                                </p>
                            ) : null}

                            <form onSubmit={kirimRefund} className="pby__modal-form">
                                <FormField
                                    id="pby-refund-reason"
                                    name="reason"
                                    label={
                                        terpilih.status === 'refund_requested'
                                            ? 'Alasan refund (opsional — default memakai alasan user)'
                                            : 'Alasan refund (wajib)'
                                    }
                                    placeholder={
                                        terpilih.refund_reason
                                        || 'Contoh: Permintaan pembatalan oleh pengunjung / cuaca ekstrem'
                                    }
                                    required={terpilih.status !== 'refund_requested'}
                                    value={refundReason}
                                    onChange={(e) => setRefundReason(e.target.value)}
                                />
                                <p className="pby__aksi-note">
                                    Panel admin MVP hanya mendukung Full Refund sebesar total pembayaran ({rupiah(terpilih.jumlah_bayar)}).
                                </p>
                                <div className="pby__aksi">
                                    <Button type="submit" variant="danger" disabled={refundSubmitting}>
                                        {refundSubmitting ? 'Memproses Refund...' : 'Proses Full Refund'}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        disabled={refundSubmitting}
                                        onClick={() => setRefundModalOpen(false)}
                                    >
                                        Batal
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                ) : null}

                {rejectRefundModalOpen && terpilih ? (
                    <div
                        className="pby__modal-backdrop"
                        role="presentation"
                        onClick={() => !rejectRefundSubmitting && setRejectRefundModalOpen(false)}
                    >
                        <div
                            className="pby__modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="pby-reject-refund-title"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h2 id="pby-reject-refund-title" className="pby__modal-title">
                                Tolak Pengajuan Refund {terpilih.kode}
                            </h2>
                            <p className="pby__modal-desc">
                                Status pembayaran akan dikembalikan menjadi <strong>Lunas</strong> dan e-tiket pengunjung tetap aktif.
                                Alasan penolakan akan ditampilkan ke pengunjung di halaman Cek Status.
                            </p>

                            {refundNotice?.type === 'error' ? (
                                <p className="ui-flash ui-flash--error" role="alert">
                                    <Icon name="alert" size={16} />
                                    {refundNotice.text}
                                </p>
                            ) : null}

                            <form onSubmit={kirimTolakRefund} className="pby__modal-form">
                                <FormField
                                    id="pby-reject-refund-reason"
                                    name="rejection_reason"
                                    label="Alasan penolakan refund (wajib)"
                                    placeholder="Contoh: Pengajuan melewati batas waktu H-1 kunjungan."
                                    required
                                    value={rejectRefundReason}
                                    onChange={(e) => setRejectRefundReason(e.target.value)}
                                />
                                <div className="pby__aksi">
                                    <Button type="submit" variant="danger" disabled={rejectRefundSubmitting}>
                                        {rejectRefundSubmitting ? 'Menolak Pengajuan...' : 'Tolak Pengajuan Refund'}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        disabled={rejectRefundSubmitting}
                                        onClick={() => setRejectRefundModalOpen(false)}
                                    >
                                        Batal
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                ) : null}

                {rejectManualModalOpen && terpilih ? (
                    <div
                        className="pby__modal-backdrop"
                        role="presentation"
                        onClick={() => !memproses && setRejectManualModalOpen(false)}
                    >
                        <div
                            className="pby__modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="pby-reject-manual-title"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h2 id="pby-reject-manual-title" className="pby__modal-title">
                                Tolak pembayaran {terpilih.kode}?
                            </h2>
                            <p className="pby__modal-desc">
                                Bukti transfer atas nama <strong>{infoTerpilih?.nama}</strong> akan ditolak dan kuota sesi dikembalikan.
                                {alasanTolak.trim()
                                    ? ` Alasan: "${alasanTolak.trim()}".`
                                    : ' Alasan default: "Bukti pembayaran ditolak admin."'}
                            </p>
                            <div className="pby__aksi">
                                <Button
                                    type="button"
                                    variant="danger"
                                    disabled={memproses}
                                    onClick={() => jalankanAksi('reject')}
                                >
                                    {memproses ? 'Memproses...' : 'Ya, Tolak Pembayaran'}
                                </Button>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={memproses}
                                    onClick={() => setRejectManualModalOpen(false)}
                                >
                                    Batal
                                </Button>
                            </div>
                        </div>
                    </div>
                ) : null}

                {trashModalOpen && terpilih ? (
                    <div
                        className="pby__modal-backdrop"
                        role="presentation"
                        onClick={() => !trashing && setTrashModalOpen(false)}
                    >
                        <div
                            className="pby__modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="pby-trash-title"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h2 id="pby-trash-title" className="pby__modal-title">
                                Pindahkan {terpilih.kode} ke Tempat Sampah?
                            </h2>
                            <p className="pby__modal-desc">
                                Reservasi atas nama <strong>{infoTerpilih?.nama}</strong> beserta data pembayaran dan e-tiketnya akan disembunyikan dari daftar aktif dan disimpan aman di Tempat Sampah. Anda bisa memulihkannya kapan saja.
                            </p>
                            <div className="pby__aksi">
                                <Button
                                    type="button"
                                    variant="danger"
                                    disabled={trashing}
                                    onClick={hapusKeSampah}
                                >
                                    {trashing ? 'Memindahkan...' : 'Ya, Pindahkan'}
                                </Button>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={trashing}
                                    onClick={() => setTrashModalOpen(false)}
                                >
                                    Batal
                                </Button>
                            </div>
                        </div>
                    </div>
                ) : null}

                <AdminPagination pagination={pagination} />

                <footer className="pby__foot">
                    <span>Bali Mesari Farm · Panel Pengelola v1.0</span>
                    <span>{isLive ? 'Sistem siap digunakan' : 'Data diperbarui [CONTOH] 12.40 WITA'}</span>
                </footer>
            </div>
        </AdminLayout>
    );
}
