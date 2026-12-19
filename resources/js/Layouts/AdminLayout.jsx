import '../../css/admin.css';
import { useEffect, useRef } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import SeoHead from '../Components/SeoHead';
import Icon from '../Components/Icon';
import Logo from '../Components/Logo';
import ThemeToggle from '../Components/ThemeToggle';
import { tutupMenu } from '../Components/Navigation';

/*
 * Layout admin (H02). Sidebar + header + menu ringkas (ponsel) + pengalih tema + tombol keluar.
 *
 * Menu: satu daftar, dua tempat. >=1024px terlihat di sidebar (sticky), di bawah
 * 1024px sidebar hanya menampilkan merek dan menu pindah ke <details> di header.
 * Tidak pernah keduanya tampil bersamaan, jadi tidak ada dua landmark bernama sama.
 *
 * Escape ditangani `tutupMenu` yang sama dengan navigasi publik — <details> TIDAK
 * menutup sendiri dengan Escape (itu perilaku <dialog>).
 *
 * Butir menu yang halamannya belum ada (H06–H09: Jadwal, Tiket, Pembayaran,
 * Laporan) BUKAN tautan: <span> berbadge
 * "segera". Tautan ke halaman kosong terlihat seperti fitur rusak, dan href="#"
 * dilarang aturan.
 *
 * Tombol "Keluar" berfungsi sungguhan (route logout tahap 1) — satu-satunya POST
 * di tahap UI, disetujui pemilik.
 */
const LOGO_SRC = '/images/logo/bmf.png';

const MENU = [
    { label: 'Dashboard', href: '/admin/dashboard', icon: 'dashboard' },
    { label: 'Paket', href: '/admin/paket', icon: 'package' },
    { label: 'Jadwal', href: '/admin/jadwal', icon: 'calendar' },
    { label: 'Reservasi & Pembayaran', href: '/admin/pembayaran', icon: 'credit-card' },
    { label: 'Tiket', href: '/admin/tiket', icon: 'ticket' },
    { label: 'Laporan', href: '/admin/laporan', icon: 'chart' },
    { label: 'Tempat Sampah', href: '/admin/tempat-sampah', icon: 'trash', superadminOnly: true },
];

function MenuAdmin({ ariaLabel, onKlik }) {
    const page = usePage();
    const currentPath = String(page?.url || '').split('?')[0];
    const isSuperadmin = page?.props?.auth?.admin?.role === 'superadmin';
    const items = MENU.filter((item) => !item.superadminOnly || isSuperadmin);

    return (
        <nav className="adm__nav" aria-label={ariaLabel}>
            {items.map(({ label, href, icon }) =>
                href ? (
                    <Link
                        key={label}
                        href={href}
                        className={`adm__item${currentPath === href ? ' adm__item--on' : ''}`}
                        aria-current={currentPath === href ? 'page' : undefined}
                        onClick={onKlik}
                    >
                        <Icon name={icon} size={18} />
                        {label}
                    </Link>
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

export default function AdminLayout({ judul = 'Admin', isPrototype, children }) {
    const page = usePage();
    const menuRef = useRef(null);
    const showProto = isPrototype ?? (page?.props?.bmf === undefined && !page?.props?.auth?.admin);

    useEffect(() => {
        if (typeof document === 'undefined') return undefined;

        const onOutsideClick = (event) => {
            const details = menuRef.current;
            if (details?.hasAttribute('open') && !details.contains(event.target)) {
                details.removeAttribute('open');
            }
        };

        document.addEventListener('click', onOutsideClick);
        return () => document.removeEventListener('click', onOutsideClick);
    }, []);

    return (
        <>
            <SeoHead title={`${judul} — Admin`} preferPropTitle />

            <div className="adm" data-8b-section="admin">
                <aside className="adm__side">
                    <Link className="adm__brand" href="/admin/dashboard">
                        <Logo src={LOGO_SRC} height={38} />
                        <span className="adm__brand-copy">
                            <span className="adm__brand-txt">Bali Mesari Farm</span>
                            <span className="adm__brand-sub">Panel Pengelola</span>
                        </span>
                    </Link>

                    <MenuAdmin ariaLabel="Navigasi admin" />
                </aside>

                <div className="adm__body">
                    <header className="adm__bar">
                        <div className="adm__bar-left">
                            <Link
                                className="adm__bar-brand"
                                href="/admin/dashboard"
                                aria-label="Bali Mesari Farm — Dashboard Admin"
                            >
                                <Logo src={LOGO_SRC} height={32} />
                            </Link>
                            <p className="adm__crumb" aria-label="Lokasi halaman">
                                <span className="adm__crumb-root">Panel Pengelola</span>
                                <span className="adm__crumb-sep" aria-hidden="true">/</span>
                                <span className="adm__crumb-cur">{judul}</span>
                            </p>
                        </div>

                        <div className="adm__bar-actions">
                            <ThemeToggle />

                            <details
                                ref={menuRef}
                                className="adm__menu"
                                onKeyDown={(e) => {
                                    if (e.key === 'Escape') tutupMenu(e);
                                }}
                            >
                                <summary aria-label="Buka menu admin">
                                    <Icon name="menu" />
                                </summary>
                                <MenuAdmin ariaLabel="Navigasi admin ringkas" onKlik={tutupMenu} />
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

                    {showProto ? (
                        <p className="adm__proto" role="note">
                            <strong>Mode prototipe</strong> — tampilan saja, belum ada data yang tersimpan.
                        </p>
                    ) : null}

                    <main className="adm__main" id="main">
                        {children}
                    </main>
                </div>
            </div>
        </>
    );
}
