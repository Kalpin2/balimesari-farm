import { useRef } from 'react';
import { Link, usePage } from '@inertiajs/react';
import useFooterScene from '../hooks/useFooterScene';
import Logo from './Logo';

/*
 * Footer statis (Warm Editorial Daylight — anchor --forest-deep):
 * - Alamat Kesiman Denpasar Timur, jam buka & kontak,
 *   tanpa tautan admin, tanpa strip dekoratif ungu-krem.
 * - Menggunakan logo resmi <Logo src="/images/logo/bmf.png" />.
 */
const year = new Date().getFullYear();
const LOGO_SRC = '/images/logo/bmf.png';

export default function Footer() {
    const footerRef = useRef(null);
    const page = usePage();
    const url = page?.url || '/';
    const bmf = page?.props?.bmf;
    const isLive = bmf !== undefined;
    const diBeranda = url === '/' || url.startsWith('/?') || url.startsWith('/#');
    useFooterScene(footerRef, diBeranda);
    const ke = (hash) => (diBeranda ? hash : `/${hash}`);

    const kodePosTeks = bmf?.kode_pos
        ? `Denpasar, Bali ${bmf.kode_pos}`
        : (isLive ? 'Denpasar, Bali' : 'Denpasar, Bali [ISI: kode pos]');
    const jamBukaTeks = bmf?.jam_buka || (isLive ? 'Sesuai sesi jadwal tersedia' : '[ISI]');
    const waTeks = bmf?.whatsapp || (isLive ? 'Informasi di loket kunjungan' : '[ISI]');
    const emailTeks = bmf?.email || (isLive ? 'Via halaman Cek Status' : '[ISI]');
    const waDigits = bmf?.whatsapp ? String(bmf.whatsapp).replace(/\D+/g, '') : '';
    const waHref = waDigits
        ? `https://wa.me/${waDigits.startsWith('0') ? `62${waDigits.slice(1)}` : waDigits}`
        : null;
    const emailHref = bmf?.email && String(bmf.email).includes('@')
        ? `mailto:${String(bmf.email).trim()}`
        : null;

    return (
        <footer ref={footerRef} id="footer" data-8b-section="footer" className="ft">
            <div className="ft__inner">
                <div className="ft__brand">
                    <div className="ft__logo-row">
                        <Logo src={LOGO_SRC} height={42} />
                        <p className="ft__mark">Bali Mesari Farm</p>
                    </div>
                    <p className="ft__tagline">
                        Agrowisata kebun anggur, sayur, lele, dan kambing di Denpasar Timur.
                    </p>
                </div>

                <div className="ft__cols">
                    <nav className="ft__col" aria-label="Jelajahi">
                        <p className="ft__col-title">Jelajahi</p>
                        <a href={ke('#paket')}>Paket wisata</a>
                        <a href={ke('#jadwal')}>Jadwal kunjungan</a>
                        <a href={ke('#galeri')}>Galeri kegiatan</a>
                        <a href={ke('#faq')}>Pertanyaan umum</a>
                    </nav>

                    <nav className="ft__col" aria-label="Kunjungan">
                        <p className="ft__col-title">Kunjungan</p>
                        <a href={ke('#alur')}>Alur reservasi</a>
                        <a href={ke('#grup')}>Kunjungan rombongan</a>
                        <a href={ke('#jarak')}>Akses &amp; jarak</a>
                        {diBeranda ? (
                            <a href="#cek-status">Cek status reservasi</a>
                        ) : (
                            <Link href="/cek">Cek status reservasi</Link>
                        )}
                        <Link href="/ulasan">Beri ulasan</Link>
                        {isLive ? (
                            <>
                                <Link href="/syarat-ketentuan">Syarat &amp; Ketentuan</Link>
                                <Link href="/kebijakan-privasi">Kebijakan Privasi</Link>
                            </>
                        ) : null}
                    </nav>

                    <div className="ft__col ft__contact">
                        <p className="ft__col-title">Alamat dan Kontak</p>
                        <address className="ft__addr">
                            <span>Kelurahan Kesiman</span>
                            <span>Kecamatan Denpasar Timur</span>
                            <span>{kodePosTeks}</span>
                        </address>
                        <p>Jam buka: {jamBukaTeks}</p>
                        <p>
                            Telepon/WhatsApp:{' '}
                            {waHref ? (
                                <a href={waHref} target="_blank" rel="noopener noreferrer">{waTeks}</a>
                            ) : waTeks}
                        </p>
                        <p>
                            Email:{' '}
                            {emailHref ? (
                                <a href={emailHref}>{emailTeks}</a>
                            ) : emailTeks}
                        </p>
                    </div>
                </div>
            </div>

            <div className="ft__base">
                <p>© {year} Bali Mesari Farm</p>
                <a href="#main">Kembali ke atas</a>
            </div>
        </footer>
    );
}
