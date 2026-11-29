import { useRef } from 'react';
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
    useNavMotion(navRef);

    return (
        <header ref={navRef} className="nav" data-8b-section="navigation">
            <div className="nav__inner">
                {/* aria-label wajib: nama lengkap disembunyikan di bawah 640px,
                    jadi teks tautan tidak selalu ada untuk pembaca layar. */}
                <a
                    href="#main"
                    className="nav__brand"
                    aria-label="Bali Mesari Farm - ke beranda"
                >
                    <Logo src={LOGO_SRC} height={44} />
                    <span className="nav__brand-name">Bali Mesari Farm</span>
                </a>

                <nav className="nav__links" aria-label="Navigasi utama">
                    {LINKS.map(([href, label]) => (
                        <a href={href} key={href}>
                            {label}
                        </a>
                    ))}
                </nav>

                <div className="nav__actions">
                    <ThemeToggle />

                    {/* Tujuan: bagian alur reservasi (#alur, dibuat di T12). Bukan tujuan palsu—lihat tabel jangkar di PROGRESS.md. */}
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
                            {LINKS.map(([href, label]) => (
                                <a href={href} key={href} onClick={tutupMenu}>
                                    {label}
                                </a>
                            ))}
                            <a href="/reservasi" onClick={tutupMenu}>
                                Reservasi
                            </a>
                        </nav>
                    </details>
                </div>
            </div>
        </header>
    );
}
