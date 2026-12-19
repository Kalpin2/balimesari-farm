import { Link, usePage } from '@inertiajs/react';
import SeoHead from '../../Components/SeoHead';
import Navigation from '../../Components/Navigation';
import Footer from '../../Components/Footer';
import Button from '../../Components/Button';

export default function SyaratKetentuan() {
    const page = usePage();
    const bmf = page?.props?.bmf || {};

    return (
        <>
            <SeoHead title="Syarat & Ketentuan — Bali Mesari Farm" />
            <Navigation />

            <main id="main" className="tkt">
                <div className="tkt__inner">
                    <nav className="tkt__crumb" aria-label="Breadcrumb">
                        <Link href="/">Beranda</Link>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page">Syarat &amp; Ketentuan</span>
                    </nav>

                    <header className="tkt__head">
                        <p className="tkt__eyebrow">Dokumen Legal</p>
                        <h1 className="tkt__judul">Syarat &amp; Ketentuan <em>Kunjungan</em></h1>
                        <p className="tkt__note">
                            Ketentuan pemesanan, pembayaran online, e-tiket, dan pembatalan di Bali Mesari Farm.
                        </p>
                    </header>

                    <article className="tkt__card legal__card">
                        <section className="legal__sec">
                            <h2 className="tkt__panduan-judul">1. Pemesanan &amp; Kuota Sesi</h2>
                            <ul className="tkt__panduan-list">
                                <li>Sisa kuota sesi berkurang otomatis sesuai jumlah pengunjung setelah formulir reservasi dikirim.</li>
                                <li>Pengunjung wajib mengisi nama, nomor HP/WhatsApp, dan email yang aktif untuk verifikasi dan akses e-tiket.</li>
                            </ul>
                        </section>

                        <section className="legal__sec">
                            <h2 className="tkt__panduan-judul">2. Pembayaran &amp; E-Tiket</h2>
                            <ul className="tkt__panduan-list">
                                <li>Pembayaran dilakukan secara online melalui Midtrans (QRIS, virtual account, atau e-wallet) sesuai rincian pada halaman pembayaran.</li>
                                <li>E-tiket kode QR terbit otomatis setelah pembayaran diterima dan status pemesanan berubah menjadi lunas.</li>
                                <li>Apabila batas waktu pembayaran habis atau pesanan dibatalkan, kuota sesi otomatis dikembalikan dan pengunjung dapat membuat reservasi baru.</li>
                            </ul>
                        </section>

                        <section className="legal__sec">
                            <h2 className="tkt__panduan-judul">3. Check-in &amp; Kebijakan Pembatalan</h2>
                            <ul className="tkt__panduan-list">
                                <li>Tunjukkan e-tiket (nomor tiket dan kode QR) kepada petugas di pintu masuk 10 menit sebelum sesi dimulai.</li>
                                <li>{bmf.kebijakan_batal || 'Untuk pengajuan pembatalan atau penjadwalan ulang sebelum kunjungan, hubungi pengelola Bali Mesari Farm secara langsung.'}</li>
                                <li>{bmf.ketentuan_tanpa_reservasi || 'Kunjungan tanpa reservasi menyesuaikan ketersediaan kuota sesi di lokasi.'}</li>
                            </ul>
                        </section>

                        <div className="tkt__aksi">
                            <Button variant="primary" href="/reservasi">
                                Buat reservasi
                            </Button>
                            <Button variant="secondary" href="/kebijakan-privasi">
                                Baca Kebijakan Privasi
                            </Button>
                        </div>
                    </article>
                </div>
            </main>

            <Footer />
        </>
    );
}
