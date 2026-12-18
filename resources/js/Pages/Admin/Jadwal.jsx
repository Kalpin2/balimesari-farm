import { useMemo, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import FormField from '../../Components/FormField';
import Icon from '../../Components/Icon';
import JADWAL from '../../mock/jadwal';
import PAKET from '../../mock/paket';

/*
 * H06 + B02 — Kelola Jadwal.
 * Mendukung Bulk Schedule Generator (idempoten), tutup sesi per tanggal aman,
 * tambah/ubah satuan, tampilan terkelompok per tanggal (accordion + paginasi),
 * serta filter klik dari kalender mini.
 */
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_OPSI = [
    { id: 1, label: 'Sen' },
    { id: 2, label: 'Sel' },
    { id: 3, label: 'Rab' },
    { id: 4, label: 'Kam' },
    { id: 5, label: 'Jum' },
    { id: 6, label: 'Sab' },
    { id: 0, label: 'Min' },
];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const SESI_PRESET = {
    Pagi: { key: 'pagi', mulai: '08:00', selesai: '10:00', label: 'Pagi (08.00–10.00)' },
    Siang: { key: 'siang', mulai: '13:00', selesai: '15:00', label: 'Siang (13.00–15.00)' },
    Sore: { key: 'sore', mulai: '16:00', selesai: '18:00', label: 'Sore (16.00–18.00)' },
};

const DATES_PER_PAGE = 7;

export function labelSesi(jam) {
    const h = Number(String(jam).slice(0, 2));
    return h < 12 ? 'Pagi' : h <= 16 ? 'Siang' : 'Sore';
}

export function statusSesi(sisa) {
    return sisa === 0 ? 'PENUH' : 'TERSEDIA';
}

function namaPaketDari(id, daftarPaket) {
    const p = daftarPaket.find((x) => Number(x.id_paket) === Number(id));
    return p ? p.nama_paket : '[ISI]';
}

export function saringSesi(daftar, bulan, paket) {
    return daftar.filter((g) => g.tanggal.slice(0, 7) === bulan && (paket === 'semua' || String(g.id_paket) === paket));
}

function labelBulan(ym) {
    const [t, b] = ym.split('-');
    return `${BULAN[Number(b) - 1]} ${t}`;
}

function labelTanggalPanjang(iso) {
    const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}`;
}

function defaultIsoDate(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function hitungBulanAwal(sesiList) {
    const bulanAda = [...new Set(sesiList.map((s) => s.bulan))];
    if (bulanAda.length === 0) {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }
    const hitung = bulanAda.map((b) => [b, sesiList.filter((s) => s.bulan === b).length]);
    return hitung.sort((a, b) => b[1] - a[1])[0][0];
}

export default function Jadwal({ paketList, jadwalList }) {
    const page = usePage();
    const errors = page?.props?.errors || {};
    const flashSuccess = page?.props?.flash?.success;
    const bmf = page?.props?.bmf;
    const isLive = Array.isArray(paketList) && Array.isArray(jadwalList);

    const sumberPaket = isLive ? paketList : PAKET;
    const sumberJadwal = isLive ? jadwalList : JADWAL;

    const sesiList = useMemo(
        () => sumberJadwal.map((g) => ({
            ...g,
            bulan: String(g.tanggal).slice(0, 7),
            sesi: labelSesi(g.jam_mulai),
            paket: g.nama_paket || namaPaketDari(g.id_paket, sumberPaket),
            terisi: g.terisi ?? (Number(g.kuota) - Number(g.sisa_kuota)),
        })),
        [sumberJadwal, sumberPaket],
    );

    const bulanAda = useMemo(() => {
        const list = [...new Set(sesiList.map((s) => s.bulan))].sort();
        if (list.length > 0) return list;
        return [hitungBulanAwal(sesiList)];
    }, [sesiList]);

    const [bulan, setBulan] = useState(() => hitungBulanAwal(sesiList));
    const [paket, setPaket] = useState('semua');
    const [filterTanggal, setFilterTanggal] = useState('');
    const [halaman, setHalaman] = useState(1);

    // Single session form state
    const [buka, setBuka] = useState(false);
    const [editId, setEditId] = useState(null);
    const [formTanggal, setFormTanggal] = useState('');
    const [formSesi, setFormSesi] = useState('Pagi');
    const [formJamMulai, setFormJamMulai] = useState('08:00');
    const [formJamSelesai, setFormJamSelesai] = useState('10:00');
    const [formPaket, setFormPaket] = useState(() => String(sumberPaket[0]?.id_paket || ''));
    const [formKuota, setFormKuota] = useState('15');

    // Bulk generator form state
    const [bukaBulk, setBukaBulk] = useState(false);
    const [bulkMulai, setBulkMulai] = useState(() => defaultIsoDate(1));
    const [bulkSelesai, setBulkSelesai] = useState(() => defaultIsoDate(14));
    const [bulkHari, setBulkHari] = useState([0, 1, 2, 3, 4, 5, 6]);
    const [bulkPaketIds, setBulkPaketIds] = useState(() =>
        sumberPaket.filter((p) => p.status_aktif !== false).map((p) => Number(p.id_paket))
    );
    const [bulkSesi, setBulkSesi] = useState(['pagi', 'siang']);
    const [bulkKuota, setBulkKuota] = useState('15');
    const [saving, setSaving] = useState(false);

    const hasilBulan = saringSesi(sesiList, bulan, paket);
    const hasil = filterTanggal
        ? hasilBulan.filter((s) => String(s.tanggal).slice(0, 10) === filterTanggal)
        : hasilBulan;

    // Group filtered sessions chronologically by date
    const grupTanggal = useMemo(() => {
        const map = new Map();
        const sorted = [...hasil].sort(
            (a, b) => String(a.tanggal).localeCompare(String(b.tanggal)) || String(a.jam_mulai).localeCompare(String(b.jam_mulai))
        );
        for (const s of sorted) {
            const key = String(s.tanggal).slice(0, 10);
            if (!map.has(key)) {
                map.set(key, { tanggal: key, items: [], totalTerisi: 0, totalKuota: 0 });
            }
            const g = map.get(key);
            g.items.push(s);
            g.totalTerisi += Number(s.terisi || 0);
            g.totalKuota += Number(s.kuota || 0);
        }
        return Array.from(map.values());
    }, [hasil]);

    const totalHalaman = Math.max(1, Math.ceil(grupTanggal.length / DATES_PER_PAGE));
    const halamanAman = Math.min(halaman, totalHalaman);
    const grupHalaman = grupTanggal.slice((halamanAman - 1) * DATES_PER_PAGE, halamanAman * DATES_PER_PAGE);

    const namaBulan = labelBulan(bulan);
    const paketAktif = paket === 'semua' ? null : namaPaketDari(Number(paket), sumberPaket);
    const hariAda = [...new Set(hasilBulan.map((s) => Number(s.tanggal.slice(8, 10))))];
    const jumlahHari = new Date(Number(bulan.slice(0, 4)), Number(bulan.slice(5, 7)), 0).getDate();
    const judulKalender = `Kalender ${BULAN[Number(bulan.slice(5, 7)) - 1]}`;

    function pilihPresetSesi(namaSesi) {
        setFormSesi(namaSesi);
        const preset = SESI_PRESET[namaSesi];
        if (preset) {
            setFormJamMulai(preset.mulai);
            setFormJamSelesai(preset.selesai);
        }
    }

    function bukaTambah() {
        setBukaBulk(false);
        if (buka && editId === null) {
            setBuka(false);
            return;
        }
        setEditId(null);
        setFormTanggal(filterTanggal || defaultIsoDate(1));
        setFormSesi('Pagi');
        setFormJamMulai('08:00');
        setFormJamSelesai('10:00');
        setFormPaket(String(sumberPaket[0]?.id_paket || ''));
        setFormKuota('15');
        setBuka(true);
    }

    function toggleBulk() {
        setBuka(false);
        setEditId(null);
        setBukaBulk((prev) => !prev);
    }

    function bukaEdit(row) {
        setBukaBulk(false);
        setEditId(row.id_jadwal);
        setFormTanggal(String(row.tanggal).slice(0, 10));
        setFormSesi(labelSesi(row.jam_mulai));
        setFormJamMulai(String(row.jam_mulai).slice(0, 5));
        setFormJamSelesai(String(row.jam_selesai).slice(0, 5));
        setFormPaket(String(row.id_paket));
        setFormKuota(String(row.kuota));
        setBuka(true);
    }

    function toggleArrayValue(list, setter, val) {
        setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
    }

    function simpanBulk(e) {
        e.preventDefault();
        if (!isLive || saving) return;

        router.visit('/admin/jadwal/bulk', {
            method: 'post',
            data: {
                tanggal_mulai: bulkMulai,
                tanggal_selesai: bulkSelesai,
                hari: bulkHari,
                paket_ids: bulkPaketIds,
                sesi: bulkSesi,
                kuota: Number(bulkKuota),
            },
            preserveScroll: true,
            onStart: () => setSaving(true),
            onSuccess: () => {
                setBukaBulk(false);
                if (bulkMulai) {
                    setBulan(bulkMulai.slice(0, 7));
                    setFilterTanggal('');
                    setHalaman(1);
                }
            },
            onFinish: () => setSaving(false),
        });
    }

    function simpanSesi(e) {
        e.preventDefault();
        if (!isLive || saving) return;

        const url = editId ? `/admin/jadwal/${editId}` : '/admin/jadwal';
        const method = editId ? 'put' : 'post';

        router.visit(url, {
            method,
            data: {
                id_paket: Number(formPaket),
                tanggal: formTanggal,
                jam_mulai: formJamMulai,
                jam_selesai: formJamSelesai,
                kuota: Number(formKuota),
            },
            preserveScroll: true,
            onStart: () => setSaving(true),
            onSuccess: () => {
                setBuka(false);
                setEditId(null);
                if (formTanggal) {
                    setBulan(formTanggal.slice(0, 7));
                }
            },
            onFinish: () => setSaving(false),
        });
    }

    function hapusSesi(row) {
        if (!isLive || saving) return;
        if (typeof window !== 'undefined' && !window.confirm(`Hapus sesi ${row.paket} pada ${row.tanggal} (${row.jam_mulai})?`)) {
            return;
        }

        router.visit(`/admin/jadwal/${row.id_jadwal}`, {
            method: 'delete',
            preserveScroll: true,
            onStart: () => setSaving(true),
            onFinish: () => setSaving(false),
        });
    }

    function tutupTanggal(tanggal) {
        if (!isLive || saving) return;
        if (
            typeof window !== 'undefined'
            && !window.confirm(
                `Tutup tanggal ${labelTanggalPanjang(tanggal)}? Semua sesi kosong pada tanggal ini akan dihapus, sementara sesi yang sudah memiliki pemesanan tetap aman.`
            )
        ) {
            return;
        }

        router.visit('/admin/jadwal/tutup-tanggal', {
            method: 'delete',
            data: { tanggal },
            preserveScroll: true,
            onStart: () => setSaving(true),
            onFinish: () => setSaving(false),
        });
    }

    function klikTanggalKalender(hariAngka) {
        const iso = `${bulan}-${String(hariAngka).padStart(2, '0')}`;
        setFilterTanggal((prev) => (prev === iso ? '' : iso));
        setHalaman(1);
    }

    return <AdminLayout judul="Jadwal & kuota">
        <h1 className="adm__h1">Jadwal &amp; kuota</h1>
        <p className="jdwa__sub">Generate jadwal massal, kelola kuota sesi, dan tutup tanggal libur</p>
        {!isLive ? (
            <p className="jdwa__note">[CONTOH] Sesi dan kuota di bawah data dummy — belum terhubung ke basis data.</p>
        ) : flashSuccess ? (
            <p className="ui-flash" role="status">
                <Icon name="check" size={16} />
                {flashSuccess}
            </p>
        ) : null}

        {isLive && (errors.jadwal || errors.tanggal_mulai || errors.tanggal_selesai || errors.paket_ids || errors.sesi) ? (
            <p className="ui-flash ui-flash--error" role="alert">
                <Icon name="alert" size={16} />
                {errors.jadwal || errors.tanggal_mulai || errors.tanggal_selesai || errors.paket_ids || errors.sesi}
            </p>
        ) : null}

        <div className="jdwa__bar">
            <label htmlFor="jdwa-bulan" className="alr__sr">Bulan</label>
            <select
                id="jdwa-bulan"
                className="jdwa__select"
                value={bulan}
                onChange={(e) => {
                    setBulan(e.target.value);
                    setFilterTanggal('');
                    setHalaman(1);
                }}
            >
                {bulanAda.map((b) => <option key={b} value={b}>{labelBulan(b)}</option>)}
            </select>
            <label htmlFor="jdwa-paket" className="alr__sr">Paket</label>
            <select
                id="jdwa-paket"
                className="jdwa__select"
                value={paket}
                onChange={(e) => {
                    setPaket(e.target.value);
                    setHalaman(1);
                }}
            >
                <option value="semua">Semua paket</option>
                {sumberPaket.map((p) => <option key={p.id_paket} value={p.id_paket}>{p.nama_paket}</option>)}
            </select>
            <Button
                variant="primary"
                className="jdwa__btn"
                onClick={toggleBulk}
                aria-expanded={bukaBulk}
                aria-controls="jdwa-bulk-form"
            >
                + Generate Massal
            </Button>
            <Button
                variant="secondary"
                className="jdwa__btn"
                onClick={bukaTambah}
                aria-expanded={buka}
                aria-controls="jdwa-form"
            >
                + Tambah 1 Sesi
            </Button>
        </div>

        {/* Form Bulk Schedule Generator */}
        <form id="jdwa-bulk-form" className="jdwa__form jdwa__bulk" hidden={!bukaBulk} onSubmit={simpanBulk}>
            <h2 className="jdwa__label">Generate Jadwal Massal (Idempoten)</h2>
            <p className="jdwa__hint">
                Sesi yang sudah ada akan dilewati otomatis sehingga sisa kuota pesanan yang masuk tetap aman.
            </p>
            <div className="jdwa__grid">
                <FormField
                    id="jdwa-bulk-mulai"
                    label="Tanggal mulai"
                    type="date"
                    name="tanggal_mulai"
                    required
                    value={bulkMulai}
                    onChange={(e) => setBulkMulai(e.target.value)}
                    error={errors.tanggal_mulai}
                />
                <FormField
                    id="jdwa-bulk-selesai"
                    label="Tanggal selesai"
                    type="date"
                    name="tanggal_selesai"
                    required
                    value={bulkSelesai}
                    onChange={(e) => setBulkSelesai(e.target.value)}
                    error={errors.tanggal_selesai}
                />
                <FormField
                    id="jdwa-bulk-kuota"
                    label="Kuota per sesi"
                    type="number"
                    name="kuota"
                    min="1"
                    max="500"
                    required
                    value={bulkKuota}
                    onChange={(e) => setBulkKuota(e.target.value)}
                    error={errors.kuota}
                />
            </div>

            <div className="jdwa__bulk-group">
                <div className="jdwa__bulk-head">
                    <span className="ui-field__label">Filter hari</span>
                    <div className="jdwa__preset-btns">
                        <button type="button" className="jdwa__chip-btn" onClick={() => setBulkHari([0, 1, 2, 3, 4, 5, 6])}>Semua hari</button>
                        <button type="button" className="jdwa__chip-btn" onClick={() => setBulkHari([1, 2, 3, 4, 5])}>Weekday</button>
                        <button type="button" className="jdwa__chip-btn" onClick={() => setBulkHari([0, 6])}>Weekend</button>
                    </div>
                </div>
                <div className="jdwa__checks">
                    {HARI_OPSI.map((h) => (
                        <label key={h.id} className="jdwa__check">
                            <input
                                type="checkbox"
                                checked={bulkHari.includes(h.id)}
                                onChange={() => toggleArrayValue(bulkHari, setBulkHari, h.id)}
                            />
                            <span>{h.label}</span>
                        </label>
                    ))}
                </div>
            </div>

            <div className="jdwa__bulk-group">
                <span className="ui-field__label">Paket wisata</span>
                <div className="jdwa__checks">
                    {sumberPaket.map((p) => {
                        const pid = Number(p.id_paket);
                        return (
                            <label key={pid} className="jdwa__check">
                                <input
                                    type="checkbox"
                                    checked={bulkPaketIds.includes(pid)}
                                    onChange={() => toggleArrayValue(bulkPaketIds, setBulkPaketIds, pid)}
                                />
                                <span>{p.nama_paket}</span>
                            </label>
                        );
                    })}
                </div>
            </div>

            <div className="jdwa__bulk-group">
                <span className="ui-field__label">Sesi harian</span>
                <div className="jdwa__checks">
                    {Object.values(SESI_PRESET).map((s) => (
                        <label key={s.key} className="jdwa__check">
                            <input
                                type="checkbox"
                                checked={bulkSesi.includes(s.key)}
                                onChange={() => toggleArrayValue(bulkSesi, setBulkSesi, s.key)}
                            />
                            <span>{s.label}</span>
                        </label>
                    ))}
                </div>
            </div>

            <div className="jdwa__form-aksi">
                <Button type="submit" disabled={!isLive || saving || bulkPaketIds.length === 0 || bulkSesi.length === 0}>
                    {saving ? 'Men-generate...' : 'Generate Jadwal Massal'}
                </Button>
                <Button variant="ghost" type="button" onClick={() => setBukaBulk(false)}>
                    Batal
                </Button>
            </div>
        </form>

        {/* Form Tambah / Edit Satuan */}
        <form id="jdwa-form" className="jdwa__form" hidden={!buka} onSubmit={simpanSesi}>
            <h2 className="jdwa__label">{editId ? 'Ubah Sesi Jadwal' : 'Tambah 1 Sesi Jadwal'}</h2>
            <div className="jdwa__grid">
                <FormField
                    id="jdwa-form-tanggal"
                    label="Tanggal"
                    type="date"
                    name="tanggal"
                    value={formTanggal}
                    onChange={(e) => setFormTanggal(e.target.value)}
                    error={errors.tanggal}
                />
                <FormField
                    id="jdwa-form-sesi"
                    label="Sesi"
                    as="select"
                    name="sesi"
                    value={formSesi}
                    onChange={(e) => pilihPresetSesi(e.target.value)}
                >
                    <option value="Pagi">Pagi</option><option value="Siang">Siang</option><option value="Sore">Sore</option>
                </FormField>
                <FormField
                    id="jdwa-form-paket"
                    label="Paket"
                    as="select"
                    name="id_paket"
                    value={formPaket}
                    onChange={(e) => setFormPaket(e.target.value)}
                    error={errors.id_paket}
                >
                    {sumberPaket.map((p) => <option key={p.id_paket} value={p.id_paket}>{p.nama_paket}</option>)}
                </FormField>
                <FormField
                    id="jdwa-form-kuota"
                    label="Kuota"
                    type="number"
                    name="kuota"
                    min="1"
                    value={formKuota}
                    onChange={(e) => setFormKuota(e.target.value)}
                    error={errors.kuota}
                />
                {isLive ? (
                    <>
                        <FormField
                            id="jdwa-form-mulai"
                            label="Jam mulai"
                            type="time"
                            name="jam_mulai"
                            value={formJamMulai}
                            onChange={(e) => setFormJamMulai(e.target.value)}
                            error={errors.jam_mulai}
                        />
                        <FormField
                            id="jdwa-form-selesai"
                            label="Jam selesai"
                            type="time"
                            name="jam_selesai"
                            value={formJamSelesai}
                            onChange={(e) => setFormJamSelesai(e.target.value)}
                            error={errors.jam_selesai}
                        />
                    </>
                ) : null}
            </div>
            {isLive ? (
                <div className="jdwa__form-aksi">
                    <Button type="submit" disabled={saving}>
                        {saving ? 'Menyimpan...' : (editId ? 'Simpan perubahan' : 'Simpan sesi')}
                    </Button>
                    <Button variant="ghost" type="button" onClick={() => { setBuka(false); setEditId(null); }}>
                        Batal
                    </Button>
                </div>
            ) : (
                <>
                    <Button disabled aria-disabled="true">Simpan sesi</Button>
                    <p className="jdwa__hint">Mode prototipe — sesi belum tersimpan.</p>
                </>
            )}
        </form>

        <div className="jdwa__list-head">
            <div>
                <h2 className="jdwa__label">
                    Sesi {namaBulan}{paketAktif ? ` · ${paketAktif}` : ''}{filterTanggal ? ` · ${labelTanggalPanjang(filterTanggal)}` : ''}
                </h2>
                <p className="jdwa__count" aria-live="polite">
                    Menampilkan {hasil.length} sesi dalam {grupTanggal.length} tanggal (halaman {halamanAman} dari {totalHalaman}).
                </p>
            </div>
            {filterTanggal ? (
                <Button variant="secondary" size="sm" type="button" onClick={() => { setFilterTanggal(''); setHalaman(1); }}>
                    Tampilkan semua tanggal
                </Button>
            ) : null}
        </div>

        {/* Daftar Sesi Terkelompok per Tanggal (Accordion + Paginasi) */}
        {grupHalaman.length === 0 ? (
            <div className="ui-empty">
                <span className="ui-empty__icon" aria-hidden="true">
                    <Icon name="calendar" size={18} />
                </span>
                <p className="ui-empty__text">Tidak ada sesi untuk filter ini. Pilih bulan/paket lain atau gunakan Generate Massal.</p>
            </div>
        ) : (
            <div className="jdwa__groups">
                {grupHalaman.map((grup, idx) => (
                    <details key={grup.tanggal} className="jdwa__group" open={idx < 2 || Boolean(filterTanggal)}>
                        <summary className="jdwa__group-head">
                            <span className="jdwa__group-date">{labelTanggalPanjang(grup.tanggal)}</span>
                            <span className="jdwa__group-meta">
                                {grup.items.length} sesi · Terisi {grup.totalTerisi}/{grup.totalKuota}
                            </span>
                        </summary>
                        <div className="jdwa__group-body">
                            {isLive ? (
                                <div className="jdwa__group-bar">
                                    <Button
                                        variant="danger"
                                        size="sm"
                                        type="button"
                                        disabled={saving}
                                        onClick={() => tutupTanggal(grup.tanggal)}
                                    >
                                        Tutup / Hapus Sesi Tanggal Ini
                                    </Button>
                                </div>
                            ) : null}
                            <div className="jdwa__scroll" tabIndex={0} role="region" aria-label={`Tabel jadwal ${grup.tanggal}`}>
                                <table className={isLive ? 'jdwa__table jdwa__table--live' : 'jdwa__table'}>
                                    <thead>
                                        <tr>
                                            <th scope="col">SESI</th>
                                            <th scope="col">PAKET</th>
                                            <th scope="col" className="num">TERISI / KUOTA</th>
                                            <th scope="col">STATUS</th>
                                            {isLive ? <th scope="col">AKSI</th> : null}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {grup.items.map((s) => (
                                            <tr key={s.id_jadwal}>
                                                <td>{s.sesi} ({String(s.jam_mulai).slice(0, 5)}–{String(s.jam_selesai).slice(0, 5)})</td>
                                                <td>{s.paket}</td>
                                                <td className="num">{s.terisi}/{s.kuota}</td>
                                                <td>
                                                    <span className={`jdwa__badge jdwa__badge--${s.sisa_kuota === 0 ? 'penuh' : 'tersedia'}`}>
                                                        {statusSesi(s.sisa_kuota)}
                                                    </span>
                                                </td>
                                                {isLive ? (
                                                    <td>
                                                        <div className="jdwa__row-aksi">
                                                            <Button variant="secondary" size="sm" type="button" onClick={() => bukaEdit(s)}>
                                                                Ubah
                                                            </Button>
                                                            <Button variant="danger" size="sm" type="button" disabled={saving} onClick={() => hapusSesi(s)}>
                                                                Hapus
                                                            </Button>
                                                        </div>
                                                    </td>
                                                ) : null}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </details>
                ))}
            </div>
        )}

        {totalHalaman > 1 ? (
            <nav className="jdwa__pager" aria-label="Navigasi halaman tanggal">
                <Button
                    variant="secondary"
                    size="sm"
                    type="button"
                    disabled={halamanAman <= 1}
                    onClick={() => setHalaman((h) => Math.max(1, h - 1))}
                >
                    Sebelumnya
                </Button>
                <span className="jdwa__pager-info">
                    Halaman {halamanAman} dari {totalHalaman}
                </span>
                <Button
                    variant="secondary"
                    size="sm"
                    type="button"
                    disabled={halamanAman >= totalHalaman}
                    onClick={() => setHalaman((h) => Math.min(totalHalaman, h + 1))}
                >
                    Berikutnya
                </Button>
            </nav>
        ) : null}

        <div className="jdwa__cards">
            <section className="jdwa__card" aria-labelledby="jdwa-kalender">
                <h3 className="jdwa__card-title" id="jdwa-kalender">{judulKalender} (klik tanggal untuk filter)</h3>
                <ul className="jdwa__cal">
                    {Array.from({ length: jumlahHari }, (_, i) => i + 1).map((d) => {
                        const ada = hariAda.includes(d);
                        const iso = `${bulan}-${String(d).padStart(2, '0')}`;
                        const terpilih = filterTanggal === iso;
                        return ada ? (
                            <li key={d}>
                                <button
                                    type="button"
                                    className={`jdwa__cal-day jdwa__cal-day--on${terpilih ? ' jdwa__cal-day--selected' : ''}`}
                                    aria-pressed={terpilih}
                                    aria-label={`${d} ${BULAN[Number(bulan.slice(5, 7)) - 1]}, ada sesi`}
                                    onClick={() => klikTanggalKalender(d)}
                                >
                                    {d}
                                </button>
                            </li>
                        ) : (
                            <li key={d} className="jdwa__cal-day">{d}</li>
                        );
                    })}
                </ul>
            </section>

            <section className="jdwa__card" aria-labelledby="jdwa-aturan">
                <h3 className="jdwa__card-title" id="jdwa-aturan">Aturan kuota</h3>
                <dl className="jdwa__rule">
                    <div className="jdwa__rule-row">
                        <dt>Kuota per sesi</dt>
                        <dd>{bmf?.batas_kuota || (isLive ? '1–500 orang (sesuai sesi)' : '[ISI]')}</dd>
                    </div>
                    <div className="jdwa__rule-row">
                        <dt>Hari operasional</dt>
                        <dd>{bmf?.jam_buka || (isLive ? 'Sesuai jadwal aktif' : '[ISI]')}</dd>
                    </div>
                </dl>
                <p className="jdwa__rule-note">
                    Kuota tidak dapat diturunkan di bawah jumlah peserta terdaftar, dan sesi yang sudah memiliki pemesanan tidak akan terhapus saat Anda menutup tanggal.
                </p>
            </section>
        </div>

        <footer className="jdwa__foot">
            <span>Bali Mesari Farm · Panel Pengelola v1.0</span>
            <span>{isLive ? 'Terhubung ke basis data' : 'Data diperbarui [CONTOH] 12.40 WITA'}</span>
        </footer>
    </AdminLayout>;
}
