import { Link } from '@inertiajs/react';
import SeoHead from '../../Components/SeoHead';
import Navigation from '../../Components/Navigation';
import Footer from '../../Components/Footer';
import Button from '../../Components/Button';

export default function NotFound() {
    return (
        <>
            <SeoHead title="Halaman Tidak Ditemukan (404) — Bali Mesari Farm" />
            <Navigation />

            <main id="main" className="tkt">
                <div className="tkt__inner">
                    <nav className="tkt__crumb" aria-label="Breadcrumb">
                        <Link href="/">Beranda</Link>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page">404</span>
                    </nav>

                    <header className="tkt__head">
                        <p className="tkt__eyebrow">Kesalahan 404</p>
                        <h1 className="tkt__judul">Halaman <em>tidak ditemukan</em></h1>
                        <p className="tkt__note">
                            Tautan yang Anda buka mungkin sudah berubah, paket sedang tidak aktif, atau alamatnya salah ketik.
                        </p>
                    </header>

                    <article className="tkt__card legal__card">
                        <section className="legal__sec">
                            <h2 className="tkt__panduan-judul">Lanjutkan jelajah Bali Mesari Farm</h2>
                            <p className="tkt__kosong-teks">
                                Anda dapat kembali ke beranda untuk melihat daftar paket agrowisata aktif, memeriksa sisa kuota
                                sesi, atau langsung membuat reservasi kunjungan baru.
                            </p>
                        </section>

                        <div className="tkt__aksi">
                            <Button variant="primary" href="/">
                                Kembali ke Beranda
                            </Button>
                            <Button variant="secondary" href="/#paket">
                                Lihat Paket Wisata
                            </Button>
                            <Button variant="secondary" href="/reservasi">
                                Buat Reservasi
                            </Button>
                        </div>
                    </article>
                </div>
            </main>

            <Footer />
        </>
    );
}
