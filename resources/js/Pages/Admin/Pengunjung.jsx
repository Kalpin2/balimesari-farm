import { useState } from 'react';
import AdminLayout from '../../Layouts/AdminLayout';
import FormField from '../../Components/FormField';
import pengunjung from '../../mock/pengunjung';

export function saringPengunjung(daftar, kueri, filter) {
  const q = kueri.trim().toLowerCase();
  return daftar.filter((item) => {
    const cocokKueri = !q || [item.nama, item.email, item.no_hp, item.instansi]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
    const cocokFilter = filter === 'semua' || (filter === 'punya' ? item.instansi : !item.instansi);
    return cocokKueri && cocokFilter;
  });
}

export default function Pengunjung({ pengunjungList }) {
  const isLive = Array.isArray(pengunjungList);
  const sumber = isLive ? pengunjungList : pengunjung;

  const [kueri, setKueri] = useState('');
  const [filter, setFilter] = useState('semua');
  const hasil = saringPengunjung(sumber, kueri, filter);

  return <AdminLayout judul="Data pengunjung">
    <h1 className="adm__h1">Data pengunjung</h1>
    <p className="adm__note">
      {isLive
        ? 'Daftar seluruh pengunjung yang pernah melakukan pemesanan.'
        : 'Daftar pengunjung [CONTOH] — belum terhubung ke basis data.'}
    </p>
    <div className="pgn__controls">
      <FormField id="pgn-search" label="Cari pengunjung" type="search" value={kueri} onChange={(e) => setKueri(e.target.value)} placeholder="Nama, email, atau no. HP" />
      <FormField id="pgn-filter" label="Instansi" as="select" value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="semua">Semua</option><option value="punya">Punya instansi</option><option value="tanpa">Tanpa instansi</option>
      </FormField>
      <p className="pgn__count" aria-live="polite">Menampilkan {hasil.length} dari {sumber.length} pengunjung.</p>
    </div>
    <div className="pgn__scroll" tabIndex={0} role="region" aria-label="Tabel daftar pengunjung"><table className="pgn__table">
      <caption className="alr__sr">{isLive ? 'Daftar pengunjung' : 'Daftar pengunjung [CONTOH]'}</caption><thead><tr><th scope="col">Nama</th><th scope="col">No. HP</th><th scope="col">Email</th><th scope="col">Instansi</th>{isLive ? <th scope="col">Reservasi</th> : null}</tr></thead><tbody>
      {hasil.length ? hasil.map((item) => <tr key={item.id_pengunjung}><td>{item.nama}</td><td>{item.no_hp}</td><td>{item.email}</td><td>{item.instansi || (isLive ? '—' : '[ISI]')}</td>{isLive ? <td>{item.pemesanan_count ?? 0}x</td> : null}</tr>) : <tr><td colSpan={isLive ? 5 : 4}>Tidak ada pengunjung yang cocok. Hapus kata pencarian atau pilih Semua.</td></tr>}
    </tbody></table></div>
  </AdminLayout>;
}
