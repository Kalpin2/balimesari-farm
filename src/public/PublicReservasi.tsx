// Halaman publik: form reservasi + cek kode. Logika identik dengan sebelumnya,
// hanya lapisan tampilan yang diganti ke tema gelap.

import { useMemo, useState } from 'react'
import { ArrowRight, CalendarDays, Check, MapPin } from 'lucide-react'
import {
  KUOTA_DEFAULT,
  catat,
  jadwalDari,
  nextId,
  paketDari,
  rupiah,
  sisaKuota,
  tanggalIndo,
  tanggalSingkat,
  type DB,
} from '../data'
import {
  PubButton,
  PubCard,
  PubEyebrow,
  PubField,
  PubHeading,
  PubPageHead,
  PubReveal,
  PubSection,
  pubInputCls,
} from './ui'

const go = (path: string) => {
  window.location.hash = path
  window.scrollTo(0, 0)
}

/* ---------------- form reservasi ---------------- */

export function PublicReservasi({
  db,
  update,
  paketAwal,
}: {
  db: DB
  update: (fn: (d: DB) => void) => void
  paketAwal?: number
}) {
  const [idPaket, setIdPaket] = useState(paketAwal ?? db.paket_wisata[0].id_paket)
  const [idJadwal, setIdJadwal] = useState<number | null>(null)
  const [tgl, setTgl] = useState('')
  const [nama, setNama] = useState('')
  const [noHp, setNoHp] = useState('')
  const [email, setEmail] = useState('')
  const [instansi, setInstansi] = useState('')
  const [jumlah, setJumlah] = useState(2)
  const [error, setError] = useState('')
  const [kode, setKode] = useState('')

  const paket = paketDari(db, idPaket)!

  const jadwalPaket = useMemo(
    () =>
      db.jadwal
        .filter((j) => j.id_paket === idPaket)
        .sort((a, b) => (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai)),
    [db.jadwal, idPaket]
  )

  const perTanggal = useMemo(() => {
    const map = new Map<string, typeof jadwalPaket>()
    for (const j of jadwalPaket) map.set(j.tanggal, [...(map.get(j.tanggal) ?? []), j])
    return [...map.entries()].slice(0, 10)
  }, [jadwalPaket])

  const tanggalAktif = tgl || perTanggal[0]?.[0] || ''
  const sesiTanggal = jadwalPaket.filter((j) => j.tanggal === tanggalAktif)

  const jadwal = idJadwal ? jadwalDari(db, idJadwal) : null
  const sisa = idJadwal ? sisaKuota(db, idJadwal) : 0

  function kirim(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!idJadwal) return setError('Pilih tanggal dan sesi kunjungan terlebih dahulu.')
    if (nama.trim().length < 3) return setError('Nama lengkap minimal 3 karakter.')
    if (!/^[0-9+\s-]{9,16}$/.test(noHp.trim()))
      return setError('Nomor HP tidak valid (9–16 digit angka).')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return setError('Format email tidak valid.')
    if (jumlah < 1) return setError('Jumlah pengunjung minimal 1 orang.')
    if (jumlah > sisa) return setError(`Sisa kuota sesi ini hanya ${sisa} orang.`)

    let baruKode = ''
    update((d) => {
      const lama = d.pengunjung.find((p) => p.email.toLowerCase() === email.trim().toLowerCase())
      const idPengunjung = lama
        ? lama.id_pengunjung
        : (() => {
            const id = nextId(d, 'pengunjung')
            d.pengunjung.push({
              id_pengunjung: id,
              nama: nama.trim(),
              no_hp: noHp.trim(),
              email: email.trim(),
              instansi: instansi.trim(),
            })
            return id
          })()

      const idPemesanan = nextId(d, 'pemesanan')
      baruKode = 'BMF-' + String(idPemesanan).padStart(3, '0')
      d.pemesanan.push({
        id_pemesanan: idPemesanan,
        kode: baruKode,
        id_pengunjung: idPengunjung,
        id_jadwal: idJadwal,
        tanggal_pemesanan: new Date().toISOString(),
        jumlah_pengunjung: jumlah,
        total_biaya: jumlah * paket.harga,
        status: 'menunggu',
      })
      d.pembayaran.push({
        id_pembayaran: nextId(d, 'pembayaran'),
        id_pemesanan: idPemesanan,
        metode: '',
        jumlah_bayar: 0,
        waktu_bayar: null,
        bukti_bayar: null,
        status: 'menunggu',
      })
      catat(d, idPemesanan, 'reservasi', `Reservasi ${baruKode} dibuat, menunggu pembayaran.`)
    })
    setKode(baruKode)
  }

  if (kode) {
    return (
      <PubSection border={false} className="pb-28">
        <PubPageHead
          eyebrow="Reservasi tercatat"
          title={`Kode ${kode} berhasil dibuat.`}
          intro="Simpan kode ini untuk memeriksa status. Reservasi berstatus menunggu sampai pembayaran diverifikasi pengelola."
        />
        <PubReveal>
          <PubCard hover={false} className="max-w-xl p-8">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-6">
                <dt className="text-[var(--pub-mute)]">Paket</dt>
                <dd>{paket.nama_paket}</dd>
              </div>
              <div className="flex justify-between gap-6">
                <dt className="text-[var(--pub-mute)]">Jadwal</dt>
                <dd>{jadwal ? tanggalIndo(jadwal.tanggal) : '-'}</dd>
              </div>
              <div className="flex justify-between gap-6">
                <dt className="text-[var(--pub-mute)]">Sesi</dt>
                <dd>
                  {jadwal?.jam_mulai}–{jadwal?.jam_selesai}
                </dd>
              </div>
              <div className="flex justify-between gap-6">
                <dt className="text-[var(--pub-mute)]">Pengunjung</dt>
                <dd>{jumlah} orang</dd>
              </div>
              <div className="flex justify-between gap-6 border-t border-[var(--pub-line)] pt-3">
                <dt className="text-[var(--pub-mute)]">Total biaya</dt>
                <dd>{rupiah(jumlah * paket.harga)}</dd>
              </div>
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
              <PubButton onClick={() => go('/status/' + kode)}>
                Lanjut ke pembayaran
                <ArrowRight size={14} />
              </PubButton>
              <PubButton href="#/paket" variant="ghost">
                Paket lain
              </PubButton>
            </div>
          </PubCard>
        </PubReveal>
      </PubSection>
    )
  }

  return (
    <PubSection border={false} className="pb-28">
      <PubPageHead
        eyebrow="Form reservasi"
        title="Isi data kunjungan, kuota dicek otomatis."
        intro="Kuota lima belas orang per sesi. Sistem menolak reservasi bila kuota habis."
      />

      <form onSubmit={kirim} noValidate className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <PubMedReveal>
          <PubCard hover={false} className="grid gap-6 p-7 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <PubField label="Paket wisata" htmlFor="paket">
                <select
                  id="paket"
                  value={idPaket}
                  onChange={(e) => {
                    setIdPaket(Number(e.target.value))
                    setIdJadwal(null)
                  }}
                  className={pubInputCls}
                >
                  {db.paket_wisata
                    .filter((p) => p.aktif)
                    .map((p) => (
                      <option key={p.id_paket} value={p.id_paket} style={{ background: "var(--pub-ink)", color: "var(--pub-cream)" }}>
                        {p.nama_paket} — {rupiah(p.harga)}/orang
                      </option>
                    ))}
                </select>
              </PubField>
            </div>

            <PubField label="Tanggal kunjungan" htmlFor="tanggal">
              <select
                id="tanggal"
                value={tanggalAktif}
                onChange={(e) => {
                  setTgl(e.target.value)
                  setIdJadwal(null)
                }}
                className={pubInputCls}
              >
                {perTanggal.map(([t, list]) => {
                  const tersedia = list.filter((j) => sisaKuota(db, j.id_jadwal) > 0).length
                  return (
                    <option key={t} value={t} style={{ background: "var(--pub-ink)", color: "var(--pub-cream)" }}>
                      {tanggalSingkat(t)} — {tersedia} sesi tersedia
                    </option>
                  )
                })}
              </select>
            </PubField>

            <PubField label="Sesi kunjungan" htmlFor="sesi">
              <select
                id="sesi"
                value={idJadwal ?? ''}
                onChange={(e) => setIdJadwal(e.target.value ? Number(e.target.value) : null)}
                className={pubInputCls}
              >
                <option value="" style={{ background: "var(--pub-ink)", color: "var(--pub-cream)" }}>
                  Pilih sesi
                </option>
                {sesiTanggal.map((j) => {
                  const s2 = sisaKuota(db, j.id_jadwal)
                  return (
                    <option key={j.id_jadwal} value={j.id_jadwal} disabled={s2 < 1} style={{ background: "var(--pub-ink)", color: "var(--pub-cream)" }}>
                      {j.jam_mulai}–{j.jam_selesai} · {s2 < 1 ? 'kuota penuh' : `sisa ${s2}`}
                    </option>
                  )
                })}
              </select>
            </PubField>

            <div className="sm:col-span-2">
              <PubField label="Nama lengkap" htmlFor="nama">
                <input
                  id="nama"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className={pubInputCls}
                  placeholder="Nama penanggung jawab"
                />
              </PubField>
            </div>

            <PubField label="Nomor HP / WhatsApp" htmlFor="hp">
              <input
                id="hp"
                value={noHp}
                onChange={(e) => setNoHp(e.target.value)}
                className={pubInputCls}
                placeholder="08xxxxxxxxxx"
              />
            </PubField>

            <PubField label="Email" htmlFor="email">
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={pubInputCls}
                placeholder="nama@email.com"
              />
            </PubField>

            <PubField label="Instansi (opsional)" htmlFor="instansi">
              <input
                id="instansi"
                value={instansi}
                onChange={(e) => setInstansi(e.target.value)}
                className={pubInputCls}
                placeholder="Sekolah, komunitas, atau umum"
              />
            </PubField>

            <PubField label="Jumlah pengunjung" htmlFor="jumlah">
              <input
                id="jumlah"
                type="number"
                min={1}
                max={Math.max(1, sisa)}
                value={jumlah}
                onChange={(e) => setJumlah(Number(e.target.value))}
                className={pubInputCls}
              />
            </PubField>

            {error && (
              // form ini memakai SATU pesan error global, bukan per-field, jadi
              // aria-describedby per input tidak berlaku. role="alert" membuat
              // pembaca layar langsung mengumumkannya tanpa harus mencari.
              <div
                role="alert"
                id="form-error"
                tabIndex={-1}
                className="sm:col-span-2 border border-[#e08a7a]/40 bg-[#e08a7a]/10 px-4 py-3 text-sm text-[#e8a596]"
              >
                {error}
              </div>
            )}
          </PubCard>
        </PubMedReveal>

        <PubCard hover={false} className="p-7 lg:sticky lg:top-28">
          <PubEyebrow>Ringkasan</PubEyebrow>
          <p className="pub-serif mt-4 text-2xl">{paket.nama_paket}</p>
          <p className="mt-2 text-sm text-[var(--pub-mute)]">
            {jadwal
              ? `${tanggalSingkat(jadwal.tanggal)} · ${jadwal.jam_mulai}–${jadwal.jam_selesai}`
              : 'Jadwal belum dipilih'}
          </p>

          <dl className="mt-7 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--pub-mute)]">Harga / orang</dt>
              <dd>{rupiah(paket.harga)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--pub-mute)]">Jumlah</dt>
              <dd>{jumlah || 0} orang</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--pub-mute)]">Sisa kuota</dt>
              <dd>{idJadwal ? `${sisa} orang` : '—'}</dd>
            </div>
          </dl>

          <div className="mt-6 flex items-baseline justify-between border-t border-[var(--pub-line)] pt-5">
            <span className="pub-label">Total biaya</span>
            <span className="pub-serif text-2xl">{rupiah((jumlah || 0) * paket.harga)}</span>
          </div>

          <button type="submit" className="pub-btn mt-6 w-full justify-center">
            Kirim reservasi
          </button>

          <p className="mt-5 text-[11px] leading-relaxed text-[var(--pub-mute)]">
            Pembayaran belum terintegrasi payment gateway. Konfirmasi dilakukan manual oleh admin.
          </p>
        </PubCard>
      </form>
    </PubSection>
  )
}

