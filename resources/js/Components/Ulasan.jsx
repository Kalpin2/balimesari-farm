import Section from './Section';
import Photo from './Photo';
import Button from './Button';

/*
 * Bagian ulasan (T8). Diadaptasi dari section `notes` template (satu foto +
 * satu blok teks), tetapi SENGAJA KOSONG: tidak ada testimoni contoh, tidak ada
 * nama pengunjung, tidak ada bintang. Ulasan asli baru ada setelah kunjungan
 * selesai, jadi bagian ini menampilkan keadaan kosong yang menjelaskan dirinya.
 *
 * Kalau nanti ulasan asli tersedia, ganti blok .uls__empty dengan daftar kartu
 * ulasan — bentuk luar (grid + foto) tidak perlu diubah.
 */
export default function Ulasan() {
    return (
        <Section
            id="ulasan"
            eyebrow="Ulasan pengunjung"
            title="Kata pengunjung"
            intro="Ulasan hanya ditulis setelah kunjungan selesai, jadi bagian ini terisi sendiri seiring waktu."
        >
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

                <Photo ratio="3/4" label="Foto: Suasana Kebun untuk Ulasan" className="uls__ph" />
            </div>
        </Section>
    );
}