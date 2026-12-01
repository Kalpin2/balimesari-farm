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
 * Saat menerima props server (jadwalList, paketList), terhubung penuh ke /admin/jadwal.
 * Tanpa props (uji SSR), fallback ke mock/jadwal.js & mock/paket.js.
 */
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const SESI_PRESET = {
    Pagi: { mulai: '08:00', selesai: '10:00' },
    Siang: { mulai: '13:00', selesai: '15:00' },
    Sore: { mulai: '16:00', selesai: '18:00' },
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
    return p ? p.nama_paket : '[ISI]';
}

export function saringSesi(daftar, bulan, paket) {
    return daftar.filter((g) => g.tanggal.slice(0, 7) === bulan && (paket === 'semua' || String(g.id_paket) === paket));
}

function labelBulan(ym) {
    const [t, b] = ym.split('-');
    return `${BULAN[Number(b) - 1]} ${t}`;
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
        const list = [...new Set(sesiList.map((s) => s.bulan))];
        if (list.length > 0) return list;
        return [hitungBulanAwal(sesiList)];
    }, [sesiList]);

    const [bulan, setBulan] = useState(() => hitungBulanAwal(sesiList));
    const [paket, setPaket] = useState('semua');
    const [buka, setBuka] = useState(false);
    const [editId, setEditId] = useState(null);

    const [formTanggal, setFormTanggal] = useState('');
    const [formSesi, setFormSesi] = useState('Pagi');
    const [formJamMulai, setFormJamMulai] = useState('08:00');
    const [formJamSelesai, setFormJamSelesai] = useState('10:00');
    const [formPaket, setFormPaket] = useState(() => String(sumberPaket[0]?.id_paket || ''));
    const [formKuota, setFormKuota] = useState('15');
    const [saving, setSaving] = useState(false);

    const hasil = saringSesi(sesiList, bulan, paket);
    const namaBulan = labelBulan(bulan);
    const paketAktif = paket === 'semua' ? null : namaPaketDari(Number(paket), sumberPaket);
    const hariAda = [...new Set(hasil.map((s) => Number(s.tanggal.slice(8, 10))))];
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
        if (buka && editId === null) {
            setBuka(false);
            return;
        }
        setEditId(null);
        setFormTanggal('');
        setFormSesi('Pagi');
        setFormJamMulai('08:00');
        setFormJamSelesai('10:00');
        setFormPaket(String(sumberPaket[0]?.id_paket || ''));
        setFormKuota('15');
        setBuka(true);
    }

    function bukaEdit(row) {
        setEditId(row.id_jadwal);
        setFormTanggal(String(row.tanggal).slice(0, 10));
        setFormSesi(labelSesi(row.jam_mulai));
        setFormJamMulai(String(row.jam_mulai).slice(0, 5));
        setFormJamSelesai(String(row.jam_selesai).slice(0, 5));
        setFormPaket(String(row.id_paket));
        setFormKuota(String(row.kuota));
        setBuka(true);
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

    return <AdminLayout judul="Jadwal & kuota">
        <h1 className="adm__h1">Jadwal &amp; kuota</h1>
        <p className="jdwa__sub">Atur sesi kunjungan, kuota, dan hari tutup</p>
        {!isLive ? (
            <p className="jdwa__note">[CONTOH] Sesi dan kuota di bawah data dummy — belum terhubung ke basis data.</p>
        ) : flashSuccess ? (
            <p className="ui-flash" role="status">
                <Icon name="check" size={16} />
                {flashSuccess}
            </p>
        ) : null}

        {isLive && errors.jadwal ? (
            <p className="ui-flash ui-flash--error" role="alert">
                <Icon name="alert" size={16} />
                {errors.jadwal}
            </p>
        ) : null}

        <div className="jdwa__bar">
            <label htmlFor="jdwa-bulan" className="alr__sr">Bulan</label>
            <select id="jdwa-bulan" className="jdwa__select" value={bulan} onChange={(e) => setBulan(e.target.value)}>
                {bulanAda.map((b) => <option key={b} value={b}>{labelBulan(b)}</option>)}
            </select>
            <label htmlFor="jdwa-paket" className="alr__sr">Paket</label>
            <select id="jdwa-paket" className="jdwa__select" value={paket} onChange={(e) => setPaket(e.target.value)}>
                <option value="semua">Semua paket</option>
                {sumberPaket.map((p) => <option key={p.id_paket} value={p.id_paket}>{p.nama_paket}</option>)}
            </select>
            <Button
                className="jdwa__btn"
                onClick={bukaTambah}
                aria-expanded={buka}
                aria-controls="jdwa-form"
            >+ Tambah sesi</Button>
        </div>

        <form id="jdwa-form" className="jdwa__form" hidden={!buka} onSubmit={simpanSesi}>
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
                    {editId ? (
                        <Button variant="ghost" type="button" onClick={() => { setBuka(false); setEditId(null); }}>
                            Batal
                        </Button>
                    ) : null}
                </div>
            ) : (
                <>
                    <Button disabled aria-disabled="true">Simpan sesi</Button>
                    <p className="jdwa__hint">Mode prototipe — sesi belum tersimpan.</p>
                </>
            )}
        </form>

        <h2 className="jdwa__label">Sesi {namaBulan}{paketAktif ? ` · ${paketAktif}` : ''}</h2>
        <p className="jdwa__count" aria-live="polite">Menampilkan {hasil.length} dari {sesiList.length} sesi.</p>

        <div className="jdwa__scroll" tabIndex={0} role="region" aria-label="Tabel jadwal">
            <table className={isLive ? 'jdwa__table jdwa__table--live' : 'jdwa__table'}>
                <caption className="alr__sr">
                    {isLive ? 'Sesi jadwal kunjungan' : 'Sesi jadwal kunjungan [CONTOH]'}
                </caption>
                <colgroup>
                    <col /><col /><col /><col /><col />{isLive ? <col /> : null}
                </colgroup>
                <thead><tr>
                    <th scope="col">TANGGAL</th><th scope="col">SESI</th><th scope="col">PAKET</th><th scope="col" className="num">TERISI / KUOTA</th><th scope="col">STATUS</th>
                    {isLive ? <th scope="col">AKSI</th> : null}
                </tr></thead>
                <tbody>
                    {hasil.length ? hasil.map((s) => <tr key={s.id_jadwal}>
                        <td><time dateTime={s.tanggal}>{s.tanggal.slice(8, 10)} {BULAN_PENDEK[Number(s.tanggal.slice(5, 7)) - 1]}</time></td>
                        <td>{s.sesi} ({String(s.jam_mulai).slice(0, 5)})</td>
                        <td>{s.paket}</td>
                        <td className="num">{s.terisi}/{s.kuota}</td>
                        <td><span className={`jdwa__badge jdwa__badge--${s.sisa_kuota === 0 ? 'penuh' : 'tersedia'}`}>{statusSesi(s.sisa_kuota)}</span></td>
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
                    </tr>) : (
                        <tr>
                            <td colSpan={isLive ? 6 : 5} className="td-empty">
                                <div className="ui-empty">
                                    <span className="ui-empty__icon" aria-hidden="true">
                                        <Icon name="calendar" size={18} />
                                    </span>
                                    <p className="ui-empty__text">Tidak ada sesi untuk filter ini. Pilih bulan atau paket lain.</p>
                                </div>
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>

        <div className="jdwa__cards">
            <section className="jdwa__card" aria-labelledby="jdwa-kalender">
                <h3 className="jdwa__card-title" id="jdwa-kalender">{judulKalender}</h3>
                <ul className="jdwa__cal">
                    {Array.from({ length: jumlahHari }, (_, i) => i + 1).map((d) => hariAda.includes(d)
                        ? <li key={d} className="jdwa__cal-day jdwa__cal-day--on" aria-label={`${d} ${BULAN[Number(bulan.slice(5, 7)) - 1]}, ada sesi`}>{d}</li>
                        : <li key={d} className="jdwa__cal-day">{d}</li>)}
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
                    {isLive
                        ? 'Kuota tidak dapat diturunkan di bawah jumlah peserta terdaftar, dan jadwal dengan pemesanan tidak dapat dihapus.'
                        : 'Aturan penutupan sesi otomatis dan batas penambahan kuota manual belum ditetapkan proposal [ISI].'}
                </p>
            </section>
        </div>

        <footer className="jdwa__foot">
            <span>Bali Mesari Farm · Panel Pengelola v1.0</span>
            <span>{isLive ? 'Terhubung ke basis data' : 'Data diperbarui [CONTOH] 12.40 WITA'}</span>
        </footer>
    </AdminLayout>;
}
