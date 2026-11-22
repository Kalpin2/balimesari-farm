import { useState } from 'react';
import AdminLayout from '../../Layouts/AdminLayout';
import Button from '../../Components/Button';
import FormField from '../../Components/FormField';
import JADWAL from '../../mock/jadwal';
import PAKET from '../../mock/paket';

/*
 * H06 Kelola Jadwal. Data statis dari mock/jadwal.js — keadaan memuat/galat
 * tidak berlaku (tanpa jaringan). Filter & buka-tutup form hanya useState.
 */
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function labelSesi(jam) {
  const h = Number(jam.slice(0, 2));
  return h < 12 ? 'Pagi' : h <= 16 ? 'Siang' : 'Sore';
}

export function statusSesi(sisa) {
  return sisa === 0 ? 'PENUH' : 'TERSEDIA';
}

function namaPaket(id) {
  const p = PAKET.find((x) => x.id_paket === id);
  return p ? p.nama_paket : '[ISI]';
}

export function saringSesi(daftar, bulan, paket) {
  return daftar.filter((g) => g.tanggal.slice(0, 7) === bulan && (paket === 'semua' || String(g.id_paket) === paket));
}

function labelBulan(ym) {
  const [t, b] = ym.split('-');
  return `${BULAN[Number(b) - 1]} ${t}`;
}

const SESI = JADWAL.map((g) => ({
  ...g,
  bulan: g.tanggal.slice(0, 7),
  sesi: labelSesi(g.jam_mulai),
  paket: namaPaket(g.id_paket),
  terisi: g.kuota - g.sisa_kuota,
}));

const BULAN_ADA = [...new Set(SESI.map((s) => s.bulan))];
const HITUNG = BULAN_ADA.map((b) => [b, SESI.filter((s) => s.bulan === b).length]);
const BULAN_AWAL = HITUNG.sort((a, b) => b[1] - a[1])[0][0];

export default function Jadwal() {
  const [bulan, setBulan] = useState(BULAN_AWAL);
  const [paket, setPaket] = useState('semua');
  const [buka, setBuka] = useState(false);

  const hasil = saringSesi(SESI, bulan, paket);
  const namaBulan = labelBulan(bulan);
  const paketAktif = paket === 'semua' ? null : namaPaket(Number(paket));
  const hariAda = [...new Set(hasil.map((s) => Number(s.tanggal.slice(8, 10))))];
  const jumlahHari = new Date(Number(bulan.slice(0, 4)), Number(bulan.slice(5, 7)), 0).getDate();
  const judulKalender = `Kalender ${BULAN[Number(bulan.slice(5, 7)) - 1]}`;

  return <AdminLayout judul="Jadwal & kuota">
    <h1 className="adm__h1">Jadwal &amp; kuota</h1>
    <p className="jdwa__sub">Atur sesi kunjungan, kuota, dan hari tutup</p>
    <p className="jdwa__note">[CONTOH] Sesi dan kuota di bawah data dummy — belum terhubung ke basis data.</p>

    <div className="jdwa__bar">
      <label htmlFor="jdwa-bulan" className="alr__sr">Bulan</label>
      <select id="jdwa-bulan" className="jdwa__select" value={bulan} onChange={(e) => setBulan(e.target.value)}>
        {BULAN_ADA.map((b) => <option key={b} value={b}>{labelBulan(b)}</option>)}
      </select>
      <label htmlFor="jdwa-paket" className="alr__sr">Paket</label>
      <select id="jdwa-paket" className="jdwa__select" value={paket} onChange={(e) => setPaket(e.target.value)}>
        <option value="semua">Semua paket</option>
        {PAKET.map((p) => <option key={p.id_paket} value={p.id_paket}>{p.nama_paket}</option>)}
      </select>
      <Button
        className="jdwa__btn"
        onClick={() => setBuka(!buka)}
        aria-expanded={buka}
        aria-controls="jdwa-form"
      >+ Tambah sesi</Button>
    </div>

    <div id="jdwa-form" className="jdwa__form" hidden={!buka}>
      <div className="jdwa__grid">
        <FormField id="jdwa-form-tanggal" label="Tanggal" type="date" name="tanggal" />
        <FormField id="jdwa-form-sesi" label="Sesi" as="select" name="sesi">
          <option value="Pagi">Pagi</option><option value="Siang">Siang</option><option value="Sore">Sore</option>
        </FormField>
        <FormField id="jdwa-form-paket" label="Paket" as="select" name="id_paket">
          {PAKET.map((p) => <option key={p.id_paket} value={p.id_paket}>{p.nama_paket}</option>)}
        </FormField>
        <FormField id="jdwa-form-kuota" label="Kuota" type="number" name="kuota" min="1" />
      </div>
      <Button disabled aria-disabled="true">Simpan sesi</Button>
      <p className="jdwa__hint">Mode prototipe — sesi belum tersimpan.</p>
    </div>

    <h2 className="jdwa__label">Sesi {namaBulan}{paketAktif ? ` · ${paketAktif}` : ''}</h2>
    <p className="jdwa__count" aria-live="polite">Menampilkan {hasil.length} dari {SESI.length} sesi.</p>

    <div className="jdwa__scroll" tabIndex={0} role="region" aria-label="Tabel jadwal">
      <table className="jdwa__table">
        <caption className="alr__sr">Sesi jadwal kunjungan [CONTOH]</caption>
        <colgroup><col /><col /><col /><col /><col /></colgroup>
        <thead><tr>
          <th scope="col">TANGGAL</th><th scope="col">SESI</th><th scope="col">PAKET</th><th scope="col">TERISI / KUOTA</th><th scope="col">STATUS</th>
        </tr></thead>
        <tbody>
          {hasil.length ? hasil.map((s) => <tr key={s.id_jadwal}>
            <td><time dateTime={s.tanggal}>{s.tanggal.slice(8, 10)} {BULAN_PENDEK[Number(s.tanggal.slice(5, 7)) - 1]}</time></td>
            <td>{s.sesi}</td>
            <td>{s.paket}</td>
            <td>{s.terisi}/{s.kuota}</td>
            <td><span className={`jdwa__badge jdwa__badge--${s.sisa_kuota === 0 ? 'penuh' : 'tersedia'}`}>{statusSesi(s.sisa_kuota)}</span></td>
          </tr>) : <tr><td colSpan="5">Tidak ada sesi untuk filter ini. Pilih bulan atau paket lain.</td></tr>}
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
          <div className="jdwa__rule-row"><dt>Kuota per sesi</dt><dd>[ISI]</dd></div>
          <div className="jdwa__rule-row"><dt>Hari tutup</dt><dd>[ISI]</dd></div>
        </dl>
        <p className="jdwa__rule-note">Aturan penutupan sesi otomatis dan batas penambahan kuota manual belum ditetapkan proposal [ISI].</p>
      </section>
    </div>

    <footer className="jdwa__foot">
      <span>Bali Mesari Farm · Panel Pengelola v1.0</span>
      <span>Data diperbarui [CONTOH] 12.40 WITA</span>
    </footer>
  </AdminLayout>;
}
