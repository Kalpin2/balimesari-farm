// Router publik: semua halaman dibungkus satu layout (navbar + footer + Lenis).
// Landing memakai 3D; halaman lain ringan tanpa three.

import { lazy, Suspense } from 'react'
import type { DB } from '../data'
import PublicLayout from './PublicLayout'
import { PublicPaketDetail, PublicPaketList } from './PublicPaket'
import { Public404, PublicCara, PublicCek, PublicReservasi } from './PublicReservasi'
import { PublicStatus } from './PublicStatus'

// three hanya diunduh kalau landing dibuka
const PublicLanding = lazy(() => import('./PublicLanding'))

export default function PublicRouter({
  route,
  db,
  update,
}: {
  route: string
  db: DB
  update: (fn: (d: DB) => void) => void
}) {
  const parts = route.split('/').filter(Boolean)
  const head = parts[0]

  let page: React.ReactNode

  if (parts.length === 0) {
    return (
      <Suspense fallback={<LandingSkeleton />}>
        <PublicLanding db={db} />
      </Suspense>
    )
  }

  if (head === 'paket' && parts[1]) page = <PublicPaketDetail db={db} id={Number(parts[1])} />
  else if (head === 'paket') page = <PublicPaketList db={db} />
  else if (head === 'cara') page = <PublicCara />
  else if (head === 'reservasi')
    page = (
      <PublicReservasi
        db={db}
        update={update}
        paketAwal={parts[1] ? Number(parts[1]) : undefined}
      />
    )
  else if (head === 'cek') page = <PublicCek />
  else if (head === 'status' && parts[1]) page = <PublicStatus db={db} update={update} kode={parts[1]} />
  else if (head === 'status') page = <PublicCek />
  else page = <Public404 path={route} />

  return (
    <PublicLayout hash={'#/' + parts.join('/')}>
      {page}
    </PublicLayout>
  )
}

function LandingSkeleton() {
  return (
    <div className="pub-root flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <span className="inline-block h-2.5 w-2.5 animate-pulse rotate-45 bg-[var(--pub-leaf)]" />
        <span className="pub-label">Memuat kebun…</span>
      </div>
    </div>
  )
}
