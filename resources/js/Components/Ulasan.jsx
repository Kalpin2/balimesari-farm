import Section from './Section';
import Photo from './Photo';
import Button from './Button';

/*
 * Bagian ulasan (T8 — siap Script Slide-In editorial di T18):
 * Diadaptasi dari section `notes` template, SENGAJA KOSONG tanpa testimoni palsu.
 * Heading --font-script (var(--secondary)) disiapkan sebagai aksen dekoratif besar 54px
 * (.nt__ribbon) untuk animasi Script Slide-In di T18.
 */
export default function Ulasan() {
    return (
        <Section
            id="ulasan"
            data-8b-section="notes"
            eyebrow="Ulasan pengunjung"
            title="Kata pengunjung"
            intro="Ulasan hanya ditulis setelah kunjungan selesai, jadi bagian ini terisi sendiri seiring waktu."
            className="uls-sec"
        >
            <p className="uls__script nt__ribbon" aria-hidden="true" data-8b-motion="ribbon">
                cerita dari kebun
            </p>

            <div className="uls">
                <div className="ui-card uls__empty">
                    <h3 className="uls__title">Belum ada ulasan</h3>
                    <p className="uls__text">
                        Sampai saat ini belum ada ulasan yang masuk. Bagian ini dibiarkan kosong dengan sengaja —
                        tidak diisi testimoni contoh, karena ulasan pengunjung tidak boleh dikarang.
                    </p>
                    <ul className="uls__what">
                        <li>Nama paket yang dikunjungi</li>
                        <li>Tanggal kunjungan</li>
                        <li>Nilai dan isi ulasan pengunjung</li>
                    </ul>
                    <Button variant="secondary" href="#paket">
                        Lihat paket wisata
                    </Button>
                </div>

                <Photo
                    ratio="3/4"
                    src="/images/ulasan/suasana-kebun.jpg"
                    label="Foto: Suasana Kebun untuk Ulasan"
                    alt="Suasana daun hijau segar berembun pagi di kebun Bali Mesari Farm"
                    className="uls__ph"
                />
            </div>
        </Section>
    );
}
