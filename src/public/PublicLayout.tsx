// Layout bersama semua halaman publik: navbar, footer, Lenis, transisi halaman.
// Halaman admin tidak memakai file ini.

import { useEffect, useRef, type ReactNode } from 'react'
import { useReducedMotion } from 'framer-motion'
import Lenis from 'lenis'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { ThemeToggle, useTheme } from '../theme'
import { useState } from 'react'

const NAV = [
  ['Kebun', '/#kebun'],
  ['Paket', '/#paket'],
  ['Cara Reservasi', '/#cara'],
  ['Cek Reservasi', '#/cek'],
]

// href di atas untuk navigasi halaman; kunci ini untuk status aktif (hash internal)
const NAV_KEY: Record<string, string> = {
  '/#paket': '#/paket',
  '/#cara': '#/cara',
  '#/cek': '#/cek',
}

// instance Lenis dibagikan lewat modul supaya halaman bisa memasang snap
// tanpa perlu prop drilling
let lenisInstance: Lenis | null = null
const lenisSubs = new Set<(l: Lenis | null) => void>()

export function getLenis() {
  return lenisInstance
}

// Efek anak berjalan SEBELUM efek induk, jadi `getLenis()` sekali di awal bisa
// mengembalikan null (Lenis belum dibuat) dan pemanggilnya menyerah selamanya.
// Dengan langganan, pemasang snap dipanggil ulang begitu Lenis siap.
export function onLenisChange(cb: (l: Lenis | null) => void) {
  lenisSubs.add(cb)
  cb(lenisInstance)
  return () => {
    lenisSubs.delete(cb)
  }
}

function setLenis(next: Lenis | null) {
  lenisInstance = next
  lenisSubs.forEach((cb) => cb(next))
}

export function usePubLenis(reduced: boolean) {
  useEffect(() => {
    if (reduced) return
    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    })
    setLenis(lenis)
    let frame = 0
    const raf = (time: number) => {
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    }
    frame = requestAnimationFrame(raf)
    return () => {
      cancelAnimationFrame(frame)
      // beri tahu lebih dulu: pelanggan (snap) melepas listener-nya SEBELUM
      // Lenis dimatikan. Urutan sebaliknya membuat snap memanggil off() pada
      // emitter yang sudah dibersihkan.
      if (lenisInstance === lenis) setLenis(null)
      lenis.destroy()
    }
  }, [reduced])
}

// prefix per item, bukan satu daftar global: kalau digabung semua item ikut aktif
const ACTIVE_PREFIX: Record<string, string[]> = {
  '#/paket': ['#/paket'],
  '#/cara': ['#/cara'],
  '#/cek': ['#/cek', '#/status'],
}

export function PubNavbar({ hash = '' }: { hash?: string }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-[background-color,backdrop-filter,box-shadow,padding] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          scrolled
            ? 'border-b border-[var(--pub-line)] bg-[rgb(var(--pub-ink-rgb)/0.94)] shadow-[0_8px_24px_-16px_rgba(0,0,0,0.5)] backdrop-blur-lg'
            : 'border-b border-transparent bg-transparent'
        }`}
      >
        <div
          className={`mx-auto flex max-w-[1400px] items-center justify-between px-6 transition-all duration-500 lg:px-12 ${
            scrolled ? 'py-3' : 'py-6'
          }`}
        >
          <a href="#/" className="flex items-center gap-3">
            <img
              src="/logo-mark.png"
              srcSet="/logo-mark.png 1x, /logo-mark@2x.png 2x"
              alt="Bali Mesari Farm"
              className="h-8 w-8 object-contain md:h-9 md:w-9"
            />
            <span className="pub-label !tracking-[0.2em] !text-[var(--pub-cream)]">Bali Mesari</span>
          </a>

          <nav className="hidden items-center gap-9 md:flex">
            {NAV.map(([label, href]) => {
              const key = NAV_KEY[href] || href
              const active = (ACTIVE_PREFIX[key] || []).some((prefix) => hash.startsWith(prefix))
              return (
                <a
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`pub-label pub-link whitespace-nowrap ${
                    active ? '!text-[var(--pub-cream)]' : ''
                  }`}
                  style={active ? { boxShadow: 'inset 0 -1px 0 currentColor' } : undefined}
                >
                  {label}
                </a>
              )
            })}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <ThemeToggle className="border-[var(--pub-line)] text-[var(--pub-cream)] hover:border-[var(--pub-cream)]" />
            <a href="#/reservasi" className="pub-btn !px-6 !py-3 !text-[11px]">
              Reservasi
              <ArrowUpRight size={13} />
            </a>
          </div>

          <div className="flex items-center gap-3 md:hidden">
            <ThemeToggle className="border-[var(--pub-line)] text-[var(--pub-cream)]" />
            <button
              aria-label="Buka menu"
              onClick={() => setOpen(true)}
              className="text-[var(--pub-cream)]"
            >
              <Menu size={22} />
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-[70] bg-[var(--pub-ink)] px-6 py-6 md:hidden">
          <div className="flex justify-end">
            <button aria-label="Tutup menu" onClick={() => setOpen(false)}>
              <X size={22} />
            </button>
          </div>
          <div className="mt-16 flex flex-col gap-8">
            {NAV.map(([label, href]) => (
              <a
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className="pub-serif text-3xl"
              >
                {label}
              </a>
            ))}
            <a href="#/reservasi" onClick={() => setOpen(false)} className="pub-btn mt-4 self-start">
              Reservasi
            </a>
          </div>
        </div>
      )}
    </>
  )
}

export function PubFooter() {
  return (
    <footer className="border-t border-[var(--pub-line)] px-6 py-16 lg:px-12">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-10 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <img src="/logo-mark@2x.png" alt="" className="h-8 w-8 object-contain" />
            <span className="pub-serif text-lg">Bali Mesari Farm</span>
          </div>
          <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-[var(--pub-mute)]">
            Kelurahan Kesiman, Kecamatan Denpasar Timur, Kota Denpasar, Bali. Sesi 09:00, 11:00,
            13:00, 15:00.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-10 gap-y-3">
          {[
            ['Paket Wisata', '#/paket'],
            ['Cara Reservasi', '#/cara'],
            ['Cek Reservasi', '#/cek'],
            ['Admin', '#/admin'],
          ].map(([label, href]) => (
            <a key={href} href={href} className="pub-label pub-link">
              {label}
            </a>
          ))}
        </div>
      </div>
      <div className="mx-auto mt-12 flex max-w-[1400px] flex-wrap items-center justify-between gap-4 border-t border-[var(--pub-line)] pt-6">
        <p className="max-w-2xl text-[11px] text-[var(--pub-mute)]">
          Prototipe Sistem Informasi Reservasi Agrowisata · Kelompok 5, D4 Teknologi Rekayasa
          Perangkat Lunak, Politeknik Negeri Bali.
        </p>
        <ThemeToggle className="border-[var(--pub-line)] text-[var(--pub-cream)] hover:border-[var(--pub-cream)]" />
      </div>
    </footer>
  )
}

/** Layout publik: satu navbar + satu footer untuk semua halaman. */
export default function PublicLayout({ children, hash }: { children: ReactNode; hash?: string }) {
  useTheme()
  const reduced = useReducedMotion() ?? false
  usePubLenis(reduced)
  const ref = useRef<HTMLDivElement>(null)

  return (
    <div ref={ref} className="pub-root pub-grain min-h-screen">
      <PubNavbar hash={hash} />
      <main>{children}</main>
      <PubFooter />
    </div>
  )
}
