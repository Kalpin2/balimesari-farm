// Tema terang/gelap: satu hook, dipakai halaman publik maupun admin.
// Disimpan di localStorage agar pilihan bertahan antar kunjungan.

import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

const KEY = 'bmf_theme'

function baca(): Theme {
  const v = localStorage.getItem(KEY)
  if (v === 'light' || v === 'dark') return v
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function terapkan(t: Theme) {
  const html = document.documentElement

  // JANGAN pakai startViewTransition: elemen sticky/fixed (canvas 3D) di-snapshot
  // terpisah, jadi separuh layar tetap menampilkan warna lama sampai ada repaint.
  // Cukup set atribut + biarkan transisi CSS mewarnai ulang.

  // kelas transisi hanya dipasang kalau tema memang berubah, bukan saat mount
  const berubah = html.getAttribute('data-theme') !== t
  if (berubah) html.classList.add('theme-anim')

  html.setAttribute('data-theme', t)
  html.style.colorScheme = t

  // beri tahu canvas 3D (warnanya dihitung di JS, tidak ikut CSS)
  window.dispatchEvent(new CustomEvent('bmf:theme', { detail: t }))

  if (berubah) window.setTimeout(() => html.classList.remove('theme-anim'), 520)
}

/* ---------- store tunggal ----------
   Sebelumnya tiap <ThemeToggle> punya state sendiri (ada 3 di halaman), jadi
   satu tombol bisa berubah sementara yang lain tidak. Satu sumber kebenaran. */

let current: Theme | null = null
const listeners = new Set<(t: Theme) => void>()

function init(): Theme {
  if (current) return current
  current = baca()
  terapkan(current)
  return current
}

function setGlobal(t: Theme) {
  current = t
  localStorage.setItem(KEY, t)
  terapkan(t)
  listeners.forEach((fn) => fn(t))
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => init())

  useEffect(() => {
    // sinkron kalau komponen lain sudah mengubah tema sebelum mount
    if (current && current !== theme) setTheme(current)
    listeners.add(setTheme)
    return () => {
      listeners.delete(setTheme)
    }
  }, [theme])

  return {
    theme,
    setTheme: setGlobal,
    toggle: () => setGlobal(current === 'dark' ? 'light' : 'dark'),
  }
}

/** Tombol kecil untuk navbar/footer. Ikon matahari & bulan dari SVG inline. */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
      title={dark ? 'Tema terang' : 'Tema gelap'}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${className}`}
    >
      {dark ? (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6" />
        </svg>
      ) : (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M20.5 14.2A8.6 8.6 0 1 1 9.8 3.5a7 7 0 0 0 10.7 10.7Z" />
        </svg>
      )}
    </button>
  )
}
