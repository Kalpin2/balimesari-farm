import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import Navigation from '../../Components/Navigation';
import Footer from '../../Components/Footer';
import Button from '../../Components/Button';
import Icon from '../../Components/Icon';
import { PEMESANAN, PENGUNJUNG } from '../../mock/pemesanan';
import JADWAL from '../../mock/jadwal';
import PAKET from '../../mock/paket';

/*
 * H14 — Halaman publik Pembayaran (/pembayaran & /pembayaran/{kode}).
 * Tanpa acuan frame mandiri di dokumen B; mengikuti pola layar publik H10–H13 & H15.
 * Fitur: pilih metode, instruksi, kontrol tampilan unggah bukti (tanpa unggah sungguhan),
 * dan keadaan menunggu verifikasi prototipe. Tanpa jaringan dan tanpa penyimpanan sisi klien.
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
    const metode = METODE_BAYAR.find((m) => m.id === metodeId) || null;
    if (!metode) {
        return { ok: false, pesan: 'Pilih salah satu metode pembayaran terlebih dahulu.' };
    }
    if (metode.butuhBukti && !String(namaBerkas || '').trim()) {
        return { ok: false, pesan: 'Pilih berkas bukti pembayaran (JPG, PNG, atau PDF) terlebih dahulu.' };
    }
    return { ok: true, metode };
}

export default function Pembayaran({ kode = 'BMF-001' }) {
    const data = cariPesananBayar(kode);
    const [metodeId, setMetodeId] = useState(METODE_BAYAR[0].id);
    const [namaBerkas, setNamaBerkas] = useState('');
    const [galat, setGalat] = useState(null);
    const [menungguVerifikasi, setMenungguVerifikasi] = useState(false);

    const metodeAktif = METODE_BAYAR.find((m) => m.id === metodeId) || METODE_BAYAR[0];

    function pilihMetode(id) {
        setMetodeId(id);
        setGalat(null);
    }

    function pilihBerkas(e) {
        const file = e.target.files?.[0];
        setNamaBerkas(file ? file.name : '');
        setGalat(null);
    }

    function konfirmasi(e) {
        e.preventDefault();
        const cek = validasiPembayaran(metodeId, namaBerkas);
        if (!cek.ok) {
            setGalat(cek.pesan);
            return;
        }
        setGalat(null);
        setMenungguVerifikasi(true);
    }

    return (
        <>
            <Head title={data ? `Pembayaran ${data.kode}` : 'Pembayaran'} />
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
                        <p className="pby2__note">
                            [CONTOH] Halaman ini mode prototipe memakai data dummy — metode resmi, nomor rekening, dan
                            unggah berkas sungguhan dihubungkan pada tahap backend.
                        </p>
                    </header>

                    {data ? (
                        <div className="pby2__grid">
                            <div className="pby2__main">
                                {menungguVerifikasi ? (
                                    <section className="pby2__status" role="status" aria-labelledby="pby2-status-judul">
                                        <span className="pby2__badge pby2__badge--menunggu">
                                            <Icon name="clock" size={14} />
                                            MENUNGGU VERIFIKASI
                                        </span>
                                        <h2 id="pby2-status-judul" className="pby2__status-judul">
                                            Prototipe: bukti pembayaran tidak diunggah ke server
                                        </h2>
                                        <p className="pby2__status-teks">
                                            Pada sistem aktif nanti, bukti pembayaran untuk kode{' '}
                                            <strong>{data.kode}</strong> masuk ke antrean verifikasi admin. Setelah
                                            diverifikasi, status pemesanan berubah menjadi <strong>lunas</strong> dan
                                            e-tiket terbit otomatis.
                                        </p>

                                        <dl className="pby2__dl">
                                            <div className="pby2__dl-row">
                                                <dt>Metode dipilih</dt>
                                                <dd>{metodeAktif.nama}</dd>
                                            </div>
                                            <div className="pby2__dl-row">
                                                <dt>Berkas bukti (lokal)</dt>
                                                <dd>{namaBerkas || 'Tidak memerlukan unggah bukti'}</dd>
                                            </div>
                                            <div className="pby2__dl-row">
                                                <dt>Status pembayaran</dt>
                                                <dd>Menunggu verifikasi admin</dd>
                                            </div>
                                        </dl>

                                        <div className="pby2__aksi">
                                            <Button variant="primary" href="/cek">
                                                Cek status reservasi
                                            </Button>
                                            <Button
                                                variant="secondary"
                                                type="button"
                                                onClick={() => setMenungguVerifikasi(false)}
                                            >
                                                Ubah metode / bukti
                                            </Button>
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
                                                {METODE_BAYAR.map((m) => {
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

                                        <section className="pby2__upload" aria-labelledby="pby2-up-judul">
                                            <h2 id="pby2-up-judul" className="pby2__label">
                                                3. Unggah bukti pembayaran (kontrol tampilan)
                                            </h2>

                                            {metodeAktif.butuhBukti ? (
                                                <>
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
                                                            Mode prototipe: berkas hanya dibaca namanya di layar dan
                                                            tidak diunggah ke server.
                                                        </p>
                                                        {namaBerkas ? (
                                                            <div className="pby2__file-info">
                                                                <span>Berkas dipilih: {namaBerkas}</span>
                                                                <button
                                                                    type="button"
                                                                    className="pby2__hapus"
                                                                    onClick={() => setNamaBerkas('')}
                                                                >
                                                                    Hapus
                                                                </button>
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </>
                                            ) : (
                                                <p className="pby2__upload-skip">
                                                    Metode pembayaran di lokasi tidak memerlukan unggah bukti transfer.
                                                </p>
                                            )}

                                            {galat ? (
                                                <p className="ui-field__error" role="alert">
                                                    <Icon name="alert" size={16} />
                                                    {galat}
                                                </p>
                                            ) : null}
                                        </section>

                                        <div className="pby2__aksi">
                                            <Button type="submit" variant="primary">
                                                Konfirmasi pembayaran (prototipe)
                                            </Button>
                                            <Button variant="secondary" href="/reservasi">
                                                Kembali ke reservasi
                                            </Button>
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
                                    <span className="pby2__badge pby2__badge--menunggu">
                                        <Icon name="clock" size={14} />
                                        MENUNGGU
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
                                        <dd>Harga menyusul</dd>
                                    </div>
                                </dl>

                                <p className="pby2__ringkas-note">
                                    E-tiket terbit setelah admin memverifikasi bukti pembayaran. Butuh bantuan? WhatsApp
                                    pengelola [ISI nomor].
                                </p>
                            </aside>
                        </div>
                    ) : (
                        <section className="pby2__kosong" role="alert" aria-labelledby="pby2-kosong-judul">
                            <h2 id="pby2-kosong-judul" className="pby2__kosong-judul">
                                Pemesanan tidak ditemukan
                            </h2>
                            <p className="pby2__kosong-teks">
                                Kode <strong>{kode}</strong> tidak cocok dengan data pemesanan contoh.
                            </p>
                            <div className="pby2__aksi">
                                <Button variant="primary" href="/pembayaran/BMF-001">
                                    Lihat contoh pembayaran (BMF-001)
                                </Button>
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