// wrapper kecil supaya nama tetap rapi
function PubMedReveal({ children }: { children: React.ReactNode }) {
  return <PubReveal>{children}</PubReveal>
}

/* ---------------- cek reservasi ---------------- */

export function PublicCek() {
  const [kode, setKode] = useState('')

  return (
    <PubSection border={false} className="pb-28">
      <PubPageHead
        eyebrow="Cek reservasi"
        title="Masukkan kode reservasi untuk melihat status."
        intro="Kode diberikan setelah form reservasi dikirim. Contoh: BMF-001."
      />

      <PubReveal>
        <PubCard hover={false} className="max-w-xl p-8">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (kode.trim()) go('/status/' + kode.trim().toUpperCase())
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              placeholder="BMF-001"
              aria-label="Kode reservasi"
              className={pubInputCls}
            />
            <button type="submit" className="pub-btn shrink-0 justify-center">
              Cari
            </button>
          </form>

          <div className="mt-6 flex flex-wrap gap-2">
            {['BMF-001', 'BMF-002', 'BMF-003'].map((k) => (
              <a
                key={k}
                href={`#/status/${k}`}
                className="border border-[var(--pub-line)] px-4 py-2 text-[11px] uppercase tracking-[0.16em] text-[var(--pub-mute)] transition-colors hover:border-[var(--pub-cream)] hover:text-[var(--pub-cream)]"
              >
                {k}
              </a>
            ))}
          </div>
        </PubCard>
      </PubReveal>
    </PubSection>
  )
}

