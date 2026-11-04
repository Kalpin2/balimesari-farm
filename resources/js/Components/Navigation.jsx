import Button from './Button';
import Icon from './Icon';

/*
 * Navigasi (T5). Tanpa animasi, tanpa tautan admin.
 * Menu mobile memakai <details>/<summary> bawaan HTML (tanpa state React).
 * Pengalih tema: satu-satunya JavaScript di sini — menulis data-theme di <html>.
 * Pilihan tema TIDAK disimpan (localStorage dilarang), jadi kembali ke setelan
 * sistem setelah refresh. Ikon matahari/bulan dipilih lewat CSS, bukan state.
 */
const LINKS = [
    ['#paket', 'Paket'],
    ['#jadwal', 'Jadwal'],
    ['#alur', 'Alur'],
    ['#faq', 'FAQ'],
    ['#cek-status', 'Cek Reservasi'],
];

function toggleTheme() {
    const root = document.documentElement;
    const isDark = root.dataset.theme
        ? root.dataset.theme === 'dark'
        : window.matchMedia('(prefers-color-scheme: dark)').matches;

    root.dataset.theme = isDark ? 'light' : 'dark';
}

export default function Navigation() {
    return (
        <header className="nav" data-8b-section="navigation">
            <div className="nav__inner">
                <a href="#main" className="nav__brand">
                    Bali Mesari Farm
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
                        aria-label="Ganti mode terang/gelap"
                        onClick={toggleTheme}
                    >
                        <Icon name="moon" className="nav__theme-icon nav__theme-icon--moon" />
                        <Icon name="sun" className="nav__theme-icon nav__theme-icon--sun" />
                    </button>

                    {/* Tujuan: bagian alur reservasi (#alur, dibuat di T12). Bukan tujuan palsu—lihat tabel jangkar di PROGRESS.md. */}
                    <Button href="#alur">Reservasi</Button>

                    <details className="nav__menu">
                        <summary aria-label="Buka menu">
                            <Icon name="menu" />
                        </summary>
                        <nav className="nav__mobile" aria-label="Navigasi seluler">
                            {LINKS.map(([href, label]) => (
                                <a href={href} key={href}>
                                    {label}
                                </a>
                            ))}
                            <a href="#alur">Reservasi</a>
                        </nav>
                    </details>
                </div>
            </div>
        </header>
    );
}
