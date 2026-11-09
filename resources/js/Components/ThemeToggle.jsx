import { useEffect, useState } from 'react';
import Icon from './Icon';

/*
 * Pengalih tema bersama (dipisah dari Navigation di H02 supaya panel admin bisa
 * memakai tombol yang sama tanpa menyalin logika).
 *
 * Menulis data-theme di <html>. Pilihan TIDAK disimpan (localStorage dilarang) →
 * kembali ke setelan sistem setelah refresh. Status tema dibaca setelah mount
 * supaya render server dan klien identik (tidak ada peringatan hidrasi).
 */
export function temaSekarang() {
    const root = document.documentElement;

    return root.dataset.theme
        ? root.dataset.theme === 'dark'
        : window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export default function ThemeToggle({ className = 'nav__theme' }) {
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
        <button
            type="button"
            className={className}
            aria-label="Ganti tema"
            aria-pressed={gelap}
            onClick={toggleTheme}
        >
            <Icon name="moon" className="nav__theme-icon nav__theme-icon--moon" />
            <Icon name="sun" className="nav__theme-icon nav__theme-icon--sun" />
        </button>
    );
}