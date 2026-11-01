// Halaman publik: status reservasi (e-tiket, pembayaran, ulasan).
// Logika pemesanan/pembayaran/ulasan tetap sama; hanya tampilan diganti.

import { useState } from 'react'
import { Bookmark, Check, Download, QrCode, Star } from 'lucide-react'
import {
  catat,
  nextId,
  pemesananLengkap,
  rupiah,
  tanggalIndo,
  waktuIndo,
  type DB,
} from '../data'
import {
  PubBadge,
  PubButton,
  PubCard,
  PubEyebrow,
  PubField,
  PubHeading,
  PubReveal,
  PubSection,
  pubInputCls,
} from './ui'

const go = (path: string) => {
  window.location.hash = path
  window.scrollTo(0, 0)
}

function tone(status: string): 'ok' | 'warn' | 'bad' | 'netral' {
  if (status === 'lunas' || status === 'verified' || status === 'aktif') return 'ok'
  if (status === 'menunggu') return 'warn'
  if (status === 'batal' || status === 'ditolak' || status === 'digunakan') return 'bad'
  return 'netral'
}

export function PublicStatus({
  db,
  update,
  kode,
}: {
  db: DB
  update: (fn: (d: DB) => void) => void
  kode: string
}) {
  const pem = db.pemesanan.find((p) => p.kode.toUpperCase() === kode.toUpperCase())
  const data = pem ? pemesananLengkap(db, pem.id_pemesanan) : null

  const [metode, setMetode] = useState('Transfer Bank BCA')
  const [rating, setRating] = useState(5)
  const [isi, setIsi] = useState('')
  const [pesan, setPesan] = useState('')

  if (!data) {
    return (
      <PubSection border={false} className="pb-28">
        <div className="pt-36 lg:pt-44">
          <PubEyebrow>Kode tidak ditemukan</PubEyebrow>
          <PubHeading as="h1" size="md" className="mt-6">
            “{kode}” tidak ada di sistem.
          </PubHeading>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-[var(--pub-mute)]">
            Periksa kembali kode dari halaman konfirmasi reservasi, atau cari ulang.
          </p>
          <div className="mt-9">
            <PubButton href="#/cek">Coba kode lain</PubButton>
          </div>
        </div>
      </PubSection>
    )
  }

  const { pemesanan, pengunjung, jadwal, paket, pembayaran, tiket, ulasan } = data

  function bayar(e: React.FormEvent) {
    e.preventDefault()
    update((d) => {
      const pb = d.pembayaran.find((x) => x.id_pemesanan === pemesanan.id_pemesanan)!
      pb.metode = metode
      pb.jumlah_bayar = pemesanan.total_biaya
      pb.waktu_bayar = new Date().toISOString()
      pb.bukti_bayar = 'bukti-' + pemesanan.kode + '.jpg'
      pb.status = 'menunggu'
      catat(d, pemesanan.id_pemesanan, 'pembayaran', `Bukti pembayaran ${pemesanan.kode} diunggah.`)
    })
    setPesan('Bukti pembayaran dikirim. Menunggu verifikasi admin.')
  }

  function kirimUlasan(e: React.FormEvent) {
    e.preventDefault()
    update((d) => {
      d.ulasan.push({
        id_ulasan: nextId(d, 'ulasan'),
        id_pemesanan: pemesanan.id_pemesanan,
        nama: pengunjung.nama,
        rating,
        isi: isi.trim(),
        waktu: new Date().toISOString(),
      })
    })
    setPesan('Terima kasih, ulasan tersimpan.')
  }

  const perluBayar = !pembayaran || pembayaran.status === 'ditolak' || !pembayaran.waktu_bayar

  const detail: [string, string][] = [
    ['Paket', paket.nama_paket],
    ['Jadwal', tanggalIndo(jadwal.tanggal)],
    ['Sesi', `${jadwal.jam_mulai}–${jadwal.jam_selesai}`],
    ['Pengunjung', `${pemesanan.jumlah_pengunjung} orang`],
    ['Atas nama', pengunjung.nama],
    ['Kontak', `${pengunjung.no_hp} · ${pengunjung.email}`],
    ['Total biaya', rupiah(pemesanan.total_biaya)],
    ['Dipesan', waktuIndo(pemesanan.tanggal_pemesanan)],
  ]

  return (
    <PubSection border={false} className="pb-28">
      <div className="pb-8 pt-32 lg:pt-40">
        <PubReveal>
          <a href="#/cek" className="pub-label pub-link">
            ← Cek reservasi
          </a>
        </PubReveal>
      </div>

      <PubReveal>
        <div className="flex flex-wrap items-center gap-4">
          <PubHeading as="h1" size="md">
            {pemesanan.kode}
          </PubHeading>
          <div className="flex flex-wrap gap-2 pb-2">
            <PubBadge tone={tone(pemesanan.status)}>{pemesanan.status}</PubBadge>
            {tiket && <PubBadge tone={tone(tiket.status)}>e-tiket {tiket.status}</PubBadge>}
          </div>
        </div>
      </PubReveal>

      {pesan && (
        <PubReveal>
          <div className="mt-6 border border-[var(--pub-leaf)]/40 bg-[var(--pub-leaf)]/10 px-4 py-3 text-sm text-[#cfe0c2]">
            {pesan}
          </div>
        </PubReveal>
      )}

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <PubReveal>
            <PubCard hover={false} className="p-7">
              <PubEyebrow>Detail kunjungan</PubEyebrow>
              <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
                {detail.map(([k, v]) => (
                  <div key={k}>
                    <dt className="pub-label !tracking-[0.16em]">{k}</dt>
                    <dd className="mt-1.5 text-sm">{v}</dd>
                  </div>
                ))}
              </dl>
            </PubCard>
          </PubReveal>

          {tiket ? (
            <PubReveal delay={0.05}>
              <PubCard hover={false} className="p-7">
                <PubEyebrow>E-tiket</PubEyebrow>
                <div className="mt-6 flex flex-wrap items-center gap-6">
                  <div className="flex flex-col items-center gap-2 border border-[var(--pub-line)] bg-[var(--pub-cream)] px-5 py-4">
                    <QrCode size={54} className="text-[var(--pub-ink)]" />
                    <span className="font-mono text-[10px] text-[var(--pub-ink)]/70">
                      {tiket.kode_qr}
                    </span>
                  </div>
                  <div className="text-sm">
                    <p className="pub-serif text-xl">{tiket.nomor_tiket}</p>
                    <p className="mt-1 text-[var(--pub-mute)]">Status: {tiket.status}</p>
                    <p className="mt-2 max-w-xs text-[11px] leading-relaxed text-[var(--pub-mute)]">
                      Tunjukkan e-tiket ini di pos penerimaan Bali Mesari Farm.
                    </p>
                    <button
                      onClick={() => window.print()}
                      className="pub-label pub-link mt-4 inline-flex items-center gap-2"
                    >
                      <Download size={13} />
                      Cetak / simpan PDF
                    </button>
                  </div>
                </div>
              </PubCard>
            </PubReveal>
          ) : (
            <PubReveal delay={0.05}>
              <PubCard hover={false} className="p-7">
                <PubEyebrow>Pembayaran</PubEyebrow>
                {pembayaran?.waktu_bayar ? (
                  <p className="mt-5 max-w-md text-sm leading-relaxed text-[var(--pub-mute)]">
                    Bukti dikirim {waktuIndo(pembayaran.waktu_bayar)} · status{' '}
                    <span className="text-[var(--pub-cream)]">{pembayaran.status}</span>. E-tiket
                    terbit setelah admin memverifikasi.
                  </p>
                ) : (
                  <form onSubmit={bayar} className="mt-5 max-w-md space-y-5">
                    <PubField label="Metode pembayaran" htmlFor="metode">
                      <select
                        id="metode"
                        value={metode}
                        onChange={(e) => setMetode(e.target.value)}
                        className={pubInputCls}
                      >
                        {['Transfer Bank BCA', 'Transfer Bank BRI', 'QRIS', 'Tunai di lokasi'].map(
                          (m) => (
                            <option key={m} style={{ background: "var(--pub-ink)", color: "var(--pub-cream)" }}>
                              {m}
                            </option>
                          )
                        )}
                      </select>
                    </PubField>

                    <p className="text-sm text-[var(--pub-mute)]">
                      Jumlah:{' '}
                      <span className="text-[var(--pub-cream)]">
                        {rupiah(pemesanan.total_biaya)}
                      </span>
                    </p>

                    <p className="text-[11px] leading-relaxed text-[var(--pub-mute)]">
                      Prototipe: unggah bukti disimulasikan. Pada implementasi PHP, berkas disimpan
                      ke folder uploads dan dicatat di tabel pembayaran.
                    </p>

                    <button type="submit" disabled={!perluBayar} className="pub-btn">
                      Kirim bukti pembayaran
                    </button>
                  </form>
                )}
              </PubCard>
            </PubReveal>
          )}

          {tiket && (
            <PubReveal delay={0.1}>
              <PubCard hover={false} className="p-7">
                <PubEyebrow>Ulasan</PubEyebrow>
                {ulasan ? (
                  <div className="mt-5">
                    <div className="flex gap-1 text-[var(--pub-gold)]">
                      {Array.from({ length: ulasan.rating }).map((_, i) => (
                        <Star key={i} size={14} className="fill-[var(--pub-gold)]" />
                      ))}
                    </div>
                    <p className="mt-3 text-sm leading-relaxed">{ulasan.isi}</p>
                  </div>
                ) : (
                  <form onSubmit={kirimUlasan} className="mt-5 max-w-md space-y-4">
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRating(n)}
                          aria-label={`Beri ${n} bintang`}
                        >
                          <Star
                            size={18}
                            className={
                              n <= rating
                                ? 'fill-[var(--pub-gold)] text-[var(--pub-gold)]'
                                : 'text-[var(--pub-mute)]'
                            }
                          />
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={isi}
                      onChange={(e) => setIsi(e.target.value)}
                      rows={3}
                      placeholder="Ceritakan pengalaman kunjungan"
                      className={pubInputCls}
                    />
                    <button type="submit" className="pub-btn pub-btn-ghost">
                      Kirim ulasan
                    </button>
                  </form>
                )}
              </PubCard>
            </PubReveal>
          )}
        </div>

        <aside className="space-y-6">
          <PubReveal delay={0.04}>
            <PubCard hover={false} className="p-7">
              <PubEyebrow>Alur reservasi</PubEyebrow>
              <ol className="mt-6 space-y-4">
                {[
                  ['Reservasi dibuat', true],
                  ['Bukti pembayaran diunggah', !!pembayaran?.waktu_bayar],
                  ['Pembayaran diverifikasi admin', pembayaran?.status === 'verified'],
                  ['E-tiket diterbitkan', !!tiket],
                ].map(([label, done]) => (
                  <li key={String(label)} className="flex items-center gap-3 text-sm">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center border ${
                        done
                          ? 'border-[var(--pub-leaf)] bg-[var(--pub-leaf)]/20 text-[var(--pub-leaf)]'
                          : 'border-[var(--pub-line)] text-transparent'
                      }`}
                    >
                      <Check size={11} />
                    </span>
                    <span className={done ? '' : 'text-[var(--pub-mute)]'}>{label}</span>
                  </li>
                ))}
              </ol>
            </PubCard>
          </PubReveal>

          <PubReveal delay={0.08}>
            <PubCard hover={false} className="p-7">
              <PubEyebrow>Butuh bantuan</PubEyebrow>
              <p className="mt-5 text-sm leading-relaxed text-[var(--pub-mute)]">
                Hubungi pengelola Bali Mesari Farm di Kelurahan Kesiman, Denpasar Timur, dengan
                menyertakan kode {pemesanan.kode}.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <PubBadge tone="ok">Diverifikasi manual</PubBadge>
                <PubBadge>
                  <span className="inline-flex items-center gap-1">
                    <Bookmark size={9} /> Simpan kode
                  </span>
                </PubBadge>
              </div>
            </PubCard>
          </PubReveal>
        </aside>
      </div>
    </PubSection>
  )
}
