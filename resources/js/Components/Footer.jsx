/*
 * Footer statis (T3, revisi T5). Tanda merek masih teks; animasi merek menyusul T15.
 * Fakta yang belum ada ditulis [ISI] — jangan dikarang (lihat PROGRESS.md).
 * T5: kolom "Alamat dan Kontak" — judul, warna, dan jarak baris disamakan;
 *     alamat dipecah per baris supaya tidak ada kata yatim.
 * Tahun hak cipta dihitung SEKALI saat modul dimuat (bukan saat setiap render),
 * jadi render server dan klien memakai angka yang sama — tidak ada peringatan
 * hidrasi pada pergantian tahun.
 */
const year = new Date().getFullYear();

export default function Footer() {
    return (
        <footer id="footer" data-8b-section="footer" className="ft">
            <div className="ft__inner">
                <div className="ft__brand">
                    <p className="ft__mark">Bali Mesari Farm</p>
                    <p className="ft__tagline">
                        Agrowisata kebun anggur, sayur, lele, dan kambing di Denpasar Timur.
                    </p>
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
                    </nav>

                    <div className="ft__col ft__contact">
                        <p className="ft__col-title">Alamat dan Kontak</p>
                        <address className="ft__addr">
                            <span>Kelurahan Kesiman</span>
                            <span>Kecamatan Denpasar Timur</span>
                            <span>Denpasar, Bali [ISI: kode pos]</span>
                        </address>
                        <p>Jam buka: [ISI]</p>
                        <p>Telepon/WhatsApp: [ISI]</p>
                        <p>Email: [ISI]</p>
                    </div>
                </div>
            </div>

            <div className="ft__base">
                <p>
                    © {year} Bali Mesari Farm · Design:{' '}
                    <a href="https://8b.com/" rel="noopener">
                        8B
                    </a>
                </p>
                <a href="#main">Kembali ke atas</a>
            </div>
        </footer>
    );
}