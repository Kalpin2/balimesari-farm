import Button from './Button';

/*
 * Footer statis (T3). Tanda merek masih teks; animasi tanda merek menyusul di T15.
 * Fakta yang belum ada ditulis [ISI] — jangan dikarang (lihat PROGRESS.md).
 * Tanpa tabel/angka: alamat, jam buka, kontak.
 */
export default function Footer() {
    return (
        <footer id="footer" data-8b-section="footer" className="ft">
            <div className="ft__inner">
                <div className="ft__brand">
                    <p className="ft__mark">Bali Mesari Farm</p>
                    <p className="ft__tagline">
                        Agrowisata kebun anggur, sayur, lele, dan kambing di Denpasar Timur.
                    </p>
                    <Button href="/admin/login" variant="secondary">
                        Masuk Admin
                    </Button>
                </div>

                <div className="ft__cols">
                    <nav className="ft__col" aria-label="Jelajahi">
                        <p className="ft__col-title">Jelajahi</p>
                        <a href="#paket">Paket wisata</a>
                        <a href="#jadwal">Jadwal kunjungan</a>
                        <a href="#galeri">Galeri kegiatan</a>
                        <a href="#faq">Pertanyaan umum</a>
                    </nav>

                    <nav className="ft__col" aria-label="Kunjungan">
                        <p className="ft__col-title">Kunjungan</p>
                        <a href="#alur">Alur reservasi</a>
                        <a href="#cek-status">Cek status reservasi</a>
                        <a href="#grup">Kunjungan grup</a>
                        <a href="/admin/login">Masuk Admin</a>
                    </nav>

                    <div className="ft__col">
                        <p className="ft__col-title">Kunjungi</p>
                        <p>
                            Kelurahan Kesiman, Denpasar Timur
                            <br />
                            Bali [ISI: kode pos]
                        </p>
                        <p className="ft__muted">Jam buka: [ISI]</p>
                        <p>Telepon/WhatsApp: [ISI]</p>
                        <p>Email: [ISI]</p>
                    </div>
                </div>
            </div>

            <div className="ft__base">
                <p>
                    © 2026 Bali Mesari Farm · Design:{' '}
                    <a href="https://8b.com/" rel="noopener">
                        8B
                    </a>
                </p>
                <a href="#main">Kembali ke atas</a>
            </div>
        </footer>
    );
}