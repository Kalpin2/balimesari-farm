import { useEffect, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import Icon from '../../Components/Icon';
import useAdminShortcuts from '../../hooks/useAdminShortcuts';

const KATEGORI = [
    { key: 'pemesanan', id: 'trs-tab-pemesanan', label: 'Reservasi' },
    { key: 'jadwal', id: 'trs-tab-jadwal', label: 'Jadwal' },
    { key: 'paket', id: 'trs-tab-paket', label: 'Paket Wisata' },
    { key: 'tiket', id: 'trs-tab-tiket', label: 'E-Tiket' },
];

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatWaktu(iso) {
    if (!iso) return '-';
    const tahun = iso.slice(0, 4);
    const bulan = BULAN[Number(iso.slice(5, 7)) - 1];
    const hari = Number(iso.slice(8, 10));
    if (!bulan || Number.isNaN(hari)) return '-';
    const jam = iso.includes('T') ? `${iso.slice(11, 13)}.${iso.slice(14, 16)}` : '';
    return jam ? `${hari} ${bulan} ${tahun}, ${jam}` : `${hari} ${bulan} ${tahun}`;
}

function rupiah(n) {
    const num = Math.round(Number(n) || 0);
    return `Rp ${String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export default function TempatSampah({ trash = {} }) {
    const page = usePage();
    const flashSuccess = page?.props?.flash?.success;
    const errors = page?.props?.errors || {};

    const data = {
        pemesanan: Array.isArray(trash?.pemesanan) ? trash.pemesanan : [],
        jadwal: Array.isArray(trash?.jadwal) ? trash.jadwal : [],
        paket: Array.isArray(trash?.paket) ? trash.paket : [],
        tiket: Array.isArray(trash?.tiket) ? trash.tiket : [],
    };

    const [tab, setTab] = useState('pemesanan');
    const [kueri, setKueri] = useState('');
    const [busyKey, setBusyKey] = useState(null);
    const [confirmForce, setConfirmForce] = useState(null); // { type, id, label }
    const searchRef = useRef(null);

    useAdminShortcuts({ searchRef });

    useEffect(() => {
        if (!confirmForce) return undefined;
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && !busyKey) setConfirmForce(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [confirmForce, busyKey]);

    const totalItems = data.pemesanan.length + data.jadwal.length + data.paket.length + data.tiket.length;
    const rawRows = data[tab] || [];
    const q = kueri.trim().toLowerCase();
    const rows = q
        ? rawRows.filter((row) => [
            row.kode,
            row.pemesan,
            row.email,
            row.paket,
            row.nama_paket,
            row.deskripsi,
            row.nomor_tiket,
            row.tanggal,
            row.status,
        ].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)))
        : rawRows;
    const hasActiveFilter = q !== '' || tab !== 'pemesanan';
    const tabLabel = KATEGORI.find((k) => k.key === tab)?.label || 'Reservasi';

    function resetFilters() {
        setKueri('');
        setTab('pemesanan');
    }

    function restoreItem(type, id) {
        if (busyKey) return;
        router.visit(`/admin/tempat-sampah/${type}/${id}/restore`, {
            method: 'post',
            preserveScroll: true,
            onStart: () => setBusyKey(`restore-${type}-${id}`),
            onFinish: () => setBusyKey(null),
        });
    }

    function executeForceDelete() {
        if (!confirmForce || busyKey) return;
        const { type, id } = confirmForce;
        router.visit(`/admin/tempat-sampah/${type}/${id}/force`, {
            method: 'delete',
            preserveScroll: true,
            onStart: () => setBusyKey(`force-${type}-${id}`),
            onSuccess: () => setConfirmForce(null),
            onFinish: () => setBusyKey(null),
        });
    }

    return (
        <AdminLayout judul="Tempat Sampah">
            <div className="adm-page trs">
                <header className="adm-head">
                    <div className="adm-head__copy">
                        <h1 className="adm-head__title">Tempat Sampah</h1>
                        <p className="adm-head__sub">
                            Khusus Superadmin. Data yang dihapus dari panel pengelola tersimpan aman di sini — Anda bisa memulihkan kembali atau menghapus permanen.
                        </p>
                    </div>
                </header>

                <section className="adm-metrics adm-metrics--4" aria-label="Ringkasan Tempat Sampah">
                    <article className="adm-metric">
                        <span className="adm-metric__label">Total Di Sampah</span>
                        <p className="adm-metric__val">{totalItems}</p>
                        <span className="adm-metric__sub">Semua kategori</span>
                    </article>
                    <article className="adm-metric">
                        <span className="adm-metric__label">Reservasi</span>
                        <p className="adm-metric__val">{data.pemesanan.length}</p>
                        <span className="adm-metric__sub">Termasuk bayar &amp; tiket</span>
                    </article>
                    <article className="adm-metric">
                        <span className="adm-metric__label">Jadwal</span>
                        <p className="adm-metric__val">{data.jadwal.length}</p>
                        <span className="adm-metric__sub">Sesi yang ditutup</span>
                    </article>
                    <article className="adm-metric">
                        <span className="adm-metric__label">Paket Wisata</span>
                        <p className="adm-metric__val">{data.paket.length}</p>
                        <span className="adm-metric__sub">{data.tiket.length} e-tiket</span>
                    </article>
                </section>

                {flashSuccess ? (
                    <p className="ui-flash" role="status">
                        <Icon name="check" size={16} />
                        {flashSuccess}
                    </p>
                ) : null}

                {errors.trash ? (
                    <p className="ui-flash ui-flash--error" role="alert">
                        <Icon name="alert" size={16} />
                        {errors.trash}
                    </p>
                ) : null}

                <div className="adm-toolbar">
                    <div className="adm-toolbar__tabs">
                        <div className="pby__tabs" role="tablist" aria-label="Kategori Tempat Sampah">
                            {KATEGORI.map((k) => (
                                <button
                                    key={k.key}
                                    type="button"
                                    role="tab"
                                    id={k.id}
                                    className={`pby__tab${tab === k.key ? ' pby__tab--on' : ''}`}
                                    aria-selected={tab === k.key}
                                    onClick={() => setTab(k.key)}
                                >
                                    {k.label}
                                    <span className="pby__tab-n">{data[k.key].length}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="adm-toolbar__controls">
                        <div className="adm-toolbar__search">
                            <label htmlFor="trs-search" className="sr-only">
                                Cari data di Tempat Sampah
                            </label>
                            <div className="adm-search-wrap">
                                <Icon name="search" size={15} className="adm-search-wrap__ico" />
                                <input
                                    ref={searchRef}
                                    id="trs-search"
                                    type="search"
                                    className="adm-search-wrap__input"
                                    value={kueri}
                                    onChange={(e) => setKueri(e.target.value)}
                                    placeholder="Cari kode booking, nama, email, paket, atau tanggal..."
                                    autoComplete="off"
                                />
                                <span className="adm-search-wrap__end">
                                    {kueri ? (
                                        <button
                                            type="button"
                                            className="adm-search-clear"
                                            aria-label="Hapus kata pencarian"
                                            onClick={() => {
                                                setKueri('');
                                                searchRef.current?.focus();
                                            }}
                                        >
                                            <Icon name="close" size={13} />
                                        </button>
                                    ) : (
                                        <kbd className="adm-kbd" aria-hidden="true">/</kbd>
                                    )}
                                </span>
                            </div>
                        </div>
                        <p className="adm-toolbar__count" aria-live="polite">
                            <span className="adm-mono">{rows.length}</span> dari <span className="adm-mono">{rawRows.length}</span> data
                        </p>
                    </div>

                    {hasActiveFilter ? (
                        <div className="adm-filter-chips" aria-label="Filter aktif">
                            {tab !== 'pemesanan' ? (
                                <span className="adm-chip">
                                    <span className="adm-chip__label">Kategori:</span>
                                    <span>{tabLabel}</span>
                                    <button
                                        type="button"
                                        className="adm-chip__x"
                                        aria-label="Kembali ke kategori Reservasi"
                                        onClick={() => setTab('pemesanan')}
                                    >
                                        <Icon name="close" size={12} />
                                    </button>
                                </span>
                            ) : null}
                            {kueri.trim() ? (
                                <span className="adm-chip">
                                    <span className="adm-chip__label">Pencarian:</span>
                                    <span>{kueri.trim()}</span>
                                    <button
                                        type="button"
                                        className="adm-chip__x"
                                        aria-label="Hapus filter pencarian"
                                        onClick={() => setKueri('')}
                                    >
                                        <Icon name="close" size={12} />
                                    </button>
                                </span>
                            ) : null}
                            <button type="button" className="adm-chip-reset" onClick={resetFilters}>
                                Reset filter
                            </button>
                        </div>
                    ) : null}
                </div>

                <div className="adm-card adm-card--flush">
                    {rows.length === 0 ? (
                        <div className="ui-empty" role="status">
                            <span className="ui-empty__icon" aria-hidden="true">
                                <Icon name="trash" size={18} />
                            </span>
                            <p className="ui-empty__text">Tidak ada data di kategori ini.</p>
                        </div>
                    ) : (
                        <div className="pby__scroll" tabIndex={0} role="region" aria-label={`Daftar ${tab} di Tempat Sampah`}>
                            <table className="trs__table">
                                <thead>
                                    {tab === 'pemesanan' ? (
                                        <tr>
                                            <th scope="col">KODE</th>
                                            <th scope="col">PEMESAN</th>
                                            <th scope="col">PAKET &amp; JADWAL</th>
                                            <th scope="col" className="num">TOTAL</th>
                                            <th scope="col">DIHAPUS</th>
                                            <th scope="col">AKSI</th>
                                        </tr>
                                    ) : tab === 'jadwal' ? (
                                        <tr>
                                            <th scope="col">PAKET</th>
                                            <th scope="col">TANGGAL</th>
                                            <th scope="col">JAM</th>
                                            <th scope="col" className="num">KUOTA</th>
                                            <th scope="col">DIHAPUS</th>
                                            <th scope="col">AKSI</th>
                                        </tr>
                                    ) : tab === 'paket' ? (
                                        <tr>
                                            <th scope="col">NAMA PAKET</th>
                                            <th scope="col">DESKRIPSI</th>
                                            <th scope="col" className="num">HARGA</th>
                                            <th scope="col">DIHAPUS</th>
                                            <th scope="col">AKSI</th>
                                        </tr>
                                    ) : (
                                        <tr>
                                            <th scope="col">KODE</th>
                                            <th scope="col">PEMESAN</th>
                                            <th scope="col">PAKET</th>
                                            <th scope="col">STATUS</th>
                                            <th scope="col">DIHAPUS</th>
                                            <th scope="col">AKSI</th>
                                        </tr>
                                    )}
                                </thead>
                                <tbody>
                                    {tab === 'pemesanan' ? rows.map((row) => (
                                        <tr key={row.id}>
                                            <td><strong>{row.kode}</strong></td>
                                            <td>{row.pemesan}<span className="dsh__catatan">{row.email}</span></td>
                                            <td>{row.paket}{row.tanggal ? ` · ${row.tanggal} (${row.jam})` : ''}</td>
                                            <td className="num">{rupiah(row.total_biaya)}</td>
                                            <td>{formatWaktu(row.deleted_at)}</td>
                                            <td>
                                                <div className="pkt__row-aksi">
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        disabled={Boolean(busyKey)}
                                                        onClick={() => restoreItem('pemesanan', row.id)}
                                                    >
                                                        Pulihkan
                                                    </Button>
                                                    <Button
                                                        variant="danger"
                                                        size="sm"
                                                        disabled={Boolean(busyKey)}
                                                        onClick={() => setConfirmForce({ type: 'pemesanan', id: row.id, label: `reservasi ${row.kode}` })}
                                                    >
                                                        Hapus Permanen
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    )) : tab === 'jadwal' ? rows.map((row) => (
                                        <tr key={row.id}>
                                            <td><strong>{row.paket}</strong></td>
                                            <td>{row.tanggal}</td>
                                            <td>{row.jam_mulai}–{row.jam_selesai}</td>
                                            <td className="num">{row.sisa_kuota}/{row.kuota}</td>
                                            <td>{formatWaktu(row.deleted_at)}</td>
                                            <td>
                                                <div className="pkt__row-aksi">
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        disabled={Boolean(busyKey)}
                                                        onClick={() => restoreItem('jadwal', row.id)}
                                                    >
                                                        Pulihkan
                                                    </Button>
                                                    <Button
                                                        variant="danger"
                                                        size="sm"
                                                        disabled={Boolean(busyKey)}
                                                        onClick={() => setConfirmForce({ type: 'jadwal', id: row.id, label: `jadwal ${row.tanggal} (${row.jam_mulai})` })}
                                                    >
                                                        Hapus Permanen
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    )) : tab === 'paket' ? rows.map((row) => (
                                        <tr key={row.id}>
                                            <td><strong>{row.nama_paket}</strong></td>
                                            <td>{row.deskripsi || '-'}</td>
                                            <td className="num">{rupiah(row.harga)}</td>
                                            <td>{formatWaktu(row.deleted_at)}</td>
                                            <td>
                                                <div className="pkt__row-aksi">
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        disabled={Boolean(busyKey)}
                                                        onClick={() => restoreItem('paket', row.id)}
                                                    >
                                                        Pulihkan
                                                    </Button>
                                                    <Button
                                                        variant="danger"
                                                        size="sm"
                                                        disabled={Boolean(busyKey)}
                                                        onClick={() => setConfirmForce({ type: 'paket', id: row.id, label: `paket ${row.nama_paket}` })}
                                                    >
                                                        Hapus Permanen
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    )) : rows.map((row) => (
                                        <tr key={row.id}>
                                            <td><strong>{row.kode !== '-' ? row.kode : row.nomor_tiket}</strong></td>
                                            <td>{row.pemesan}</td>
                                            <td>{row.paket}</td>
                                            <td>
                                                <span className={`trs-badge trs-badge--${String(row.status || '').toLowerCase()}`}>
                                                    {String(row.status || '').toUpperCase()}
                                                </span>
                                            </td>
                                            <td>{formatWaktu(row.deleted_at)}</td>
                                            <td>
                                                <div className="pkt__row-aksi">
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        disabled={Boolean(busyKey)}
                                                        onClick={() => restoreItem('tiket', row.id)}
                                                    >
                                                        Pulihkan
                                                    </Button>
                                                    <Button
                                                        variant="danger"
                                                        size="sm"
                                                        disabled={Boolean(busyKey)}
                                                        onClick={() => setConfirmForce({ type: 'tiket', id: row.id, label: `e-tiket ${row.nomor_tiket}` })}
                                                    >
                                                        Hapus Permanen
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {confirmForce ? (
                    <div
                        className="pby__modal-backdrop"
                        role="presentation"
                        onClick={() => !busyKey && setConfirmForce(null)}
                    >
                        <div
                            className="pby__modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="trs-force-title"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h2 id="trs-force-title" className="pby__modal-title">
                                Hapus permanen {confirmForce.label}?
                            </h2>
                            <p className="pby__modal-desc">
                                Tindakan ini <strong>tidak dapat dibatalkan</strong>. Data akan dihapus permanen dari sistem penyimpanan Bali Mesari Farm.
                            </p>
                            <div className="pby__aksi">
                                <Button
                                    type="button"
                                    variant="danger"
                                    disabled={Boolean(busyKey)}
                                    onClick={executeForceDelete}
                                >
                                    {busyKey ? 'Menghapus...' : 'Ya, Hapus Permanen'}
                                </Button>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={Boolean(busyKey)}
                                    onClick={() => setConfirmForce(null)}
                                >
                                    Batal
                                </Button>
                            </div>
                        </div>
                    </div>
                ) : null}
            </div>
        </AdminLayout>
    );
}
