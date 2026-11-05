import Photo from './Photo';
import Button from './Button';

/*
 * Hero statis (T12b). Diadaptasi dari section `opening` template, tanpa animasi
 * — animasi (`scene:dusk`) menyusul di T21.
 *
 * Struktur: wordmark + 2 tagline + 2 aksi + foto, lalu satu panel pernyataan.
 * Panel pernyataan di template berlatar gelap; di sini memakai --surface karena
 * palet belum punya token gelap dan aturannya melarang hex baru.
 *
 * Kalimat penutup menyatakan halaman ini prototipe tahap 2 — bukan basa-basi:
 * tanpa itu, tombol Reservasi terlihat seperti pemesanan yang berfungsi.
 */
export default function Hero() {
    return (
        <section id="opening" data-8b-section="opening" className="hero" aria-labelledby="opening-title">
            <div className="hero__top">
                <div className="hero__copy">
                    <p className="hero__eyebrow">Agrowisata · Denpasar</p>
                    <h1 className="hero__mark" id="opening-title">
                        Bali Mesari Farm
                    </h1>
                    <p className="hero__tag">Kebun anggur, sayur, lele, dan kambing</p>
                    <p className="hero__tag">Kunjungan edukasi di Denpasar Timur</p>
                    <div className="hero__actions">
                        <Button variant="primary" href="#alur">
                            Reservasi
                        </Button>
                        <Button variant="secondary" href="#paket">
                            Lihat paket
                        </Button>
                    </div>
                </div>

                <Photo ratio="3/2" label="Foto: Pintu Masuk Bali Mesari Farm" className="hero__ph" />
            </div>

            <div className="hero__night">
                <p className="hero__label">Tentang kunjungan</p>
                <p className="hero__statement">
                    Bali Mesari Farm menerima kunjungan perorangan, keluarga, dan rombongan sekolah. Setiap kunjungan
                    memakai jadwal sesi, jadi jumlah pengunjung per sesi bisa dibatasi dan sisanya tetap terbaca.
                </p>
                <p className="hero__close">
                    Halaman ini prototipe tampilan tahap 2. Pemesanan lewat situs belum aktif — formulir dan pembayaran
                    dibuat di tahap 3, jadi tombol Reservasi baru menurunkan ke bagian alur.
                </p>
            </div>
        </section>
    );
}