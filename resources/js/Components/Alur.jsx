import { useRef } from 'react';
import { Link, usePage } from '@inertiajs/react';
import useAlurScene from '../hooks/useAlurScene';
import Photo from './Photo';
import Button from './Button';

/*
 * Alur reservasi 5 langkah (T12, T22 & T24):
 * - 5 panel full-width gap: 0 (.dusk__run / .dusk__stage / .dusk__track / .dusk__panel)
 *   dengan Pinned Horizontal Timeline Track (T22, desktop >=1024px).
 * - Tiap panel: blok warna solid bergantian (terang hangat, hijau kebun, aksen, ungu, hijau gelap),
 *   tipografi tahap besar di kiri, foto portrait 3/4 asimetris di kanan dengan loading="eager"
 *   & decoding="sync" agar tidak pernah muncul kotak kosong saat scroll cepat.
 * - Panel 5 ditutup aksen --font-script (var(--secondary)).
 */
const LANGKAH_MOCK = [
    {
        judul: 'Pilih paket',
        isi: 'Empat paket: wisata anggur, sayur, lele, dan kambing. Harga per paket masih menyusul [ISI], jadi total biaya belum bisa dihitung sekarang.',
        foto: 'Foto: Pilih Paket (portrait kanan)',
        src: '/images/alur/01-pilih-paket.jpg',
        alt: 'Jalur hijau asri di kebun untuk memilih paket wisata Bali Mesari Farm',
    },
    {
        judul: 'Pilih jadwal',
        isi: 'Dua sesi per hari, 08.00–10.00 dan 13.00–15.00 [CONTOH]. Sisa kuota tampil di daftar jadwal, jadi sesi yang penuh terlihat sebelum data diisi.',
        foto: 'Foto: Pilih Jadwal (portrait kanan)',
        src: '/images/alur/02-pilih-jadwal.jpg',
        alt: 'Cahaya pagi menyinari lorong tanaman sesuai sesi jadwal kunjungan',
    },
    {
        judul: 'Isi data pengunjung',
        isi: 'Masukkan nama, nomor HP/WhatsApp, email, dan instansi (opsional). Jumlah pengunjung menentukan total biaya dan sisa kuota sesi.',
        foto: 'Foto: Isi Data Pengunjung (portrait kanan)',
        src: '/images/alur/03-isi-data.jpg',
        alt: 'Pengunjung mengisi data reservasi kunjungan melalui ponsel di taman',
    },
    {
        judul: 'Unggah bukti pembayaran',
        isi: 'Setelah kode reservasi terbit, bukti transfer diunggah dari halaman status. Admin memeriksa lalu mengubah status pembayaran menjadi terverifikasi. Metode pembayaran yang diterima masih [ISI].',
        foto: 'Foto: Pembayaran (portrait kanan)',
        src: '/images/alur/04-pembayaran.jpg',
        alt: 'Proses konfirmasi pembayaran non-tunai untuk pemesanan kunjungan',
    },
    {
        judul: 'Terima e-tiket',
        isi: 'Pembayaran terverifikasi membuat status pemesanan menjadi lunas. E-tiket terbit dengan nomor tiket dan kode QR; status tiket: aktif, digunakan, batal.',
        foto: 'Foto: E-Tiket (portrait kanan)',
        src: '/images/alur/05-etiket.jpg',
        alt: 'E-tiket digital di layar ponsel siap ditunjukkan di pintu masuk kebun',
        script: 'sampai jumpa di kebun',
    },
];

const LANGKAH_LIVE = [
    {
        ...LANGKAH_MOCK[0],
        isi: 'Empat pilihan wisata kebun: anggur, sayur, lele, dan kambing. Harga per orang serta rincian kegiatan tercantum langsung pada setiap paket.',
    },
    {
        ...LANGKAH_MOCK[1],
        isi: 'Pilih tanggal dan sesi kunjungan sesuai jadwal yang aktif. Sisa kuota diperbarui otomatis sehingga sesi yang penuh langsung terlihat.',
    },
    LANGKAH_MOCK[2],
    {
        ...LANGKAH_MOCK[3],
        judul: 'Selesaikan pembayaran',
        isi: 'Setelah kode booking terbit, selesaikan pembayaran instan via Midtrans Snap (QRIS, Virtual Account, GoPay, ShopeePay, atau Kartu). Status terverifikasi otomatis dan e-tiket langsung terbit.',
    },
    LANGKAH_MOCK[4],
];

export default function Alur() {
    const sectionRef = useRef(null);
    const page = usePage();
    const isLive = page?.props?.bmf !== undefined;
    const langkah = isLive ? LANGKAH_LIVE : LANGKAH_MOCK;
    useAlurScene(sectionRef);

    return (
        <section ref={sectionRef} id="alur" data-8b-section="dusk" className="alr" aria-labelledby="alur-title">
            <header className="alr__head dusk__head">
                <div className="alr__head-inner">
                    <p className="ui-section__eyebrow">Alur reservasi</p>
                    <h2 id="alur-title" data-8b-motion="lift">Lima langkah menuju kebun</h2>
                    <p className="ui-section__intro">
                        Dari memilih paket wisata sampai memegang e-tiket di pintu masuk. Semua langkah mengikuti alur
                        reservasi resmi Bali Mesari Farm.
                    </p>
                </div>
            </header>

            <div className="alr__run dusk__run">
                <div className="alr__stage dusk__stage">
                    <ol className="alr__track dusk__track">
                        {langkah.map((l, i) => (
                            <li className={`alr__panel dusk__panel alr__panel--${i + 1}`} key={l.judul}>
                                <div className="alr__panel-inner">
                                    <p className="alr__num dusk__hour" aria-hidden="true">
                                        {String(i + 1).padStart(2, '0')}
                                    </p>

                                    <div className="alr__copy dusk__copy">
                                        <h3 className="alr__title">
                                            <span className="alr__sr">Langkah {i + 1}: </span>
                                            {l.judul}
                                        </h3>
                                        <p className="alr__text">{l.isi}</p>
                                        {l.script ? (
                                            <p
                                                className="alr__script dusk__night"
                                                data-8b-motion="ribbon"
                                                data-ribbon-managed="true"
                                                aria-hidden="true"
                                            >
                                                {l.script}
                                            </p>
                                        ) : null}
                                    </div>

                                    <figure className="alr__ph dusk__ph">
                                        <Photo
                                            ratio="3/4"
                                            src={l.src}
                                            label={l.foto}
                                            alt={l.alt}
                                            loading="eager"
                                            decoding="sync"
                                            className="alr__img"
                                        />
                                    </figure>
                                </div>
                            </li>
                        ))}
                    </ol>
                </div>
            </div>

            <div className="alr__foot-wrap">
                <div className="alr__foot">
                    <p className="alr__note">
                        {isLive ? (
                            <>
                                Formulir pemesanan sudah siap digunakan di halaman reservasi. Lihat rincian kegiatan tiap paket di{' '}
                                <Link href="/paket/kebun-anggur">halaman detail paket</Link>.
                            </>
                        ) : (
                            <>
                                Formulir pemesanan sudah ada di halaman reservasi. Harga, kuota, dan kebijakan pembatalan masih
                                menunggu data pengelola. Detail paket sudah ada di{' '}
                                <Link href="/paket/kebun-anggur">halaman detail paket</Link>.
                            </>
                        )}
                    </p>
                    <Button variant="secondary" href="/reservasi">
                        Mulai reservasi
                    </Button>
                </div>
            </div>
        </section>
    );
}
