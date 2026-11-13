import { useRef, useState } from 'react';
import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import FormField from '../../Components/FormField';
import Icon from '../../Components/Icon';
import { PAKET } from '../../mock/paket';

const KOSONG = { nama_paket: '', deskripsi: '', harga: '', status_aktif: true };
const isi = (paket = {}) => ({
    nama_paket: paket.nama_paket || '',
    deskripsi: paket.deskripsi || '',
    harga: paket.harga || '',
    status_aktif: paket.status_aktif !== false,
});

export default function Paket() {
    const dialog = useRef(null);
    const [form, setForm] = useState(KOSONG);
    const [nama, setNama] = useState('');
    const ubah = (field) => (e) => setForm((lama) => ({ ...lama, [field]: e.target.value }));

    function buka(paket) {
        setNama(paket?.nama_paket || '');
        setForm(isi(paket));
        dialog.current.showModal();
    }

    // Statis tanpa submit: keadaan memuat, galat, dan sukses tidak berlaku.
    return (
        <AdminLayout judul="Paket wisata">
            <div className="pkt__head">
                <div>
                    <h1 className="adm__h1">Paket wisata</h1>
                    <p className="adm__note">Daftar paket [CONTOH] — belum terhubung ke basis data.</p>
                </div>
                <Button onClick={() => buka()}>Tambah paket</Button>
            </div>
            <div className="pkt__scroll" role="region" aria-label="Daftar paket wisata" tabIndex={0}>
                <table className="pkt__table">
                    <caption className="sr-only">Daftar paket wisata [CONTOH]</caption>
                    <thead><tr>{['Nama paket', 'Deskripsi', 'Harga', 'Status', 'Aksi'].map((kolom) => <th key={kolom} scope="col">{kolom}</th>)}</tr></thead>
                    <tbody>
                        {PAKET.length === 0 ? <tr><td colSpan={5}>Belum ada paket pada contoh ini.</td></tr> : PAKET.map((paket) => (
                            <tr key={paket.id_paket}>
                                <td>{paket.nama_paket}</td>
                                <td>{paket.deskripsi}</td>
                                <td>{paket.harga > 0 ? `Rp ${paket.harga.toLocaleString('id-ID')}` : 'Harga menyusul'}</td>
                                <td><span className={`adm__badge pkt__status${paket.status_aktif ? '' : ' pkt__status--off'}`}><Icon name={paket.status_aktif ? 'check' : 'close'} size={16} />{paket.status_aktif ? 'Aktif' : 'Nonaktif'}</span></td>
                                <td><Button variant="secondary" aria-label={`Ubah paket ${paket.nama_paket}`} onClick={() => buka(paket)}>Ubah</Button></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="adm__note">Contoh status: Aktif · Nonaktif [CONTOH]</p>
            <dialog className="pkt__dialog" ref={dialog} aria-labelledby="pkt-jdl" onClose={() => { setForm(KOSONG); setNama(''); }}>
                <h2 id="pkt-jdl">{nama ? `Ubah paket — ${nama}` : 'Tambah paket'}</h2>
                <form className="pkt__form" onSubmit={(e) => e.preventDefault()}>
                    <FormField id="pkt-nama" label="Nama paket" required autoFocus value={form.nama_paket} onChange={ubah('nama_paket')} />
                    <FormField id="pkt-deskripsi" label="Deskripsi" as="textarea" value={form.deskripsi} onChange={ubah('deskripsi')} />
                    <FormField id="pkt-harga" label="Harga" inputMode="numeric" hint="Kosongkan bila belum ditetapkan" value={form.harga} onChange={ubah('harga')} />
                    <FormField id="pkt-status" label="Status" as="select" value={String(form.status_aktif)} onChange={(e) => setForm((lama) => ({ ...lama, status_aktif: e.target.value === 'true' }))}>
                        <option value="true">Aktif</option><option value="false">Nonaktif</option>
                    </FormField>
                    <div className="pkt__actions">
                        <Button variant="secondary" onClick={() => dialog.current.close()}>Batal</Button>
                        <Button disabled>Simpan — Segera hadir</Button>
                    </div>
                </form>
            </dialog>
        </AdminLayout>
    );
}
