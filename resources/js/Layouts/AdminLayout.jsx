import { Head, router } from '@inertiajs/react';
import Icon from '../Components/Icon';
import Logo from '../Components/Logo';
import ThemeToggle from '../Components/ThemeToggle';

/*
 * Layout admin (H02). Sidebar + header + menu mobile + pengalih tema + tombol keluar.
 *
 * Sengaja memakai <details>/<summary> untuk menu mobile — sama seperti navigasi
 * publik: tanpa state React, tanpa JS tambahan, dan otomatis bisa ditutup Escape.
 *
 * Butir menu yang halamannya belum ada (H04–H09) BUKAN tautan: ditulis sebagai
 * <span> berbadge "segera". Tautan ke halaman kosong akan terlihat seperti fitur
 * rusak, dan href="#" dilarang aturan.
 *
 * Tombol "Keluar" memang berfungsi (route logout sudah ada sejak tahap 1);
 * labelnya tidak dibuat-buat jadi "tampilan saja" karena POST-nya nyata.
 */
const MENU = [
    { label: 'Dashboard', href: '/admin/dashboard', icon: 'check' },
    { label: 'Paket', icon: 'ticket' },
    { label: 'Pengunjung', icon: 'user' },
    { label: 'Jadwal', icon: 'calendar' },
    { label: 'Tiket', icon: 'ticket' },
    { label: 'Pembayaran', icon: 'info' },
    { label: 'Laporan', icon: 'info' },
];

function MenuAdmin({ aktif }) {
    return (
        <nav className="adm__nav" aria-label="Navigasi admin">
            {MENU.map(({ label, href, icon }) =>
                href ? (
                    <a
                        key={label}
                        href={href}
                        className="adm__item adm__item--on"
                        aria-current="page"
                    >
                        <Icon name={icon} size={18} />
                        {label}
                    </a>
                ) : (
                    <span key={label} className="adm__item adm__item--soon">
                        <Icon name={icon} size={18} />
                        {label}
                        <span className="adm__badge">segera</span>
                    </span>
                ),
            )}
        </nav>
    );
}

export default function AdminLayout({ judul = 'Admin', children }) {
    return (
        <>
            <Head title={`${judul} — Admin`} />

            <div className="adm" data-8b-section="admin">
                <aside className="adm__side">
                    <a className="adm__brand" href="/admin/dashboard">
                        <Logo height={36} />
                        <span className="adm__brand-txt">Bali Mesari Farm</span>
                    </a>

                    <MenuAdmin />
                </aside>

                <div className="adm__body">
                    <header className="adm__bar">
                        <h2 className="adm__judul">{judul}</h2>

                        <div className="adm__bar-actions">
                            <ThemeToggle />

                            <details className="adm__menu">
                                <summary aria-label="Buka menu admin">
                                    <Icon name="menu" />
                                </summary>
                                <MenuAdmin />
                            </details>

                            <button
                                type="button"
                                className="adm__out"
                                onClick={() => router.post('/admin/logout')}
                            >
                                Keluar
                            </button>
                        </div>
                    </header>

                    <p className="adm__proto" role="note">
                        <strong>Mode prototipe</strong> — tampilan saja, belum ada data yang tersimpan.
                    </p>

                    <main className="adm__main" id="main">
                        {children}
                    </main>
                </div>
            </div>
        </>
    );
}