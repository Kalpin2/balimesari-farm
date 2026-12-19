import { useState } from 'react';
import AdminLayout from '../../Layouts/AdminLayout';
import AdminPagination from '../../Components/AdminPagination';
import FormField from '../../Components/FormField';
import Icon from '../../Components/Icon';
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

export default function Pengunjung({ pengunjungList, pagination }) {
  const isLive = Array.isArray(pengunjungList);
  const sumber = isLive ? pengunjungList : pengunjung;

  const [kueri, setKueri] = useState('');
  const [filter, setFilter] = useState('semua');
  const hasil = saringPengunjung(sumber, kueri, filter);

  return <AdminLayout judul="Data pengunjung">
    <div className="adm-page">
      <header className="adm-head">
        <div className="adm-head__copy">
          <h1 className="adm-head__title">Data pengunjung</h1>
          <p className="adm-head__sub">
            {isLive
              ? 'Daftar seluruh pengunjung yang pernah melakukan pemesanan.'
              : 'Daftar contoh pengunjung.'}
          </p>
        </div>
      </header>

      <div className="adm-toolbar">
        <div className="adm-toolbar__controls">
          <div className="adm-toolbar__search">
            <FormField id="pgn-search" label="Cari pengunjung" type="search" value={kueri} onChange={(e) => setKueri(e.target.value)} placeholder="Nama, email, atau no. HP" />
          </div>
          <div style={{ minWidth: '180px' }}>
            <FormField id="pgn-filter" label="Instansi" as="select" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="semua">Semua</option><option value="punya">Punya instansi</option><option value="tanpa">Tanpa instansi</option>
            </FormField>
          </div>
          <p className="adm-toolbar__count" aria-live="polite">Menampilkan {hasil.length} dari {sumber.length} pengunjung.</p>
        </div>
      </div>

      <div className="adm-card adm-card--flush">
        <div className="pgn__scroll" tabIndex={0} role="region" aria-label="Tabel daftar pengunjung"><table className="pgn__table">
          <caption className="alr__sr">{isLive ? 'Daftar pengunjung' : 'Daftar pengunjung contoh'}</caption><thead><tr><th scope="col">Nama</th><th scope="col">No. HP</th><th scope="col">Email</th><th scope="col">Instansi</th>{isLive ? <th scope="col" className="num">Reservasi</th> : null}</tr></thead><tbody>
          {hasil.length ? hasil.map((item) => <tr key={item.id_pengunjung}><td><strong>{item.nama}</strong></td><td>{item.no_hp}</td><td>{item.email}</td><td>{item.instansi || '—'}</td>{isLive ? <td className="num">{item.pemesanan_count ?? 0}x</td> : null}</tr>) : (
            <tr>
              <td colSpan={isLive ? 5 : 4} className="td-empty">
                <div className="ui-empty">
                  <span className="ui-empty__icon" aria-hidden="true">
                    <Icon name="user" size={18} />
                  </span>
                  <p className="ui-empty__text">Tidak ada pengunjung yang cocok. Hapus kata pencarian atau pilih Semua.</p>
                </div>
              </td>
            </tr>
          )}
        </tbody></table></div>
      </div>

      <AdminPagination pagination={pagination} />
    </div>
  </AdminLayout>;
}
