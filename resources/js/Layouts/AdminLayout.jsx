import '../../css/admin.css';
import { useEffect, useRef } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import SeoHead from '../Components/SeoHead';
import Icon from '../Components/Icon';
import Logo from '../Components/Logo';
import ThemeToggle from '../Components/ThemeToggle';
import { tutupMenu } from '../Components/Navigation';

const LOGO_SRC = '/images/logo/bmf.png';

const NAV_GROUPS = [
    {
        label: 'Ringkasan',
        items: [
            { label: 'Dashboard', href: '/admin/dashboard', icon: 'dashboard' },
        ],
    },
    {
        label: 'Operasional Harian',
        items: [
            { label: 'Pembayaran', href: '/admin/pembayaran', icon: 'credit-card', badgeKey: 'refundAttention' },
            { label: 'Tiket & Check-in', href: '/admin/tiket', icon: 'ticket' },
            { label: 'Pengunjung', href: '/admin/pengunjung', icon: 'user' },
        ],
    },
    {
        label: 'Katalog & Jadwal',
        items: [
            { label: 'Paket Wisata', href: '/admin/paket', icon: 'package' },
            { label: 'Jadwal & Kuota', href: '/admin/jadwal', icon: 'calendar' },
        ],
    },
    {
        label: 'Sistem',
        items: [
            { label: 'Laporan', href: '/admin/laporan', icon: 'chart' },
            { label: 'Tempat Sampah', href: '/admin/tempat-sampah', icon: 'trash', superadminOnly: true },
        ],
    },
];

function deriveAttentionCounts(props) {
    const stats = props?.stats;
    const tabCounts = props?.tabCounts;

    let refundAttention = 0;
    if (stats && typeof stats === 'object') {
        refundAttention =
            Number(stats.anomaliRefundManual || 0)
            + Number(stats.refundProcessing || 0)
            + Number(stats.pengajuanRefund || 0);
    } else if (tabCounts && typeof tabCounts === 'object') {
        refundAttention = Number(tabCounts.refund_requested || 0);
    }

    return {
        refundAttention: refundAttention > 0 ? refundAttention : 0,
    };
}

function MenuAdmin({ ariaLabel, onKlik }) {
    const page = usePage();
    const currentPath = String(page?.url || '').split('?')[0];
    const isSuperadmin = page?.props?.auth?.admin?.role === 'superadmin';
    const badges = deriveAttentionCounts(page?.props);

    return (
        <nav className="adm__nav" aria-label={ariaLabel}>
            {NAV_GROUPS.map((group) => {
                const items = group.items.filter((item) => !item.superadminOnly || isSuperadmin);
                if (items.length === 0) return null;

                return (
                    <div key={group.label} className="adm__nav-group">
                        <span className="adm__nav-heading">{group.label}</span>
                        <div className="adm__nav-list">
                            {items.map(({ label, href, icon, badgeKey }) => {
                                const isActive = currentPath === href || currentPath.startsWith(`${href}/`);
                                const count = badgeKey ? Number(badges[badgeKey] || 0) : 0;

                                return (
                                    <Link
                                        key={href}
                                        href={href}
                                        className={`adm__item${isActive ? ' adm__item--on' : ''}`}
                                        aria-current={isActive ? 'page' : undefined}
                                        onClick={onKlik}
                                    >
                                        <Icon name={icon} size={17} className="adm__item-ico" />
                                        <span className="adm__item-label">{label}</span>
                                        {count > 0 ? (
                                            <span
                                                className="adm__nav-count"
                                                aria-label={`${count} perlu tindakan`}
                                            >
                                                {count}
                                            </span>
                                        ) : null}
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                );
            })}
        </nav>
    );
}

export default function AdminLayout({ judul = 'Admin', isPrototype, children }) {
    const page = usePage();
    const menuRef = useRef(null);
    const admin = page?.props?.auth?.admin || null;
    const isSuperadmin = admin?.role === 'superadmin';
    const showProto = isPrototype ?? (page?.props?.bmf === undefined && !admin);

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
                    <div className="adm__side-top">
                        <Link className="adm__brand" href="/admin/dashboard">
                            <Logo src={LOGO_SRC} height={34} />
                            <span className="adm__brand-copy">
                                <span className="adm__brand-txt">Bali Mesari Farm</span>
                                <span className="adm__brand-sub">Panel Pengelola</span>
                            </span>
                        </Link>

                        <MenuAdmin ariaLabel="Navigasi admin" />
                    </div>

                    {admin ? (
                        <div className="adm__side-foot">
                            <div className="adm__user-chip">
                                <span className="adm__user-avatar" aria-hidden="true">
                                    {String(admin.nama || admin.username || 'A').trim().charAt(0).toUpperCase()}
                                </span>
                                <span className="adm__user-meta">
                                    <span className="adm__user-name">{admin.nama || admin.username}</span>
                                    <span className="adm__user-role">
                                        {isSuperadmin ? 'Superadmin' : 'Pengelola'}
                                    </span>
                                </span>
                            </div>
                        </div>
                    ) : null}
                </aside>

                <div className="adm__body">
                    <header className="adm__bar">
                        <div className="adm__bar-left">
                            <Link
                                className="adm__bar-brand"
                                href="/admin/dashboard"
                                aria-label="Bali Mesari Farm — Dashboard Admin"
                            >
                                <Logo src={LOGO_SRC} height={30} />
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
                                    <Icon name="menu" size={18} />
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