/* ---------------- cara reservasi ---------------- */

export function PublicCara() {
  const langkah = [
    ['Pilih paket', 'Pilih agrowisata yang ingin dikunjungi. Setiap paket dipandu pemandu lokal.'],
    ['Tentukan jadwal', 'Tentukan tanggal dan jam kunjungan. Sisa kuota per sesi terlihat sebelum memesan.'],
    ['Isi data pengunjung', 'Lengkapi nama, kontak, dan jumlah peserta. Sistem memvalidasi input.'],
    ['Bayar & unggah bukti', 'Lakukan pembayaran manual, lalu unggah bukti melalui halaman status.'],
    ['Verifikasi pengelola', 'Admin memverifikasi pembayaran. Status berubah menjadi lunas.'],
    ['Terima e-tiket', 'E-tiket dengan nomor dan kode QR terbit otomatis setelah lunas.'],
  ]

  return (
    <PubSection border={false} className="pb-28">
      <PubPageHead
        eyebrow="Cara reservasi"
        title="Enam langkah dari memilih paket sampai menerima e-tiket."
        intro="Semua dilakukan online. Pembayaran diverifikasi manual oleh pengelola."
      />

      <ol className="grid gap-px border border-[var(--pub-line)] sm:grid-cols-2 lg:grid-cols-3">
        {langkah.map(([judul, isi], i) => (
          <li key={judul}>
            <PubReveal delay={i * 0.06}>
              <div className="pub-card h-full p-7">
                <span className="pub-label !text-[var(--pub-gold)]">Langkah 0{i + 1}</span>
                <h2 className="pub-serif mt-5 text-xl">{judul}</h2>
                <p className="mt-3 text-[13px] leading-relaxed text-[var(--pub-mute)]">{isi}</p>
              </div>
            </PubReveal>
          </li>
        ))}
      </ol>

      <PubReveal delay={0.1}>
        <div className="mt-12 flex flex-wrap items-center gap-4">
          <PubButton href="#/reservasi">Mulai reservasi</PubButton>
          <PubButton href="#/cek" variant="ghost">
            Cek status reservasi
          </PubButton>
        </div>
      </PubReveal>

      <PubReveal delay={0.14}>
        <div className="mt-16 flex items-start gap-3 border-t border-[var(--pub-line)] pt-8 text-sm text-[var(--pub-mute)]">
          <MapPin size={15} className="mt-0.5 shrink-0" />
          Kelurahan Kesiman, Kecamatan Denpasar Timur, Kota Denpasar, Bali. Sesi{' '}
          {KUOTA_DEFAULT} orang, 60 menit per sesi.
        </div>
      </PubReveal>
    </PubSection>
  )
}

