import { useCallback, useEffect, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import SeoHead from '../Components/SeoHead';
import Navigation from '../Components/Navigation';
import Footer from '../Components/Footer';
import FormField from '../Components/FormField';
import Button from '../Components/Button';
import Icon from '../Components/Icon';
import CopyCodeButton from '../Components/CopyCodeButton';
import Logo from '../Components/Logo';
import QrCode from '../Components/QrCode';
import useWalletTilt from '../hooks/useWalletTilt';
import { apiPostJson } from '../utils/midtransSnap';
import { PEMESANAN, PENGUNJUNG } from '../mock/pemesanan';
import PAKET from '../mock/paket';
import JADWAL from '../mock/jadwal';
import PEMBAYARAN from '../mock/pembayaran';
import TIKET from '../mock/tiket';

/*
 * H11 + B06 — Halaman publik Status & e-tiket (/cek).
 * Saat menerima props isLive dari Laravel/Inertia, mencari status booking & e-tiket
 * via POST /cek dengan verifikasi email pemilik booking.
 * Tanpa props server (uji SSR), fallback aman ke resources/js/mock/.
 */

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const BULAN_PENDEK = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export const POLA_KODE = /^(BMF\d{8,9}|BMF-\d+|TKT-\d+)$/i;

export function kodeBooking(id) {
    return 'BMF-' + String(id).padStart(3, '0');
}

export function normalKode(nilai) {
    return String(nilai || '').trim().toUpperCase();
}

export function labelStatus(status) {
    if (status === 'menunggu') return 'Menunggu';
    if (status === 'lunas') return 'Lunas';
    if (status === 'batal') return 'Batal';
    return '[ISI]';
}

function parseTanggal(tgl) {
    if (!tgl) return null;
    const bagian = String(tgl).slice(0, 10);
    const d = new Date(bagian + 'T00:00:00');
    return Number.isNaN(d.getTime()) ? null : d;
}

export function tanggalPanjang(tgl) {
    const d = parseTanggal(tgl);
    if (!d) return '[ISI]';
    return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

export function tanggalPendek(tgl) {
    const d = parseTanggal(tgl);
    if (!d) return '[ISI]';
    return `${d.getDate()} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}`;
}

function tanggalSingkatHari(tgl) {
    const d = parseTanggal(tgl);
    if (!d) return '[ISI]';
    return `${HARI_PENDEK[d.getDay()]}, ${d.getDate()} ${BULAN_PENDEK[d.getMonth()]}`;
}

function formatJam(jam) {
    if (!jam) return '[ISI]';
    return String(jam).slice(0, 5).replace(':', '.');
}

export function tanggalJam(iso) {
    if (!iso) return '[ISI]';
    const teks = String(iso);
    const d = parseTanggal(teks);
    if (!d) return '[ISI]';
    const waktu = teks.includes('T') ? teks.split('T')[1].slice(0, 5).replace(':', '.') : '';
    const tgl = `${d.getDate()} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}`;
    return waktu ? `${tgl}, ${waktu}` : tgl;
}

export function labelSesi(jam) {
    if (!jam) return '[ISI]';
    const h = Number(String(jam).split(':')[0]);
    if (Number.isNaN(h)) return '[ISI]';
    if (h < 12) return 'Pagi';
    if (h <= 16) return 'Siang';
    return 'Sore';
}

export function nomorTiket(kode) {
    const k = normalKode(kode);
    const t = TIKET.find((item) => kodeBooking(item.id_pemesanan) === k);
    return t ? t.nomor_tiket : '[ISI]';
}

export function riwayatPemesan(idPengunjung, idKecuali) {
    return PEMESANAN
        .filter((p) => p.id_pengunjung === idPengunjung && p.id_pemesanan !== idKecuali)
        .sort((a, b) => String(b.tanggal_pemesanan).localeCompare(String(a.tanggal_pemesanan)));
}

export function cariPemesanan(kode, email) {
    const k = normalKode(kode);
    const e = String(email || '').trim();

    if (!k) {
        return { ok: false, pesan: 'Kode booking belum diisi.' };
    }
    if (!POLA_KODE.test(k)) {
        return { ok: false, pesan: 'Format kode: BMF diikuti angka tanpa strip, contoh BMF48291736.' };
    }
    if (!e) {
        return { ok: false, pesan: 'Email pemesan belum diisi.' };
    }
    if (!e.includes('@')) {
        return { ok: false, pesan: 'Format email belum benar.' };
    }

    const pemesanan = PEMESANAN.find((p) => kodeBooking(p.id_pemesanan) === k) || null;
    const pengunjung = pemesanan
        ? (PENGUNJUNG.find((u) => u.id_pengunjung === pemesanan.id_pengunjung) || null)
        : null;

    if (!pemesanan || !pengunjung || pengunjung.email.toLowerCase() !== e.toLowerCase()) {
        return {
            ok: false,
            tidakCocok: true,
            pesan: 'Kode booking dan email tidak cocok dengan data contoh. Periksa kembali keduanya.',
        };
    }

    const jadwal = JADWAL.find((j) => j.id_jadwal === pemesanan.id_jadwal) || null;
    const paket = jadwal ? (PAKET.find((pk) => pk.id_paket === jadwal.id_paket) || null) : null;
    const pembayaran = PEMBAYARAN.find((pb) => pb.id_pemesanan === pemesanan.id_pemesanan) || null;
    const tiket = TIKET.find((t) => t.id_pemesanan === pemesanan.id_pemesanan) || null;

    return { ok: true, pemesanan, pengunjung, paket, jadwal, pembayaran, tiket };
}

function formatTotalRp(nilai) {
    const angka = Number(nilai);
    if (!angka || Number.isNaN(angka) || angka <= 0) return 'Harga menyusul';
    return `Rp${angka.toLocaleString('id-ID')}`;
}

export function Hasil({ hasil, isLive = false, bmf = null, emailLookup = '', onRefundRequested = null }) {
    const [refundModalOpen, setRefundModalOpen] = useState(false);
    const [refundReason, setRefundReason] = useState('');
    const [refundLoading, setRefundLoading] = useState(false);
    const [refundError, setRefundError] = useState(null);
    const [refundSuccess, setRefundSuccess] = useState(null);
    const miniPassRef = useRef(null);
    useWalletTilt(miniPassRef, 3.2);

    if (!hasil) return null;

    if (!hasil.ok) {
        if (!hasil.tidakCocok) return null;
        return (
            <section className="cek2__hasil" aria-label="Hasil pencarian reservasi">
                <div className="cek2__kosong" role="alert">
                    <p className="cek2__galat">{hasil.pesan}</p>
                </div>
            </section>
        );
    }

    const { pemesanan, pengunjung, paket, jadwal, pembayaran, tiket } = hasil;
    const kode = pemesanan.kode || kodeBooking(pemesanan.id_pemesanan);
    const status = pemesanan.status;
    const statusTeks = labelStatus(status);
    const payStatus = pembayaran?.status || null;
    const isPaidMidtrans = isLive && payStatus === 'paid';
    const isRefundRequested = isLive && payStatus === 'refund_requested';
    const isRefundProcessing = isLive && payStatus === 'refund_processing';
    const isPartiallyRefunded = isLive && payStatus === 'partially_refunded';
    const isTicketUsed = tiket?.status === 'digunakan';
    const canRequestRefund = isPaidMidtrans && !isTicketUsed;
    const hasRejectedRefund = isPaidMidtrans && Boolean(pembayaran?.refund_rejected_reason);

    async function kirimPengajuanRefund(e) {
        e.preventDefault();
        if (refundLoading) return;

        const cleanReason = refundReason.trim();
        if (cleanReason.length < 5) {
            setRefundError('Alasan pengajuan refund minimal 5 karakter.');
            return;
        }

        setRefundLoading(true);
        setRefundError(null);

        try {
            const res = await apiPostJson(`/api/reservations/${encodeURIComponent(pemesanan.kode || pemesanan.id_pemesanan)}/request-refund`, {
                reason: cleanReason,
                email: emailLookup || undefined,
            });
            setRefundModalOpen(false);
            setRefundReason('');
            setRefundSuccess(res.message || 'Pengajuan refund berhasil dikirim dan sedang ditinjau admin.');
            if (typeof onRefundRequested === 'function') {
                onRefundRequested(res);
            }
        } catch (err) {
            setRefundError(err.message || 'Gagal mengajukan refund.');
        } finally {
            setRefundLoading(false);
        }
    }

    const riwayat = Array.isArray(hasil.riwayat)
        ? hasil.riwayat
        : riwayatPemesan(pemesanan.id_pengunjung, pemesanan.id_pemesanan);

    const teksPaket = `${paket ? paket.nama_paket : '[ISI]'} · ${pemesanan.jumlah_pengunjung} orang`;
    const teksTanggal = jadwal ? tanggalPanjang(jadwal.tanggal) : '[ISI]';
    const teksSesi = jadwal
        ? `${labelSesi(jadwal.jam_mulai)} · ${formatJam(jadwal.jam_mulai)}–${formatJam(jadwal.jam_selesai)}`
        : '-';
    const teksPembayaran = pembayaran
        ? `${pembayaran.metode} · ${tanggalJam(pembayaran.waktu_bayar)}`
        : 'Belum ada pembayaran';
    const teksSesiTiket = jadwal
        ? `${tanggalSingkatHari(jadwal.tanggal)} · ${formatJam(jadwal.jam_mulai)}`
        : '-';

    return (
        <section className="cek2__hasil" aria-label="Hasil pencarian reservasi">
            <div className="cek2__grid">
                <section className="cek2__panel" aria-labelledby="cek2-detail-judul">
                    <h2 id="cek2-detail-judul" className="cek2__label">Detail pemesanan</h2>
                    <div className="cek2__panel-head">
                        <div className="cek2__kode-row">
                            <p className="cek2__kode">{kode}</p>
                            <CopyCodeButton
                                value={kode}
                                ariaLabel={`Salin kode booking ${kode}`}
                            />
                        </div>
                        <div className="cek2__badges">
                            <span className={`cek2__badge cek2__badge--${status}`}>{statusTeks}</span>
                            {isRefundRequested ? (
                                <span className="cek2__badge cek2__badge--refund-req">
                                    Pengajuan Refund Diproses
                                </span>
                            ) : null}
                            {isRefundProcessing ? (
                                <span className="cek2__badge cek2__badge--refund-proc">
                                    Proses Refund
                                </span>
                            ) : null}
                            {isPartiallyRefunded ? (
                                <span className="cek2__badge cek2__badge--partial">
                                    Refund Parsial
                                </span>
                            ) : null}
                        </div>
                    </div>

                    {refundSuccess ? (
                        <p className="ui-flash" role="status">
                            <Icon name="check" size={16} />
                            {refundSuccess}
                        </p>
                    ) : null}

                    {isRefundRequested ? (
                        <div className="cek2__refund-info cek2__refund-info--pending" role="status">
                            <p className="cek2__refund-title">Pengajuan Refund Diproses</p>
                            <p className="cek2__refund-text">
                                Pengajuan refund Anda sedang ditinjau oleh admin. Kode QR e-tiket disembunyikan sementara selama menunggu keputusan.
                            </p>
                            {pembayaran?.refund_reason ? (
                                <p className="cek2__refund-reason">
                                    <strong>Alasan diajukan:</strong> {pembayaran.refund_reason}
                                </p>
                            ) : null}
                        </div>
                    ) : null}

                    {isRefundProcessing ? (
                        <div className="cek2__refund-info cek2__refund-info--pending" role="status">
                            <p className="cek2__refund-title">Proses Refund Sedang Berjalan</p>
                            <p className="cek2__refund-text">
                                Permintaan pengembalian dana sedang dikonfirmasi ke Midtrans. Kode QR e-tiket disembunyikan sementara hingga status final.
                            </p>
                        </div>
                    ) : null}

                    {isPartiallyRefunded ? (
                        <div className="cek2__refund-info cek2__refund-info--pending" role="status">
                            <p className="cek2__refund-title">Refund Parsial Tercatat</p>
                            <p className="cek2__refund-text">
                                Midtrans mencatat pengembalian dana parsial
                                {pembayaran?.refund_amount != null ? ` sebesar ${formatTotalRp(pembayaran.refund_amount)}` : ''}.
                                Pemesanan dan e-tiket Anda tetap aktif.
                            </p>
                        </div>
                    ) : null}

                    {hasRejectedRefund ? (
                        <div className="cek2__refund-info cek2__refund-info--rejected" role="status">
                            <p className="cek2__refund-title">Pengajuan Refund Sebelumnya Ditolak</p>
                            <p className="cek2__refund-text">
                                <strong>Alasan admin:</strong> {pembayaran.refund_rejected_reason}
                            </p>
                            <p className="cek2__refund-reason">
                                E-tiket Anda tetap aktif dan dapat digunakan untuk kunjungan sesuai jadwal.
                            </p>
                        </div>
                    ) : null}

                    <dl className="cek2__dl">
                        <div className="cek2__dl-item">
                            <dt>Nama pemesan</dt>
                            <dd>{pengunjung ? pengunjung.nama : '-'}</dd>
                        </div>
                        <div className="cek2__dl-item">
                            <dt>Paket</dt>
                            <dd>{teksPaket}</dd>
                        </div>
                        <div className="cek2__dl-item">
                            <dt>Tanggal kunjungan</dt>
                            <dd>{teksTanggal}</dd>
                        </div>
                        <div className="cek2__dl-item">
                            <dt>Sesi</dt>
                            <dd>{teksSesi}</dd>
                        </div>
                        <div className="cek2__dl-item">
                            <dt>Pembayaran</dt>
                            <dd>{teksPembayaran}</dd>
                        </div>
                        {isLive && status === 'menunggu' && (pembayaran?.expired_at_label || pemesanan?.expired_at_label) ? (
                            <div className="cek2__dl-item">
                                <dt>Batas bayar</dt>
                                <dd>{`${pembayaran?.expired_at_label || pemesanan?.expired_at_label} WITA`}</dd>
                            </div>
                        ) : null}
                        <div className="cek2__dl-item">
                            <dt>Total</dt>
                            <dd>{isLive ? formatTotalRp(pemesanan.total_biaya) : 'Harga menyusul'}</dd>
                        </div>
                    </dl>

                    <div className="cek2__aksi">
                        {isLive ? (
                            <>
                                {status === 'lunas' ? (
                                    <Button variant="primary" href={`/tiket/${encodeURIComponent(kode)}`}>
                                        Buka e-tiket
                                    </Button>
                                ) : status === 'menunggu' ? (
                                    <Button variant="primary" href={`/pembayaran/${encodeURIComponent(kode)}`}>
                                        Lanjutkan pembayaran
                                    </Button>
                                ) : null}
                                {canRequestRefund ? (
                                    <Button
                                        variant="danger"
                                        type="button"
                                        onClick={() => {
                                            setRefundReason('');
                                            setRefundError(null);
                                            setRefundModalOpen(true);
                                        }}
                                    >
                                        Ajukan Refund
                                    </Button>
                                ) : null}
                            </>
                        ) : (
                            <>
                                <Button variant="primary" disabled aria-describedby="cek2-aksi-hint">
                                    Unduh e-tiket
                                </Button>
                                <Button variant="secondary" disabled aria-describedby="cek2-aksi-hint">
                                    Jadwal ulang
                                </Button>
                                <span id="cek2-aksi-hint" className="sr-only">
                                    Mode prototipe — unduh dan ubah jadwal belum tersedia.
                                </span>
                            </>
                        )}
                    </div>

                    <p className="cek2__bantuan">
                        {isLive
                            ? (bmf?.whatsapp
                                ? `Butuh bantuan? WhatsApp pengelola ${bmf.whatsapp}.`
                                : 'Simpan kode booking dan e-tiket ini untuk ditunjukkan kepada petugas saat kedatangan.')
                            : 'Butuh bantuan? WhatsApp pengelola [ISI nomor].'}
                    </p>
                </section>

                {status === 'lunas' ? (
                    <section ref={miniPassRef} className="cek2__tiket" aria-labelledby="cek2-tiket-judul">
                        <div className="cek2__tiket-head">
                            <div className="cek2__tiket-brand">
                                <Logo src="/images/logo/bmf.png" height={32} />
                                <div>
                                    <h2 id="cek2-tiket-judul" className="cek2__tiket-merek">Bali Mesari Farm</h2>
                                    <p className="cek2__tiket-tagline">{paket ? paket.nama_paket : 'E-tiket kunjungan'}</p>
                                </div>
                            </div>
                            <span className={`tkt__badge tkt__badge--${tiket?.status || 'aktif'}`}>
                                {tiket?.status === 'digunakan' ? 'Digunakan' : tiket?.status === 'batal' ? 'Dibatalkan' : 'Aktif'}
                            </span>
                        </div>

                        <div className="cek2__tiket-isi">
                            {isLive && tiket?.kode_qr ? (
                                <div className="cek2__qr">
                                    <QrCode
                                        value={tiket.kode_qr}
                                        size={240}
                                        label={`Kode QR e-tiket ${tiket?.nomor_tiket || kode}`}
                                    />
                                </div>
                            ) : (
                                <div
                                    className="cek2__qr"
                                    role="img"
                                    aria-label={isLive ? 'Kode QR disembunyikan sementara' : 'Gambar QR tiket [CONTOH]'}
                                >
                                    <span className="cek2__qr-teks" aria-hidden="true">QR</span>
                                    <span className="cek2__qr-contoh" aria-hidden="true">
                                        {isLive ? 'DITAHAN' : '[CONTOH]'}
                                    </span>
                                </div>
                            )}

                            <dl className="cek2__tiket-dl">
                                <div>
                                    <dt>Kode</dt>
                                    <dd>{kode}</dd>
                                </div>
                                <div>
                                    <dt>Pengunjung</dt>
                                    <dd>{`${pemesanan.jumlah_pengunjung} org`}</dd>
                                </div>
                                <div>
                                    <dt>Sesi</dt>
                                    <dd>{teksSesiTiket}</dd>
                                </div>
                            </dl>
                        </div>

                        <p className="cek2__tiket-catatan">
                            {isLive && !tiket?.kode_qr
                                ? (isRefundRequested || isRefundProcessing
                                    ? 'Kode QR disembunyikan sementara selama proses refund berlangsung.'
                                    : 'Kode QR tidak tersedia karena status e-tiket atau pembayaran tidak aktif.')
                                : 'Tunjukkan kode QR ini kepada petugas di pintu masuk.'}
                        </p>
                    </section>
                ) : (
                    <section className="cek2__kosong" aria-labelledby="cek2-tiket-judul">
                        <h2 id="cek2-tiket-judul" className="cek2__label">E-tiket · Scan di pintu masuk</h2>
                        <p className="cek2__kosong-teks">
                            E-tiket terbit otomatis setelah pembayaran berhasil melalui Midtrans. Status pemesanan saat ini: {statusTeks}.
                        </p>
                    </section>
                )}
            </div>

            {!isLive || riwayat.length > 0 ? (
            <section className="cek2__riwayat" aria-labelledby="cek2-riwayat-judul">
                <p className="cek2__eyebrow">Riwayat reservasi</p>
                <h2 id="cek2-riwayat-judul" className="cek2__judul-kecil">Kunjungan sebelumnya</h2>

                <div className="cek2__scroll" tabIndex={0} role="region" aria-label="Riwayat reservasi">
                    <table className="cek2__table">
                        <caption className="sr-only">
                            {isLive ? 'Riwayat reservasi pemesan' : 'Riwayat reservasi pemesan [CONTOH]'}
                        </caption>
                        <colgroup>
                            <col />
                            <col />
                            <col />
                            <col />
                            <col />
                        </colgroup>
                        <thead>
                            <tr>
                                <th scope="col">KODE</th>
                                <th scope="col">TANGGAL</th>
                                <th scope="col">PAKET</th>
                                <th scope="col">PESERTA</th>
                                <th scope="col">STATUS</th>
                            </tr>
                        </thead>
                        <tbody>
                            {riwayat.length === 0 ? (
                                <tr>
                                    <td colSpan={5}>
                                        {isLive
                                            ? 'Belum ada kunjungan sebelumnya.'
                                            : 'Belum ada kunjungan sebelumnya pada data contoh.'}
                                    </td>
                                </tr>
                            ) : (
                                riwayat.map((r) => {
                                    const rJadwal = isLive ? null : (JADWAL.find((j) => j.id_jadwal === r.id_jadwal) || null);
                                    const rPaket = isLive
                                        ? null
                                        : (rJadwal ? (PAKET.find((pk) => pk.id_paket === rJadwal.id_paket) || null) : null);
                                    const tglTampil = isLive
                                        ? (r.tanggal ? tanggalPendek(r.tanggal) : '-')
                                        : (rJadwal ? tanggalPendek(rJadwal.tanggal) : '-');
                                    const paketTampil = isLive ? r.paket : (rPaket ? rPaket.nama_paket : '[ISI]');
                                    return (
                                        <tr key={r.id_pemesanan}>
                                            <td className="cek2__td-kode">{r.kode || kodeBooking(r.id_pemesanan)}</td>
                                            <td>{tglTampil}</td>
                                            <td>{paketTampil}</td>
                                            <td>{`${r.jumlah_pengunjung} orang`}</td>
                                            <td>
                                                <span className={`cek2__badge cek2__badge--${r.status}`}>
                                                    {labelStatus(r.status)}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
            ) : null}

            {refundModalOpen ? (
                <div
                    className="pby__modal-backdrop"
                    role="presentation"
                    onClick={() => !refundLoading && setRefundModalOpen(false)}
                >
                    <div
                        className="pby__modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="cek2-refund-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 id="cek2-refund-title" className="pby__modal-title">
                            Ajukan Refund · {kode}
                        </h2>
                        <p className="pby__modal-desc">
                            Tuliskan alasan pengajuan refund Anda. Admin akan meninjau permohonan ini terlebih dahulu sebelum dana dikembalikan melalui Midtrans.
                        </p>

                        {refundError ? (
                            <p className="ui-flash ui-flash--error" role="alert">
                                <Icon name="alert" size={16} />
                                {refundError}
                            </p>
                        ) : null}

                        <form onSubmit={kirimPengajuanRefund} className="pby__modal-form">
                            <FormField
                                id="cek2-refund-reason"
                                name="reason"
                                label="Alasan pengajuan refund (wajib, min. 5 karakter)"
                                placeholder="Contoh: Rencana kunjungan keluarga berubah karena jadwal mendadak."
                                required
                                value={refundReason}
                                onChange={(e) => setRefundReason(e.target.value)}
                            />
                            <div className="pby__aksi">
                                <Button type="submit" variant="danger" disabled={refundLoading}>
                                    {refundLoading ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan Refund'}
                                </Button>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={refundLoading}
                                    onClick={() => setRefundModalOpen(false)}
                                >
                                    Batal
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            ) : null}
        </section>
    );
}

export default function Cek({ isLive = false, initialKode = '', hasil: hasilServer = null }) {
    const page = usePage();
    const serverErrors = page?.props?.errors || {};
    const bmf = page?.props?.bmf || null;
    const demo = page?.props?.demo;

    const demoEmailByKode = (k) => {
        const up = normalKode(k);
        if (up === 'BMF-002') return demo?.bayarEmail || 'sari.demo@balimesarifarm.test';
        if (up === 'BMF-003') return demo?.ulasanEmail || 'putu.demo@balimesarifarm.test';
        return demo?.cekEmail || 'budi.demo@balimesarifarm.test';
    };

    const defaultKode = initialKode || (demo?.enabled ? (demo.cekKode || 'BMF-001') : '');
    const [kode, setKode] = useState(defaultKode);
    const [email, setEmail] = useState(demo?.enabled ? demoEmailByKode(defaultKode) : '');
    const [hasilLokal, setHasilLokal] = useState(null);
    const [hasilOverride, setHasilOverride] = useState(null);
    const [memuat, setMemuat] = useState(false);
    const [syncingStatus, setSyncingStatus] = useState(false);
    const syncingRef = useRef(false);
    const lastSyncAtRef = useRef(0);

    const hasilAktif = isLive ? (hasilOverride || hasilServer) : hasilLokal;

    const refreshPendingStatus = useCallback(async (force = false) => {
        if (!isLive || !hasilAktif?.ok) return;
        const p = hasilAktif.pemesanan;
        const pb = hasilAktif.pembayaran;
        const shouldSync = p?.status === 'menunggu' && Boolean(pb?.is_midtrans && pb?.midtrans_order_id);
        if (!shouldSync || syncingRef.current) return;

        const now = Date.now();
        if (!force && now - lastSyncAtRef.current < 1500) return;

        syncingRef.current = true;
        lastSyncAtRef.current = now;
        setSyncingStatus(true);
        try {
            const res = await apiPostJson(`/api/reservations/${encodeURIComponent(p.kode || p.id_pemesanan)}/sync-payment`, {
                email: email || undefined,
            });
            const paidOrClosed = Boolean(
                res.is_paid
                || res.reservation_status === 'lunas'
                || res.reservation_status === 'batal'
                || ['paid', 'expired', 'cancelled', 'refunded'].includes(res.status)
            );
            if (paidOrClosed && email.trim()) {
                router.visit('/cek', {
                    method: 'post',
                    data: { kode: p.kode || kode, email },
                    preserveScroll: true,
                    preserveState: true,
                });
            }
        } catch {
            // Abaikan error sinkronisasi senyap agar tampilan status tetap terbaca.
        } finally {
            syncingRef.current = false;
            setSyncingStatus(false);
        }
    }, [isLive, hasilAktif, email, kode]);

    useEffect(() => {
        if (!isLive || !hasilAktif?.ok) return undefined;
        const p = hasilAktif.pemesanan;
        const pb = hasilAktif.pembayaran;
        if (!(p?.status === 'menunggu' && pb?.is_midtrans && pb?.midtrans_order_id)) {
            return undefined;
        }

        refreshPendingStatus(true);

        const onReturn = () => {
            if (document.visibilityState === 'visible') {
                refreshPendingStatus(false);
            }
        };

        window.addEventListener('focus', onReturn);
        document.addEventListener('visibilitychange', onReturn);
        return () => {
            window.removeEventListener('focus', onReturn);
            document.removeEventListener('visibilitychange', onReturn);
        };
    }, [isLive, hasilAktif?.ok, hasilAktif?.pemesanan?.id_pemesanan, hasilAktif?.pemesanan?.status, hasilAktif?.pembayaran?.midtrans_order_id, refreshPendingStatus]);

    function kirim(e) {
        e.preventDefault();
        if (!isLive) {
            setHasilLokal(cariPemesanan(kode, email));
            return;
        }

        if (memuat) return;
        setHasilOverride(null);
        router.visit('/cek', {
            method: 'post',
            data: { kode, email },
            preserveScroll: true,
            preserveState: true,
            onStart: () => setMemuat(true),
            onFinish: () => setMemuat(false),
        });
    }

    function handleRefundRequested(res) {
        if (!hasilAktif?.ok) return;
        setHasilOverride({
            ...hasilAktif,
            pembayaran: {
                ...(hasilAktif.pembayaran || {}),
                status: res.status || 'refund_requested',
                refund_reason: res.refund_reason ?? hasilAktif.pembayaran?.refund_reason,
                refund_requested_at: res.refund_requested_at ?? null,
                refund_rejected_reason: null,
            },
        });
    }

    const galatForm = (hasilAktif && !hasilAktif.ok && !hasilAktif.tidakCocok ? hasilAktif.pesan : null)
        || serverErrors.kode
        || serverErrors.email;

    return (
        <>
            <SeoHead title="Cek Status Reservasi & E-Tiket — Bali Mesari Farm" />
            <Navigation />
            <main id="main" className="cek2">
                <div className="cek2__inner">
                    <header className="cek2__hero">
                        <p className="cek2__eyebrow">Cek reservasi</p>
                        <h1 className="cek2__judul">Status &amp; <em>e-tiket</em></h1>
                        <p className="cek2__intro">
                            Masukkan kode booking dan email yang dipakai saat memesan. E-tiket aktif otomatis setelah pembayaran berhasil.
                        </p>
                        {!isLive ? (
                            <p className="cek2__note">
                                [CONTOH] Halaman ini membaca data dummy di resources/js/mock/ — belum terhubung ke basis data.
                            </p>
                        ) : null}
                    </header>

                    <form className="cek2__form" onSubmit={kirim} noValidate>
                        <FormField
                            id="cek2-kode"
                            name="kode"
                            label="Kode booking"
                            value={kode}
                            onChange={(e) => setKode(e.target.value)}
                            placeholder="BMF48291736"
                            hint="Format: BMF diikuti angka tanpa strip (kode lama tetap didukung)."
                            autoComplete="off"
                            spellCheck={false}
                            autoCapitalize="characters"
                        />

                        <FormField
                            id="cek2-email"
                            name="email"
                            type="email"
                            label="Email pemesan"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="nama@email.com"
                            autoComplete="email"
                        />

                        <div className="cek2__form-aksi">
                            <Button type="submit" variant="primary" className="cek2__submit" disabled={memuat}>
                                {memuat ? 'Memeriksa...' : 'Cek status'}
                            </Button>
                        </div>

                        {galatForm ? (
                            <p className="cek2__galat" role="alert">
                                {galatForm}
                            </p>
                        ) : null}
                    </form>

                    {syncingStatus ? (
                        <p className="ui-flash ui-flash--info" role="status">
                            <Icon name="clock" size={16} />
                            Sedang memverifikasi status pembayaran terbaru ke Midtrans...
                        </p>
                    ) : null}

                    <Hasil
                        hasil={hasilAktif}
                        isLive={isLive}
                        bmf={bmf}
                        emailLookup={email}
                        onRefundRequested={handleRefundRequested}
                    />
                </div>
            </main>
            <Footer />
        </>
    );
}
