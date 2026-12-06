import { useRef } from 'react';
import { Link, usePage } from '@inertiajs/react';
import useNavMotion from '../hooks/useNavMotion';
import Button from './Button';
import Icon from './Icon';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';

/*
 * Navigasi (T5). Tanpa animasi, tanpa tautan admin.
 * Logo: PNG transparan pemilik (lihat PROGRESS.md bagian Logo).
 * Menu mobile memakai <details>/<summary> bawaan HTML; ditutup oleh handler kecil
 * setelah tautan ditekan atau Escape — bukan state React.
 * Pengalih tema dipindah ke ThemeToggle (H02) supaya panel admin memakai tombol
 * yang sama; perilakunya tidak berubah.
 */
const LINKS = [
    ['#paket', 'Paket'],
    ['#jadwal', 'Jadwal'],
    ['#alur', 'Alur'],
    ['#faq', 'FAQ'],
    ['#cek-status', 'Cek Reservasi'],
];

const LOGO_SRC = '/images/logo/bmf.png';

/* Tutup panel menu mobile: <details> dibuka/ditutup lewat atribut open saja.
   Diekspor supaya uji SSR bisa memanggilnya langsung (tanpa browser). */
export function tutupMenu(e) {
    const details = e.currentTarget.closest('details');

    if (details) {
        details.removeAttribute('open');
        details.querySelector('summary')?.focus();
    }
}

export default function Navigation() {
    const navRef = useRef(null);
    const page = usePage();
    const url = page?.url || '/';
    const demo = page?.props?.demo;
    const diBeranda = url === '/' || url.startsWith('/?') || url.startsWith('/#');

    useNavMotion(navRef);

    const tujuan = (hash) => {
        if (diBeranda) return hash;
        if (hash === '#cek-status') return '/cek';
        return `/${hash}`;
    };

    const renderLink = (hash, label, onClick) => {
        const href = tujuan(hash);
        if (href === '/cek') {
            return (
                <Link href={href} key={hash} onClick={onClick}>
                    {label}
                </Link>
            );
        }
        return (
            <a href={href} key={hash} onClick={onClick}>
                {label}
            </a>
        );
    };

    return (
        <header ref={navRef} className="nav" data-8b-section="navigation">
            <div className="nav__inner">
                {/* aria-label wajib: nama lengkap disembunyikan di bawah 640px,
                    jadi teks tautan tidak selalu ada untuk pembaca layar. */}
                {diBeranda ? (
                    <a
                        href="#main"
                        className="nav__brand"
                        aria-label="Bali Mesari Farm - ke beranda"
                    >
                        <Logo src={LOGO_SRC} height={44} />
                        <span className="nav__brand-name">Bali Mesari Farm</span>
                    </a>
                ) : (
                    <Link
                        href="/"
                        className="nav__brand"
                        aria-label="Bali Mesari Farm - ke beranda"
                    >
                        <Logo src={LOGO_SRC} height={44} />
                        <span className="nav__brand-name">Bali Mesari Farm</span>
                    </Link>
                )}

                <nav className="nav__links" aria-label="Navigasi utama">
                    {LINKS.map(([href, label]) => renderLink(href, label))}
                </nav>

                <div className="nav__actions">
                    <ThemeToggle />

                    <Button href="/reservasi">Reservasi</Button>

                    <details
                        className="nav__menu"
                        onKeyDown={(e) => {
                            if (e.key === 'Escape') tutupMenu(e);
                        }}
                    >
                        <summary aria-label="Buka menu">
                            <Icon name="menu" />
                        </summary>
                        <nav className="nav__mobile" aria-label="Navigasi seluler">
                            {LINKS.map(([href, label]) => renderLink(href, label, tutupMenu))}
                            <Link href="/reservasi" onClick={tutupMenu}>
                                Reservasi
                            </Link>
                        </nav>
                    </details>
                </div>
            </div>

            {demo?.enabled ? (
                <div className="demo-bar" role="region" aria-label="Navigasi cepat mode demo">
                    <div className="demo-bar__inner">
                        <span className="demo-bar__tag">MODE DEMO · Semua form terisi otomatis</span>
                        <nav className="demo-bar__links" aria-label="Pintasan halaman demo">
                            <Link href="/reservasi">Reservasi</Link>
                            <Link href="/cek">Cek BMF-001</Link>
                            <Link href="/pembayaran/BMF-002">Bayar BMF-002</Link>
                            <Link href="/ulasan">Ulasan BMF-003</Link>
                            <Link href="/admin/login">Admin Panel</Link>
                        </nav>
                    </div>
                </div>
            ) : null}
        </header>
    );
}
