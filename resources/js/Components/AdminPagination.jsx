import { Link } from '@inertiajs/react';

function toRelative(url) {
    if (!url) return null;
    try {
        const parsed = new URL(url, window.location.origin);
        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
        return url;
    }
}

export default function AdminPagination({ pagination }) {
    if (!pagination || Number(pagination.last_page) <= 1) {
        return null;
    }

    const current = Number(pagination.current_page) || 1;
    const last = Number(pagination.last_page) || 1;
    const total = Number(pagination.total) || 0;
    const prevHref = toRelative(pagination.prev_page_url);
    const nextHref = toRelative(pagination.next_page_url);

    return (
        <nav
            aria-label="Navigasi halaman tabel"
            style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
                marginTop: '16px',
                paddingTop: '12px',
                borderTop: '1px solid var(--border-subtle)',
            }}
        >
            <span style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}>
                Halaman {current} dari {last} · Total {total.toLocaleString('id-ID')} data
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
                {prevHref ? (
                    <Link href={prevHref} preserveScroll className="ui-btn ui-btn--secondary ui-btn--sm">
                        Sebelumnya
                    </Link>
                ) : (
                    <button type="button" disabled className="ui-btn ui-btn--secondary ui-btn--sm" aria-disabled="true">
                        Sebelumnya
                    </button>
                )}
                {nextHref ? (
                    <Link href={nextHref} preserveScroll className="ui-btn ui-btn--secondary ui-btn--sm">
                        Berikutnya
                    </Link>
                ) : (
                    <button type="button" disabled className="ui-btn ui-btn--secondary ui-btn--sm" aria-disabled="true">
                        Berikutnya
                    </button>
                )}
            </div>
        </nav>
    );
}
