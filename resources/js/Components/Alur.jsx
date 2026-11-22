import Section from './Section';
import Photo from './Photo';
import Button from './Button';

/*
 * Alur reservasi 5 langkah (T12a). Diadaptasi dari section `dusk` template
 * (5 panel berurutan + foto), isinya diganti langkah pemesanan.
 *
 * Isi lima langkah diambil dari docs/FLOW.md, bukan dikarang: pilih paket →
 * pilih jadwal → data pengunjung → unggah bukti bayar → verifikasi admin →
 * e-tiket + kode QR. Yang belum ada (harga, metode pembayaran) ditandai [ISI];
 * jam sesi yang masih contoh ditandai [CONTOH].
 *
 * Tidak ada animasi di sini — `scene:hours` menyusul di T22.
 */
const LANGKAH = [
    {
        judul: 'Pilih paket',
        isi: 'Empat paket: wisata anggur, sayur, lele, dan kambing. Harga per paket masih menyusul [ISI], jadi total biaya belum bisa dihitung sekarang.',
        foto: 'Foto: Pilih Paket',
    },
    {
        judul: 'Pilih jadwal',
        isi: 'Dua sesi per hari, 08.00–10.00 dan 13.00–15.00 [CONTOH]. Sisa kuota tampil di daftar jadwal, jadi sesi yang penuh terlihat sebelum data diisi.',
        foto: 'Foto: Pilih Jadwal',
    },
    {
        judul: 'Isi data pengunjung',
        isi: 'Nama, nomor HP, email, dan instansi (opsional) — sama dengan kolom tabel pengunjung. Jumlah pengunjung menentukan total biaya dan sisa kuota sesi.',
        foto: 'Foto: Isi Data Pengunjung',
    },
    {
        judul: 'Unggah bukti pembayaran',
        isi: 'Setelah kode reservasi terbit, bukti transfer diunggah dari halaman status. Admin memeriksa lalu mengubah status pembayaran menjadi terverifikasi. Metode pembayaran yang diterima masih [ISI].',
        foto: 'Foto: Pembayaran',
    },
    {
        judul: 'Terima e-tiket',
        isi: 'Pembayaran terverifikasi membuat status pemesanan menjadi lunas. E-tiket terbit dengan nomor tiket dan kode QR; status tiket: aktif, digunakan, batal.',
        foto: 'Foto: E-Tiket',
    },
];

export default function Alur() {
    return (
        <Section
            id="alur"
            eyebrow="Alur reservasi"
            title="Alur reservasi"
            intro="Lima langkah dari memilih paket sampai memegang e-tiket. Semua langkah mengikuti rancangan di docs/FLOW.md."
        >
            <ol className="alr__list">
                {LANGKAH.map((l, i) => (
                    <li className="alr__step" key={l.judul}>
                        <p className="alr__num" aria-hidden="true">
                            {i + 1}
                        </p>
                        <h3 className="alr__title">
                            <span className="alr__sr">Langkah {i + 1}: </span>
                            {l.judul}
                        </h3>
                        <p className="alr__text">{l.isi}</p>
                        <Photo ratio="3/2" label={l.foto} className="alr__ph" />
                    </li>
                ))}
            </ol>

            <div className="alr__foot">
                <p className="alr__note">
                    Formulir pemesanan sudah ada di halaman reservasi. Harga, kuota, dan kebijakan pembatalan masih
                    menunggu data pengelola. Detail paket sudah ada di{' '}
                    <a href="/paket/kebun-anggur">halaman detail paket</a>.
                </p>
                <Button variant="secondary" href="/reservasi">
                    Mulai reservasi
                </Button>
            </div>
        </Section>
    );
}