/* ---------------- 404 ---------------- */

export function Public404({ path }: { path: string }) {
  return (
    <PubSection border={false} className="flex min-h-[70vh] flex-col justify-center pb-28">
      <div className="pt-32">
        <PubEyebrow>Halaman tidak ditemukan</PubEyebrow>
        <PubHeading as="h1" size="lg" className="mt-6 max-w-2xl">
          Jalan ini tidak ada di kebun.
        </PubHeading>
        <p className="mt-6 max-w-md text-sm leading-relaxed text-[var(--pub-mute)]">
          Alamat <span className="text-[var(--pub-cream)]">#{path}</span> tidak dikenali. Kembali ke
          beranda, atau langsung pilih paket kunjungan.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <PubButton href="#/">Kembali ke beranda</PubButton>
          <PubButton href="#/paket" variant="ghost">
            Lihat paket
          </PubButton>
        </div>
        <div className="mt-14 flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[var(--pub-mute)]">
          <Check size={12} className="text-[var(--pub-leaf)]" />
          Bali Mesari Farm · Kesiman, Denpasar Timur
        </div>
        <div className="mt-4 flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[var(--pub-mute)]">
          <CalendarDays size={12} />
          Sesi 09:00 · 11:00 · 13:00 · 15:00
        </div>
      </div>
    </PubSection>
  )
}
