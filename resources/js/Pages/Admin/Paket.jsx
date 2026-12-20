import { useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import FormField from '../../Components/FormField';
import Icon from '../../Components/Icon';
import { PAKET } from '../../mock/paket';

const KOSONG = { nama_paket: '', deskripsi: '', harga: '', status_aktif: true };
const isi = (paket = {}) => ({
    nama_paket: paket.nama_paket || '',
    deskripsi: paket.deskripsi || '',
    harga: paket.harga > 0 ? String(paket.harga) : '',
    status_aktif: paket.status_aktif !== false,
});

export default function Paket({ paketList }) {
    const page = usePage();
    const errors = page?.props?.errors || {};
    const flashSuccess = page?.props?.flash?.success;
    const isSuperadmin = page?.props?.auth?.admin?.role === 'superadmin';
    const isLive = Array.isArray(paketList);
    const items = isLive ? paketList : PAKET;

    const dialog = useRef(null);
    const [form, setForm] = useState(KOSONG);
    const [editId, setEditId] = useState(null);
    const [nama, setNama] = useState('');
    const [saving, setSaving] = useState(false);

    const ubah = (field) => (e) => setForm((lama) => ({ ...lama, [field]: e.target.value }));

    function buka(paket) {
        setEditId(paket?.id_paket ?? null);
        setNama(paket?.nama_paket || '');
        setForm(isi(paket));
        dialog.current?.showModal();
    }

    function simpan(e) {
        e.preventDefault();
        if (!isLive || saving) return;

        const url = editId ? `/admin/paket/${editId}` : '/admin/paket';
        const method = editId ? 'put' : 'post';

        router.visit(url, {
            method,
            data: {
                nama_paket: form.nama_paket,
                deskripsi: form.deskripsi,
                harga: form.harga === '' ? 0 : Number(form.harga),
                status_aktif: form.status_aktif,
            },
            preserveScroll: true,
            onStart: () => setSaving(true),
            onSuccess: () => dialog.current?.close(),
            onFinish: () => setSaving(false),
        });
    }

    function hapus(paket) {
        if (!isLive || saving) return;
        if (typeof window !== 'undefined' && !window.confirm(`Hapus paket "${paket.nama_paket}"?`)) {
            return;
        }

        router.visit(`/admin/paket/${paket.id_paket}`, {
            method: 'delete',
            preserveScroll: true,
            onStart: () => setSaving(true),
            onFinish: () => setSaving(false),
        });
    }

    const aktifCount = items.filter((p) => p.status_aktif).length;
    const nonaktifCount = items.length - aktifCount;
    const hargaTerendah = items
        .map((p) => Number(p.harga || 0))
        .filter((n) => n > 0)
        .sort((a, b) => a - b)[0] || 0;

    return (
        <AdminLayout judul="Paket wisata">
            <div className="adm-page">
                <header className="adm-head">
                    <div className="adm-head__copy">
                        <h1 className="adm-head__title">Paket wisata</h1>
                        <p className="adm-head__sub">
                            {isLive
                                ? 'Kelola paket wisata aktif, deskripsi, dan tarif resmi Bali Mesari Farm.'
                                : 'Daftar contoh paket wisata.'}
                        </p>
                    </div>
                    <div className="adm-head__actions">
                        {(!isLive || isSuperadmin) ? (
                            <Button variant="primary" onClick={() => buka()}>Tambah paket</Button>
                        ) : (
                            <span className="adm-readonly-note">
                                <Icon name="info" size={14} />
                                Mode lihat saja (khusus Superadmin)
                            </span>
                        )}
                    </div>
                </header>

                <section className="adm-metrics adm-metrics--3" aria-label="Ringkasan paket wisata">
                    <article className="adm-metric">
                        <span className="adm-metric__label">Total Paket</span>
                        <p className="adm-metric__val">{items.length}</p>
                        <span className="adm-metric__sub">Katalog agrowisata</span>
                    </article>
                    <article className="adm-metric">
                        <span className="adm-metric__label">Paket Aktif</span>
                        <p className="adm-metric__val">{aktifCount}</p>
                        <span className="adm-metric__sub">{nonaktifCount} nonaktif</span>
                    </article>
                    <article className="adm-metric">
                        <span className="adm-metric__label">Mulai Dari</span>
                        <p className="adm-metric__val">
                            {hargaTerendah > 0 ? `Rp ${Math.round(hargaTerendah).toLocaleString('id-ID')}` : '—'}
                        </p>
                        <span className="adm-metric__sub">Tarif per orang</span>
                    </article>
                </section>

            {isLive && flashSuccess ? (
                <p className="ui-flash" role="status">
                    <Icon name="check" size={16} />
                    {flashSuccess}
                </p>
            ) : null}
            {isLive && errors.paket ? (
                <p className="ui-flash ui-flash--error" role="alert">
                    <Icon name="alert" size={16} />
                    {errors.paket}
                </p>
            ) : null}

                <div className="adm-card adm-card--flush">
                    <div className="pkt__scroll" role="region" aria-label="Daftar paket wisata" tabIndex={0}>
                <table className="pkt__table">
                    <caption className="sr-only">
                        {isLive ? 'Daftar paket wisata Bali Mesari Farm' : 'Daftar paket wisata [CONTOH]'}
                    </caption>
                    <thead>
                        <tr>
                            <th scope="col">Nama paket</th>
                            <th scope="col">Deskripsi</th>
                            <th scope="col" className="num">Harga</th>
                            <th scope="col">Status</th>
                            <th scope="col">Aksi</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="td-empty">
                                    <div className="ui-empty">
                                        <span className="ui-empty__icon" aria-hidden="true">
                                            <Icon name="ticket" size={18} />
                                        </span>
                                        <p className="ui-empty__text">
                                            {isLive ? 'Belum ada paket wisata tersimpan.' : 'Belum ada paket pada contoh ini.'}
                                        </p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            items.map((paket) => (
                                <tr key={paket.id_paket}>
                                    <td><strong>{paket.nama_paket}</strong></td>
                                    <td>{paket.deskripsi}</td>
                                    <td className="num">
                                        {Number(paket.harga) > 0
                                            ? `Rp ${Number(paket.harga).toLocaleString('id-ID')}`
                                            : 'Harga menyusul'}
                                    </td>
                                    <td>
                                        <span className={`pkt__status${paket.status_aktif ? ' pkt__status--aktif' : ' pkt__status--off'}`}>
                                            <Icon name={paket.status_aktif ? 'check' : 'close'} size={14} />
                                            {paket.status_aktif ? 'Aktif' : 'Nonaktif'}
                                        </span>
                                    </td>
                                    <td>
                                        <div className="pkt__row-aksi">
                                            {(!isLive || isSuperadmin) ? (
                                                <>
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        aria-label={`Ubah paket ${paket.nama_paket}`}
                                                        onClick={() => buka(paket)}
                                                    >
                                                        Ubah
                                                    </Button>
                                                    {isLive ? (
                                                        <Button
                                                            variant="danger"
                                                            size="sm"
                                                            disabled={saving}
                                                            aria-label={`Hapus paket ${paket.nama_paket}`}
                                                            onClick={() => hapus(paket)}
                                                        >
                                                            Hapus
                                                        </Button>
                                                    ) : null}
                                                </>
                                            ) : (
                                                <span className="adm-readonly-note">Khusus Superadmin</span>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
                    </div>
                </div>

                {!isLive ? <p className="adm__note">Contoh status: Aktif · Nonaktif [CONTOH]</p> : null}
            </div>

            <dialog
                className="pkt__dialog"
                ref={dialog}
                aria-labelledby="pkt-jdl"
                onCancel={(e) => {
                    if (saving) e.preventDefault();
                }}
                onClose={() => { setForm(KOSONG); setEditId(null); setNama(''); }}
            >
                <h2 id="pkt-jdl">{nama ? `Ubah paket — ${nama}` : 'Tambah paket'}</h2>
                <form className="pkt__form" onSubmit={simpan}>
                    <FormField
                        id="pkt-nama"
                        label="Nama paket"
                        required
                        autoFocus
                        value={form.nama_paket}
                        onChange={ubah('nama_paket')}
                        error={errors.nama_paket}
                    />
                    <FormField
                        id="pkt-deskripsi"
                        label="Deskripsi"
                        as="textarea"
                        value={form.deskripsi}
                        onChange={ubah('deskripsi')}
                        error={errors.deskripsi}
                    />
                    <FormField
                        id="pkt-harga"
                        label="Harga"
                        inputMode="numeric"
                        hint="Kosongkan bila belum ditetapkan"
                        value={form.harga}
                        onChange={ubah('harga')}
                        error={errors.harga}
                    />
                    <FormField
                        id="pkt-status"
                        label="Status"
                        as="select"
                        value={String(form.status_aktif)}
                        onChange={(e) => setForm((lama) => ({ ...lama, status_aktif: e.target.value === 'true' }))}
                        error={errors.status_aktif}
                    >
                        <option value="true">Aktif</option>
                        <option value="false">Nonaktif</option>
                    </FormField>
                    <div className="pkt__actions">
                        <Button variant="ghost" onClick={() => dialog.current?.close()}>Batal</Button>
                        {isLive ? (
                            <Button type="submit" disabled={saving}>
                                {saving ? 'Menyimpan...' : 'Simpan'}
                            </Button>
                        ) : (
                            <Button disabled>Simpan — Segera hadir</Button>
                        )}
                    </div>
                </form>
            </dialog>
        </AdminLayout>
    );
}
