import { Link, usePage } from '@inertiajs/react';
import SeoHead from '../../Components/SeoHead';
import Navigation from '../../Components/Navigation';
import Footer from '../../Components/Footer';
import Button from '../../Components/Button';

export default function KebijakanPrivasi() {
    const page = usePage();
    const bmf = page?.props?.bmf || {};

    return (
        <>
            <SeoHead title="Kebijakan Privasi — Bali Mesari Farm" />
            <Navigation />

            <main id="main" className="tkt">
                <div className="tkt__inner">
                    <nav className="tkt__crumb" aria-label="Breadcrumb">
                        <Link href="/">Beranda</Link>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page">Kebijakan Privasi</span>
                    </nav>

                    <header className="tkt__head">
                        <p className="tkt__eyebrow">Dokumen Legal</p>
                        <h1 className="tkt__judul">Kebijakan Privasi</h1>
                        <p className="tkt__note">
                            Penjelasan mengenai data pribadi yang dikumpulkan dan digunakan oleh sistem reservasi Bali Mesari Farm.
                        </p>
                    </header>

                    <article className="tkt__card legal__card">
                        <section className="legal__sec">
                            <h2 className="tkt__panduan-judul">1. Data yang Dikumpulkan</h2>
                            <ul className="tkt__panduan-list">
                                <li>Identitas pemesan: nama lengkap, alamat email, nomor HP/WhatsApp, dan nama instansi/sekolah (opsional).</li>
                                <li>Rincian kunjungan: paket wisata, jadwal sesi, jumlah pengunjung, dan catatan khusus untuk pemandu (opsional).</li>
                                <li>Bukti pembayaran: berkas gambar atau PDF yang diunggah saat konfirmasi transfer atau QRIS.</li>
                                <li>Ulasan pengunjung: penilaian bintang dan komentar yang dikirim setelah tiket berstatus digunakan.</li>
                            </ul>
                        </section>

                        <section className="legal__sec">
                            <h2 className="tkt__panduan-judul">2. Tujuan Penggunaan Data</h2>
                            <ul className="tkt__panduan-list">
                                <li>Memproses reservasi, mengunci kuota sesi kunjungan, dan menerbitkan e-tiket resmi.</li>
                                <li>Memverifikasi kepemilikan pesanan pada halaman cek status, pembayaran, dan e-tiket.</li>
                                <li>Menghubungi pemesan terkait status pembayaran, jadwal kunjungan, atau informasi operasional bila diperlukan.</li>
                                <li>Menampilkan ulasan kunjungan terverifikasi di beranda tanpa menampilkan email atau nomor HP pemesan.</li>
                            </ul>
                        </section>

                        <section className="legal__sec">
                            <h2 className="tkt__panduan-judul">3. Penyimpanan &amp; Keamanan</h2>
                            <ul className="tkt__panduan-list">
                                <li>Berkas bukti pembayaran disimpan di direktori privat server (tidak dapat diakses publik secara langsung) dan hanya dapat dibuka oleh admin terautentikasi.</li>
                                <li>Data pengunjung tidak dijual atau dibagikan kepada pihak ketiga di luar operasional kunjungan Bali Mesari Farm.</li>
                            </ul>
                        </section>

                        <section className="legal__sec">
                            <h2 className="tkt__panduan-judul">4. Kontak Pengelola</h2>
                            <p className="tkt__kosong-teks">
                                Untuk pertanyaan atau permintaan pembaruan/penghapusan data kunjungan, hubungi pengelola Bali Mesari Farm
                                {bmf.whatsapp ? ` melalui WhatsApp ${bmf.whatsapp}` : ''}
                                {bmf.email ? ` atau email ${bmf.email}` : ''}{' '}
                                di Kelurahan Kesiman, Denpasar Timur, Bali.
                            </p>
                        </section>

                        <div className="tkt__aksi">
                            <Button variant="primary" href="/reservasi">
                                Lanjut ke reservasi
                            </Button>
                            <Button variant="secondary" href="/syarat-ketentuan">
                                Baca Syarat &amp; Ketentuan
                            </Button>
                        </div>
                    </article>
                </div>
            </main>

            <Footer />
        </>
    );
}
