import { useEffect, useState } from 'react';
import Button from './Button';
import Icon from './Icon';
import Logo from './Logo';

/*
 * Navigasi (T5). Tanpa animasi, tanpa tautan admin.
 * Logo: PNG transparan pemilik (lihat PROGRESS.md bagian Logo).
 * Menu mobile memakai <details>/<summary> bawaan HTML; ditutup oleh handler kecil
 * setelah tautan ditekan atau Escape — bukan state React.
 * Pengalih tema: menulis data-theme di <html>. Pilihan TIDAK disimpan
 * (localStorage dilarang) → kembali ke setelan sistem setelah refresh.
 * Status tema dibaca setelah mount (useEffect) supaya render server dan klien
 * identik — tidak ada peringatan hidrasi.
 */
const LINKS = [
    ['#paket', 'Paket'],
    ['#jadwal', 'Jadwal'],
    ['#alur', 'Alur'],
    ['#faq', 'FAQ'],
    ['#cek-status', 'Cek Reservasi'],
];

const LOGO_SRC = '/images/logo/bmf.png';

function temaSekarang() {
    const root = document.documentElement;

    return root.dataset.theme
        ? root.dataset.theme === 'dark'
        : window.matchMedia('(prefers-color-scheme: dark)').matches;
}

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
    // false saat server dan render pertama klien; disamakan dengan tema nyata
    // setelah mount. aria-pressed jadi status yang terbaca pembaca layar.
    const [gelap, setGelap] = useState(false);

    useEffect(() => {
        setGelap(temaSekarang());
    }, []);

    function toggleTheme() {
        const jadiGelap = !temaSekarang();

        document.documentElement.dataset.theme = jadiGelap ? 'dark' : 'light';
        setGelap(jadiGelap);
    }

    return (
        <header className="nav" data-8b-section="navigation">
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
                    <button
                        type="button"
                        className="nav__theme"
                        aria-label="Ganti tema"
                        aria-pressed={gelap}
                        onClick={toggleTheme}
                    >
                        <Icon name="moon" className="nav__theme-icon nav__theme-icon--moon" />
                        <Icon name="sun" className="nav__theme-icon nav__theme-icon--sun" />
                    </button>

                    {/* Tujuan: bagian alur reservasi (#alur, dibuat di T12). Bukan tujuan palsu—lihat tabel jangkar di PROGRESS.md. */}
                    <Button href="#alur">Reservasi</Button>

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
                            <a href="#alur" onClick={tutupMenu}>
                                Reservasi
                            </a>
                        </nav>
                    </details>
                </div>
            </div>
        </header>
    );
}
