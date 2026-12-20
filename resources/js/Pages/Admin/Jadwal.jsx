import { useEffect, useMemo, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import AdminPagination from '../../Components/AdminPagination';
import Button from '../../Components/Button';
import FormField from '../../Components/FormField';
import Icon from '../../Components/Icon';
import JADWAL from '../../mock/jadwal';
import PAKET from '../../mock/paket';

/*
 * H06 + B02 — Kelola Jadwal (Calendar-First Operational Hub).
 * Pola UX: Kalender bulanan interaktif sebagai pusat kendali utama (Sen–Min)
 * dengan indikator status kuota per tanggal + panel detail sesi harian di samping
 * + modal Generate Jadwal Massal (idempoten).
 */
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_HEADER = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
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

export function labelSesi(jam) {
    const h = Number(String(jam).slice(0, 2));
    return h < 12 ? 'Pagi' : h <= 16 ? 'Siang' : 'Sore';
}

export function statusSesi(sisa) {
    return sisa === 0 ? 'PENUH' : 'TERSEDIA';
}

function namaPaketDari(id, daftarPaket) {
    const p = daftarPaket.find((x) => Number(x.id_paket) === Number(id));
    return p ? p.nama_paket : '-';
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
    return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

function defaultIsoDate(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    try {
        return new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Makassar',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).format(d);
    } catch {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
}

function shiftMonth(ym, delta) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function hitungBulanAwal(sesiList) {
    const todayIso = defaultIsoDate(0);
    const upcoming = sesiList
        .filter((s) => String(s.tanggal).slice(0, 10) >= todayIso)
        .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));
    if (upcoming.length > 0) return upcoming[0].bulan;
    const bulanAda = [...new Set(sesiList.map((s) => s.bulan))].sort();
    if (bulanAda.length > 0) return bulanAda[bulanAda.length - 1];
    return todayIso.slice(0, 7);
}

function dayStatusClass(items) {
    if (!items || items.length === 0) return 'empty';
    const totalKuota = items.reduce((acc, s) => acc + Number(s.kuota || 0), 0);
    const totalSisa = items.reduce((acc, s) => acc + Number(s.sisa_kuota || 0), 0);
    if (totalSisa === 0) return 'full';
    const ratioTerisi = totalKuota > 0 ? (totalKuota - totalSisa) / totalKuota : 0;
    if (ratioTerisi >= 0.7) return 'almost';
    return 'avail';
}

export default function Jadwal({ paketList, jadwalList, bulanAktif, pagination }) {
    const page = usePage();
    const errors = page?.props?.errors || {};
    const flashSuccess = page?.props?.flash?.success;
    const flashError = page?.props?.flash?.error;
    const isSuperadmin = page?.props?.auth?.admin?.role === 'superadmin';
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

    const [bulan, setBulan] = useState(() => (isLive && bulanAktif ? bulanAktif : hitungBulanAwal(sesiList)));
    const [paket, setPaket] = useState('semua');

    useEffect(() => {
        if (isLive && bulanAktif && bulanAktif !== bulan) {
            setBulan(bulanAktif);
        }
    }, [isLive, bulanAktif]);

    function gantiBulan(delta) {
        const nextBulan = shiftMonth(bulan, delta);
        setBulan(nextBulan);
        setBukaFormSatuan(false);
        setEditId(null);
        if (isLive) {
            router.get(
                '/admin/jadwal',
                { bulan: nextBulan },
                { preserveScroll: true, preserveState: true, only: ['jadwalList', 'bulanAktif', 'pagination'], replace: true }
            );
        }
    }

    const hasilBulan = useMemo(() => saringSesi(sesiList, bulan, paket), [sesiList, bulan, paket]);

    const sesiByDate = useMemo(() => {
        const map = new Map();
        const sorted = [...hasilBulan].sort((a, b) => String(a.jam_mulai).localeCompare(String(b.jam_mulai)));
        for (const s of sorted) {
            const key = String(s.tanggal).slice(0, 10);
            if (!map.has(key)) map.set(key, []);
            map.get(key).push(s);
        }
        return map;
    }, [hasilBulan]);

    const defaultSelectedDate = useMemo(() => {
        const todayIso = defaultIsoDate(0);
        const datesInMonth = Array.from(sesiByDate.keys()).sort();
        const nextUpcoming = datesInMonth.find((d) => d >= todayIso);
        return nextUpcoming || datesInMonth[0] || `${bulan}-01`;
    }, [sesiByDate, bulan]);

    const [selectedDate, setSelectedDate] = useState(() => defaultSelectedDate);
    const activeDate = selectedDate.startsWith(bulan) ? selectedDate : defaultSelectedDate;
    const sesiHariAktif = sesiByDate.get(activeDate) || [];

    // Single session form state (inline inside Day Detail Panel)
    const [bukaFormSatuan, setBukaFormSatuan] = useState(false);
    const [editId, setEditId] = useState(null);
    const [formTanggal, setFormTanggal] = useState('');
    const [formSesi, setFormSesi] = useState('Pagi');
    const [formJamMulai, setFormJamMulai] = useState('08:00');
    const [formJamSelesai, setFormJamSelesai] = useState('10:00');
    const [formPaket, setFormPaket] = useState(() => String(sumberPaket[0]?.id_paket || ''));
    const [formKuota, setFormKuota] = useState('15');

    // Bulk generator modal state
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

    useEffect(() => {
        if (!bukaBulk) return undefined;
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && !saving) {
                setBukaBulk(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [bukaBulk, saving]);

    // Calendar grid geometry (Monday = 0 .. Sunday = 6)
    const [tahunNum, bulanNum] = bulan.split('-').map(Number);
    const jumlahHari = new Date(tahunNum, bulanNum, 0).getDate();
    const firstDayJs = new Date(tahunNum, bulanNum - 1, 1).getDay(); // 0=Sun..6=Sat
    const leadingBlanks = (firstDayJs + 6) % 7; // Monday-first offset

    const todayIso = defaultIsoDate(0);
    const totalKuotaHari = sesiHariAktif.reduce((acc, s) => acc + Number(s.kuota || 0), 0);
    const totalTerisiHari = sesiHariAktif.reduce((acc, s) => acc + Number(s.terisi || 0), 0);
    const pctTerisiHari = totalKuotaHari > 0 ? Math.round((totalTerisiHari / totalKuotaHari) * 100) : 0;

    function pilihPresetSesi(namaSesi) {
        setFormSesi(namaSesi);
        const preset = SESI_PRESET[namaSesi];
        if (preset) {
            setFormJamMulai(preset.mulai);
            setFormJamSelesai(preset.selesai);
        }
    }

    function bukaTambahUntukTanggal(tgl) {
        setEditId(null);
        setFormTanggal(tgl);
        setFormSesi('Pagi');
        setFormJamMulai('08:00');
        setFormJamSelesai('10:00');
        setFormPaket(paket !== 'semua' ? paket : String(sumberPaket[0]?.id_paket || ''));
        setFormKuota('15');
        setBukaFormSatuan(true);
    }

    function bukaEdit(row) {
        setEditId(row.id_jadwal);
        setFormTanggal(String(row.tanggal).slice(0, 10));
        setFormSesi(labelSesi(row.jam_mulai));
        setFormJamMulai(String(row.jam_mulai).slice(0, 5));
        setFormJamSelesai(String(row.jam_selesai).slice(0, 5));
        setFormPaket(String(row.id_paket));
        setFormKuota(String(row.kuota));
        setBukaFormSatuan(true);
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
                    const targetBulan = bulkMulai.slice(0, 7);
                    setBulan(targetBulan);
                    setSelectedDate(bulkMulai);
                    router.get('/admin/jadwal', { bulan: targetBulan }, { preserveScroll: true, preserveState: true, only: ['jadwalList', 'bulanAktif', 'pagination'], replace: true });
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
                setBukaFormSatuan(false);
                setEditId(null);
                if (formTanggal) {
                    const targetBulan = formTanggal.slice(0, 7);
                    setBulan(targetBulan);
                    setSelectedDate(formTanggal);
                    if (targetBulan !== bulan) {
                        router.get('/admin/jadwal', { bulan: targetBulan }, { preserveScroll: true, preserveState: true, only: ['jadwalList', 'bulanAktif', 'pagination'], replace: true });
                    }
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

    return (
        <AdminLayout judul="Jadwal & Kuota">
            <div className="jdw-hub">
                <header className="adm-head">
                    <div className="adm-head__copy">
                        <h1 className="adm-head__title">Jadwal &amp; Kuota</h1>
                        <p className="adm-head__sub">
                            Pilih tanggal pada kalender untuk melihat, mengubah, atau menutup sesi kunjungan.
                        </p>
                    </div>
                    <div className="adm-head__actions">
                        <label htmlFor="jdwa-paket" className="alr__sr">Filter paket</label>
                        <select
                            id="jdwa-paket"
                            className="jdwa__select"
                            value={paket}
                            onChange={(e) => setPaket(e.target.value)}
                        >
                            <option value="semua">Semua paket</option>
                            {sumberPaket.map((p) => (
                                <option key={p.id_paket} value={p.id_paket}>{p.nama_paket}</option>
                            ))}
                        </select>
                        <Button variant="primary" type="button" onClick={() => setBukaBulk(true)}>
                            Buat Massal
                        </Button>
                    </div>
                </header>

                {flashSuccess ? (
                    <p className="ui-flash" role="status">
                        <Icon name="check" size={16} />
                        {flashSuccess}
                    </p>
                ) : null}

                {flashError ? (
                    <p className="ui-flash ui-flash--error" role="alert">
                        <Icon name="alert" size={16} />
                        {flashError}
                    </p>
                ) : null}

                {isLive && (errors.jadwal || errors.tanggal || errors.jam_mulai || errors.kuota || errors.tanggal_mulai || errors.tanggal_selesai || errors.paket_ids || errors.sesi) ? (
                    <p className="ui-flash ui-flash--error" role="alert">
                        <Icon name="alert" size={16} />
                        {errors.jadwal || errors.tanggal || errors.jam_mulai || errors.kuota || errors.tanggal_mulai || errors.tanggal_selesai || errors.paket_ids || errors.sesi}
                    </p>
                ) : null}

                {/* Workspace 2 Kolom: Kalender Bulanan (Kiri) + Detail Sesi Tanggal Terpilih (Kanan) */}
                <div className="jdw-hub__grid">
                    <section className="jdw-cal-card" aria-labelledby="jdw-cal-title">
                        <div className="jdw-cal-card__bar">
                            <button
                                type="button"
                                className="jdw-cal-nav"
                                aria-label="Bulan sebelumnya"
                                onClick={() => gantiBulan(-1)}
                            >
                                ‹
                            </button>
                            <h2 id="jdw-cal-title" className="jdw-cal-card__month">
                                {labelBulan(bulan)}
                            </h2>
                            <button
                                type="button"
                                className="jdw-cal-nav"
                                aria-label="Bulan berikutnya"
                                onClick={() => gantiBulan(1)}
                            >
                                ›
                            </button>
                        </div>

                        <div className="jdw-cal__weekdays" aria-hidden="true">
                            {HARI_HEADER.map((h) => (
                                <span key={h} className="jdw-cal__weekday">{h}</span>
                            ))}
                        </div>

                        <div className="jdw-cal__grid" role="grid" aria-label={`Kalender ${labelBulan(bulan)}`}>
                            {Array.from({ length: leadingBlanks }, (_, i) => (
                                <span key={`blank-${i}`} className="jdw-cal__blank" aria-hidden="true" />
                            ))}

                            {Array.from({ length: jumlahHari }, (_, i) => {
                                const dayNum = i + 1;
                                const iso = `${bulan}-${String(dayNum).padStart(2, '0')}`;
                                const items = sesiByDate.get(iso) || [];
                                const state = dayStatusClass(items);
                                const isSelected = iso === activeDate;
                                const isToday = iso === todayIso;
                                const totalSisa = items.reduce((acc, s) => acc + Number(s.sisa_kuota || 0), 0);

                                return (
                                    <button
                                        key={iso}
                                        type="button"
                                        className={`jdw-cal__cell jdw-cal__cell--${state}${isSelected ? ' jdw-cal__cell--selected' : ''}${isToday ? ' jdw-cal__cell--today' : ''}`}
                                        aria-pressed={isSelected}
                                        aria-label={`${dayNum} ${BULAN_PENDEK[bulanNum - 1]}, ${items.length} sesi, sisa ${totalSisa} kuota`}
                                        onClick={() => {
                                            setSelectedDate(iso);
                                            setBukaFormSatuan(false);
                                            setEditId(null);
                                        }}
                                    >
                                        <span className="jdw-cal__num">{dayNum}</span>
                                        <span className="jdw-cal__indicators">
                                            <i className="jdw-cal__quota-dot" aria-hidden="true" />
                                            <span className="jdw-cal__quota-txt">
                                                {items.length > 0
                                                    ? (totalSisa > 0 ? `${items.length}s · ${totalSisa}` : 'Penuh')
                                                    : 'Libur'}
                                            </span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="jdw-cal__legend" aria-label="Keterangan warna kalender">
                            <span><i className="jdw-dot jdw-dot--avail" /> Tersedia</span>
                            <span><i className="jdw-dot jdw-dot--almost" /> Hampir penuh</span>
                            <span><i className="jdw-dot jdw-dot--full" /> Penuh</span>
                            <span><i className="jdw-dot jdw-dot--empty" /> Libur / Kosong</span>
                        </div>
                    </section>

                    <aside className="jdw-detail-card" aria-labelledby="jdw-detail-title">
                        <div className="jdw-detail-card__head">
                            <div>
                                <p className="jdwa__label">Detail tanggal terpilih</p>
                                <h2 id="jdw-detail-title" className="jdw-detail-card__date">
                                    {labelTanggalPanjang(activeDate)}
                                </h2>
                            </div>
                            <span className="jdw-detail-card__pill">
                                {sesiHariAktif.length} sesi
                            </span>
                        </div>

                        {sesiHariAktif.length > 0 ? (
                            <div className="jdw-detail-card__occ">
                                <div className="jdw-detail-card__occ-row">
                                    <span>Keterisian kuota hari ini</span>
                                    <strong>{totalTerisiHari} / {totalKuotaHari} orang ({pctTerisiHari}%)</strong>
                                </div>
                                <div className="jdw-bar" aria-hidden="true">
                                    <span
                                        className={`jdw-bar__fill${pctTerisiHari >= 100 ? ' jdw-bar__fill--full' : pctTerisiHari >= 70 ? ' jdw-bar__fill--warn' : ''}`}
                                        style={{ width: `${pctTerisiHari}%` }}
                                    />
                                </div>
                            </div>
                        ) : null}

                        {isLive ? (
                            <div className="jdw-detail-card__actions">
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    type="button"
                                    onClick={() => bukaTambahUntukTanggal(activeDate)}
                                >
                                    Tambah Sesi
                                </Button>
                                {sesiHariAktif.length > 0 && isSuperadmin ? (
                                    <Button
                                        variant="danger"
                                        size="sm"
                                        type="button"
                                        disabled={saving}
                                        onClick={() => tutupTanggal(activeDate)}
                                    >
                                        Tutup Tanggal Ini
                                    </Button>
                                ) : null}
                            </div>
                        ) : null}

                        {bukaFormSatuan ? (
                            <form className="jdw-inline-form" onSubmit={simpanSesi}>
                                <h3 className="jdwa__label">
                                    {editId ? 'Ubah Sesi' : `Tambah Sesi · ${activeDate}`}
                                </h3>
                                <div className="jdw-inline-form__grid">
                                    <FormField
                                        id="jdwa-form-paket"
                                        label="Paket"
                                        as="select"
                                        name="id_paket"
                                        value={formPaket}
                                        onChange={(e) => setFormPaket(e.target.value)}
                                        error={errors.id_paket}
                                    >
                                        {sumberPaket.map((p) => (
                                            <option key={p.id_paket} value={p.id_paket}>{p.nama_paket}</option>
                                        ))}
                                    </FormField>
                                    <FormField
                                        id="jdwa-form-sesi"
                                        label="Preset sesi"
                                        as="select"
                                        name="sesi"
                                        value={formSesi}
                                        onChange={(e) => pilihPresetSesi(e.target.value)}
                                    >
                                        <option value="Pagi">Pagi (08.00–10.00)</option>
                                        <option value="Siang">Siang (13.00–15.00)</option>
                                        <option value="Sore">Sore (16.00–18.00)</option>
                                    </FormField>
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
                                </div>
                                <div className="jdwa__form-aksi">
                                    <Button type="submit" size="sm" disabled={saving}>
                                        {saving ? 'Menyimpan...' : (editId ? 'Simpan Perubahan' : 'Simpan Sesi')}
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        type="button"
                                        onClick={() => {
                                            setBukaFormSatuan(false);
                                            setEditId(null);
                                        }}
                                    >
                                        Batal
                                    </Button>
                                </div>
                            </form>
                        ) : null}

                        {sesiHariAktif.length === 0 ? (
                            <div className="ui-empty">
                                <span className="ui-empty__icon" aria-hidden="true">
                                    <Icon name="calendar" size={18} />
                                </span>
                                <p className="ui-empty__text">
                                    Belum ada sesi aktif pada tanggal ini. Klik <strong>+ Tambah Sesi</strong> atau gunakan <strong>Generate Jadwal Massal</strong>.
                                </p>
                            </div>
                        ) : (
                            <ul className="jdw-sesi-list">
                                {sesiHariAktif.map((s) => {
                                    const pct = s.kuota > 0 ? Math.round((s.terisi / s.kuota) * 100) : 0;
                                    return (
                                        <li key={s.id_jadwal} className="jdw-sesi-item">
                                            <div className="jdw-sesi-item__top">
                                                <div>
                                                    <p className="jdw-sesi-item__paket">{s.paket}</p>
                                                    <p className="jdw-sesi-item__jam">
                                                        {s.sesi} · {String(s.jam_mulai).slice(0, 5)}–{String(s.jam_selesai).slice(0, 5)} WITA
                                                    </p>
                                                </div>
                                                <span className={`jdwa__badge jdwa__badge--${s.sisa_kuota === 0 ? 'penuh' : 'tersedia'}`}>
                                                    {statusSesi(s.sisa_kuota)}
                                                </span>
                                            </div>
                                            <div className="jdw-sesi-item__occ">
                                                <span>Terisi {s.terisi}/{s.kuota} orang (sisa {s.sisa_kuota})</span>
                                                <div className="jdw-bar jdw-bar--sm" aria-hidden="true">
                                                    <span
                                                        className={`jdw-bar__fill${s.sisa_kuota === 0 ? ' jdw-bar__fill--full' : pct >= 70 ? ' jdw-bar__fill--warn' : ''}`}
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                            </div>
                                            {isLive ? (
                                                <div className="jdw-sesi-item__aksi">
                                                    <Button variant="secondary" size="sm" type="button" onClick={() => bukaEdit(s)}>
                                                        Ubah Kuota / Jam
                                                    </Button>
                                                    <Button variant="danger" size="sm" type="button" disabled={saving} onClick={() => hapusSesi(s)}>
                                                        Hapus
                                                    </Button>
                                                </div>
                                            ) : null}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </aside>
                </div>

                {/* Modal Generate Jadwal Massal */}
                {bukaBulk ? (
                    <div
                        className="pby__modal-backdrop"
                        role="presentation"
                        onClick={() => !saving && setBukaBulk(false)}
                    >
                        <div
                            className="pby__modal pby__modal--wide"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="jdw-bulk-modal-title"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h2 id="jdw-bulk-modal-title" className="pby__modal-title">
                                Generate Jadwal Massal
                            </h2>
                            <p className="pby__modal-desc">
                                Buat jadwal banyak hari &amp; paket sekaligus secara idempoten. Sesi yang sudah ada akan dilewati otomatis sehingga sisa kuota pesanan tetap aman.
                            </p>

                            <form onSubmit={simpanBulk} className="jdwa__bulk">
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
                                        <span className="ui-field__label">Filter hari aktif</span>
                                        <div className="jdwa__preset-btns">
                                            <button type="button" className="jdwa__chip-btn" onClick={() => setBulkHari([0, 1, 2, 3, 4, 5, 6])}>Semua</button>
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

                                <div className="pby__aksi">
                                    <Button type="submit" variant="primary" disabled={!isLive || saving || bulkPaketIds.length === 0 || bulkSesi.length === 0}>
                                        {saving ? 'Men-generate...' : 'Generate Jadwal Massal'}
                                    </Button>
                                    <Button variant="secondary" type="button" disabled={saving} onClick={() => setBukaBulk(false)}>
                                        Batal
                                    </Button>
                                </div>
                            </form>
                        </div>
                    </div>
                ) : null}

                {pagination ? <AdminPagination pagination={pagination} /> : null}

                <footer className="jdwa__foot">
                    <span>Bali Mesari Farm · Panel Pengelola v1.0</span>
                    <span>{isLive ? 'Sistem siap digunakan' : 'Data diperbarui [CONTOH]'}</span>
                </footer>
            </div>
        </AdminLayout>
    );
}
