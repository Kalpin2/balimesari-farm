// Halaman publik: paket wisata (daftar + detail). Gaya dark editorial.
// Logika data tetap dari src/data.ts, hanya tampilan yang diganti.

import { ArrowUpRight, Check, Clock, Users } from 'lucide-react'
import { KUOTA_DEFAULT, SESI, paketDari, rupiah, type DB } from '../data'
import {
  PubBadge,
  PubButton,
  PubCard,
  PubHeading,
  PubPageHead,
  PubReveal,
  PubSection,
  PubEyebrow,
} from './ui'

export function PublicPaketList({ db }: { db: DB }) {
  const aktif = db.paket_wisata.filter((p) => p.aktif)

  return (
    <PubSection border={false} className="pb-28">
      <PubPageHead
        eyebrow="Paket kunjungan"
        title="Empat agrowisata, satu jam per sesi."
        intro="Setiap paket dipandu pemandu lokal. Kuota lima belas orang per sesi, dijaga sistem agar kebun tidak padat."
      />

      <div className="grid gap-px border border-[var(--pub-line)] sm:grid-cols-2 lg:grid-cols-4">
        {aktif.map((p, i) => (
          <PubReveal key={p.id_paket} delay={i * 0.07}>
            <a href={`#/paket/${p.id_paket}`} className="pub-card group flex h-full flex-col p-7">
              <div className="flex items-start justify-between">
                <span className="pub-label">0{i + 1}</span>
                <ArrowUpRight
                  size={16}
                  className="text-[var(--pub-mute)] transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-[var(--pub-cream)]"
                />
              </div>

              <h2 className="pub-serif mt-7 text-[26px] leading-tight">{p.nama_paket}</h2>
              <p className="mt-4 flex-1 text-[13px] leading-relaxed text-[var(--pub-mute)]">
                {p.deskripsi}
              </p>

              <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--pub-line)] pt-5">
                <span className="pub-label inline-flex items-center gap-1.5 !tracking-[0.14em]">
                  <Clock size={11} /> 60 menit
                </span>
                <span className="pub-label inline-flex items-center gap-1.5 !tracking-[0.14em]">
                  <Users size={11} /> Kuota {KUOTA_DEFAULT}
                </span>
              </div>

              <p className="mt-4 text-sm">
                {rupiah(p.harga)}
                <span className="text-[var(--pub-mute)]"> /orang</span>
              </p>
            </a>
          </PubReveal>
        ))}
      </div>

      <PubReveal delay={0.1}>
        <div className="mt-14 flex flex-wrap items-center gap-4">
          <PubButton href="#/reservasi">Pesan sekarang</PubButton>
          <PubButton href="#/cara" variant="ghost">
            Lihat cara reservasi
          </PubButton>
        </div>
      </PubReveal>
    </PubSection>
  )
}

export function PublicPaketDetail({ db, id }: { db: DB; id: number }) {
  const p = paketDari(db, id)

  if (!p || !p.aktif) {
    return (
      <PubSection border={false} className="pb-28">
        <PubPageHead eyebrow="Paket wisata" title="Paket tidak ditemukan." />
        <PubButton href="#/paket" variant="ghost">
          Kembali ke daftar paket
        </PubButton>
      </PubSection>
    )
  }

  return (
    <PubSection border={false} className="pb-28">
      <div className="pb-10 pt-32 lg:pt-40">
        <PubReveal>
          <a href="#/paket" className="pub-label pub-link">
            ← Paket wisata
          </a>
        </PubReveal>
      </div>

      <div className="grid gap-16 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <PubReveal>
            <PubEyebrow>{rupiah(p.harga)} / orang</PubEyebrow>
            <PubHeading as="h1" size="lg" className="mt-6 max-w-2xl">
              {p.nama_paket}
            </PubHeading>
            <p className="mt-6 max-w-xl text-sm leading-relaxed text-[var(--pub-mute)]">
              {p.deskripsi}
            </p>
          </PubReveal>

          <PubReveal delay={0.08}>
            <div className="mt-14 border-t border-[var(--pub-line)] pt-8">
              <p className="pub-label">Aktivitas</p>
              <ul className="mt-6 space-y-4">
                {p.aktivitas.map((a) => (
                  <li key={a} className="flex items-start gap-3 text-sm leading-relaxed">
                    <Check size={14} className="mt-1 shrink-0 text-[var(--pub-leaf)]" />
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          </PubReveal>

          <PubReveal delay={0.12}>
            <div className="mt-12 border-t border-[var(--pub-line)] pt-8">
              <p className="pub-label">Fasilitas</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {p.fasilitas.map((f) => (
                  <span
                    key={f}
                    className="border border-[var(--pub-line)] px-3.5 py-1.5 text-[11px] text-[var(--pub-mute)]"
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </PubReveal>
        </div>

        <PubReveal delay={0.06}>
          <aside className="lg:sticky lg:top-28">
            <PubCard hover={false} className="p-8">
              <p className="pub-label">Ringkasan</p>
              <p className="pub-serif mt-4 text-2xl">{p.nama_paket}</p>

              <dl className="mt-6 space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--pub-mute)]">Harga</dt>
                  <dd>{rupiah(p.harga)} / orang</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--pub-mute)]">Durasi</dt>
                  <dd>60 menit</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--pub-mute)]">Kuota</dt>
                  <dd>{KUOTA_DEFAULT} orang / sesi</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--pub-mute)]">Sesi</dt>
                  <dd>{SESI.map((s) => s.mulai).join(' · ')}</dd>
                </div>
              </dl>

              <div className="mt-7 border-t border-[var(--pub-line)] pt-6">
                <PubButton href={`#/reservasi/${p.id_paket}`} className="w-full justify-center">
                  Pesan paket ini
                </PubButton>
              </div>

              <p className="mt-5 text-[11px] leading-relaxed text-[var(--pub-mute)]">
                Pembayaran diverifikasi manual oleh pengelola. E-tiket terbit setelah pembayaran
                berstatus lunas.
              </p>

              <div className="mt-6 flex gap-2">
                <PubBadge tone="ok">E-tiket QR</PubBadge>
                <PubBadge>Verifikasi manual</PubBadge>
              </div>
            </PubCard>
          </aside>
        </PubReveal>
      </div>
    </PubSection>
  )
}
