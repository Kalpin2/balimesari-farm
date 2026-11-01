// Landing publik: satu canvas 3D sticky yang hidup sepanjang lima section.
// Setiap tahap scroll memunculkan section berikutnya di atas canvas.
// Stage: Benih → Tumbuh → Mekar → Matang → Ditimbang.

import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { motion, useScroll, useSpring, useTransform, useReducedMotion } from 'framer-motion'
import Snap from 'lenis/snap'
import { onLenisChange } from './PublicLayout'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { rupiah, type DB } from '../data'
import PublicLayout from './PublicLayout'
import { PubButton, PubHeading, PubReveal } from './ui'
import { useTheme } from '../theme'

const GrapeScene = lazy(() => import('./GrapeScene'))

/* ---------- satu sumber titik section ----------
   Snap dan animasi 3D dulu menghitung sendiri-sendiri: snap memakai
   `offsetTop + offsetHeight - innerHeight` (kecuali section terakhir, `+150`),
   `bounds` memakai rumus yang sama tetapi `weighProg` memakai `offsetTop + 150`.
   Diukur di 1440x900: section 5 meleset -135 px (bounds[4] 0.9245 vs weighProg
   0.8907). Satu fungsi ini mengembalikan titik scroll tiap section; snap
   memakainya langsung, `bounds` = titik / total. */
const TAIL_PAD = 150 // offset tambahan titik section terakhir (150vh)

function hitungTitik(secs: HTMLElement[], vh: number, total: number) {
  return secs.map((el, i) => {
    const akhir = el.offsetTop + el.offsetHeight - vh
    // section terakhir tidak memakai `akhir`: judulnya akan terdorong ke atas
    // layar karena tingginya 150vh. Pakai `offsetTop + TAIL_PAD` saja.
    const titik = i === secs.length - 1 ? el.offsetTop + TAIL_PAD : akhir
    return { px: titik, prog: Math.min(1, Math.max(0, titik / total)) }
  })
}

const STAGES = [
  { key: 'Benih', copy: 'Satu biji di tanah vulkanik Kesiman. Semua kunjungan dimulai dari sini.' },
  {
    key: 'Tumbuh',
    copy: 'Sulur merambat naik, daun terbuka. Empat belas are kebun dirawat setiap hari.',
  },
  { key: 'Mekar', copy: 'Kuncup muncul di musim kemarau, mekar jadi tandan bunga kecil.' },
  {
    key: 'Matang',
    copy: 'Buah hijau membesar lalu matang. Tiga puluh varietas anggur impor di satu kebun.',
  },
  { key: 'Ditimbang', copy: 'Tandan dipetik, ditimbang di tempat, beratnya tercatat di sistem.' },
]

function StageShell({
  children,
  stage,
  extra = false,
}: {
  children: React.ReactNode
  stage: number
  extra?: boolean
}) {
  return (
    // section terakhir dibuat lebih tinggi: canvas sticky masih terpaku saat
    // isinya tampil, dan baru terlepas setelah pengguna melewatinya
    <section
      data-stage={stage}
      style={{ scrollMarginTop: 'var(--pub-nav-h)' }}
      className={`relative flex items-center px-6 pb-24 pt-[calc(6rem+var(--pub-nav-h))] lg:px-12 ${
        extra ? 'min-h-[150vh] items-start !pt-[calc(22vh+var(--pub-nav-h))]' : 'min-h-screen'
      }`}
    >
      <div className="relative mx-auto w-full max-w-[1400px]">
        <div className="pub-stage-inner max-w-xl">{children}</div>
      </div>
    </section>
  )
}

function StageTag({ index }: { index: number }) {
  return (
    <p className="pub-label flex items-center gap-3">
      <span className="inline-block h-[1px] w-6 bg-[var(--pub-gold)]" />
      {String(index + 1).padStart(2, '0')} / {String(STAGES.length).padStart(2, '0')} ·{' '}
      {STAGES[index].key}
    </p>
  )
}

function StageHero() {
  return (
    <StageShell stage={0}>
      <PubReveal>
        <StageTag index={0} />
        <h1
          className="pub-serif mt-8 text-[clamp(38px,6vw,78px)] leading-[0.98]"
          style={{ textWrap: 'balance' }}
        >
          Anggur yang tumbuh
          <br />
          sambil Anda menonton.
        </h1>
        <p className="mt-6 max-w-md text-sm leading-relaxed text-[var(--pub-mute)]">
          Empat belas are kebun, tiga puluh varietas impor, satu sistem reservasi yang mencatat
          setiap kunjungan.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <PubButton href="#/reservasi">
            Reservasi
            <ArrowUpRight size={14} />
          </PubButton>
          <PubButton href="#/paket" variant="ghost">
            Lihat paket
          </PubButton>
        </div>
        <p className="pub-label mt-14">Gulir untuk menumbuhkan</p>
      </PubReveal>
    </StageShell>
  )
}

function StagePaket({ db }: { db: DB }) {
  return (
    <StageShell stage={1}>
      <PubReveal>
        <StageTag index={1} />
        <PubHeading as="h2" size="md" className="mt-8">
          Paket kunjungan
        </PubHeading>
        <p className="mt-5 text-sm leading-relaxed text-[var(--pub-mute)]">{STAGES[1].copy}</p>
      </PubReveal>

      <div className="mt-10">
        {db.paket_wisata
          .filter((p) => p.aktif)
          .map((p, i) => (
            <PubReveal key={p.id_paket} delay={i * 0.06}>
              <a
                href={`#/paket/${p.id_paket}`}
                className="group flex items-center justify-between gap-6 border-t border-[var(--pub-line)] py-5"
              >
                <span className="min-w-0">
                  <span className="pub-serif block text-xl">{p.nama_paket}</span>
                  <span className="mt-1 block truncate text-[12px] text-[var(--pub-mute)]">
                    {p.aktivitas.length} aktivitas · 60 menit · kuota 15
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-4">
                  <span className="text-sm">{rupiah(p.harga)}</span>
                  <ArrowUpRight
                    size={16}
                    className="text-[var(--pub-mute)] transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-[var(--pub-cream)]"
                  />
                </span>
              </a>
            </PubReveal>
          ))}
      </div>

      <PubReveal delay={0.1}>
        <div className="mt-9">
          <PubButton href="#/paket" variant="ghost">
            Semua paket
          </PubButton>
        </div>
      </PubReveal>
    </StageShell>
  )
}

function StageTercatat() {
  const items = [
    ['14 are', 'Kebun anggur impor di Kelurahan Kesiman, Denpasar Timur.'],
    ['30 varietas', 'Sekitar 150 pohon impor yang dirawat harian.'],
    ['4 sesi', '09:00 · 11:00 · 13:00 · 15:00, lima belas orang per sesi.'],
    ['1 e-tiket', 'Satu kode QR per pemesanan, diverifikasi di pos masuk.'],
  ]
  return (
    <StageShell stage={2}>
      <PubReveal>
        <StageTag index={2} />
        <PubHeading as="h2" size="md" className="mt-8">
          Yang tercatat
        </PubHeading>
        <p className="mt-5 max-w-md text-sm leading-relaxed text-[var(--pub-mute)]">
          {STAGES[2].copy}
        </p>
      </PubReveal>

      <div className="mt-10 grid grid-cols-2 gap-6">
        {items.map(([big, small], i) => (
          <PubReveal key={big} delay={i * 0.07}>
            <div className="border-t border-[var(--pub-line)] pt-4">
              <p className="pub-serif text-2xl">{big}</p>
              <p className="mt-2 text-[12px] leading-relaxed text-[var(--pub-mute)]">{small}</p>
            </div>
          </PubReveal>
        ))}
      </div>
    </StageShell>
  )
}

function StageCara() {
  const steps = [
    ['Pilih paket', 'Tentukan agrowisata yang ingin dikunjungi.'],
    ['Tentukan jadwal', 'Pilih tanggal dan sesi, sisa kuota terlihat.'],
    ['Isi data', 'Nama, kontak, dan jumlah peserta.'],
    ['Bayar & unggah bukti', 'Bayar manual, unggah bukti di halaman status.'],
    ['Verifikasi pengelola', 'Admin memverifikasi, status jadi lunas.'],
    ['Terima e-tiket', 'Nomor dan kode QR terbit otomatis.'],
  ]
  return (
    <StageShell stage={3}>
      <PubReveal>
        <StageTag index={3} />
        <PubHeading as="h2" size="md" className="mt-8">
          Cara reservasi
        </PubHeading>
        <p className="mt-5 max-w-md text-sm leading-relaxed text-[var(--pub-mute)]">
          {STAGES[3].copy}
        </p>
      </PubReveal>

      <ol className="mt-10">
        {steps.map(([judul, isi], i) => (
          <PubReveal key={judul} delay={i * 0.05}>
            <li className="flex gap-5 border-t border-[var(--pub-line)] py-4">
              <span className="pub-label mt-1 shrink-0 !text-[var(--pub-gold)]">0{i + 1}</span>
              <span>
                <span className="block text-sm">{judul}</span>
                <span className="mt-1 block text-[12px] leading-relaxed text-[var(--pub-mute)]">
                  {isi}
                </span>
              </span>
            </li>
          </PubReveal>
        ))}
      </ol>

      <PubReveal delay={0.1}>
        <div className="mt-9 flex flex-wrap gap-3">
          <PubButton href="#/reservasi">Mulai reservasi</PubButton>
          <PubButton href="#/cek" variant="ghost">
            Cek status
          </PubButton>
        </div>
      </PubReveal>
    </StageShell>
  )
}

function StagePanen() {
  return (
    <StageShell stage={4} extra>
      <PubReveal>
        <StageTag index={4} />
        <PubHeading as="h2" size="md" className="mt-8">
          Musim panen berikutnya dibuka terbatas.
        </PubHeading>
        <p className="mt-5 max-w-md text-sm leading-relaxed text-[var(--pub-mute)]">
          {STAGES[4].copy} Lima belas orang per sesi, reservasi ditutup saat kuota penuh.
        </p>
      </PubReveal>

      <PubReveal delay={0.08}>
        <div className="mt-9 flex flex-wrap items-center gap-4">
          <PubButton href="#/reservasi">
            Mulai reservasi
            <ArrowRight size={14} />
          </PubButton>
          <PubButton href="#/cek" variant="ghost">
            Cek status reservasi
          </PubButton>
        </div>
      </PubReveal>

      <PubReveal delay={0.14}>
        <div className="mt-14 flex flex-wrap gap-x-10 gap-y-2 border-t border-[var(--pub-line)] pt-6">
          <p className="pub-label">Kesiman, Denpasar Timur</p>
          <p className="pub-label">Sesi 09 · 11 · 13 · 15</p>
          <p className="pub-label">Kuota 15 orang</p>
        </div>
      </PubReveal>
    </StageShell>
  )
}

export default function PublicLanding({ db }: { db: DB }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion() ?? false
  const { theme } = useTheme()
  const dark = theme === 'dark'
  const [ready, setReady] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)

  // mulai unduh chunk 3D setelah landing tampil, bukan menahan first paint
  useEffect(() => {
    if (reduced) return
    const id = window.setTimeout(() => setSceneReady(true), 120)
    return () => window.clearTimeout(id)
  }, [reduced])
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })

  // Batas progres tiap section dihitung dari tinggi nyatanya. Section tidak
  // sama tinggi (yang terakhir 150vh), jadi memakai asumsi 100vh membuat
  // animasi 3D selesai terlalu cepat/lambat dibanding section yang terbaca.
  const [bounds, setBounds] = useState<number[]>([])
  // progres saat titik snap section terakhir — dipakai menghentikan angka berat
  const [weighProg, setWeighProg] = useState(1)

  // Pemicu penimbangan memakai visibilitas section nyata, bukan angka progres.
  // Progres berasal dari useSpring yang bisa overshoot saat scroll cepat,
  // sehingga ambang berbasis angka membuat timbangan berkedip muncul di
  // section Matang. IntersectionObserver tidak bisa overshoot.
  const [weighing, setWeighing] = useState(false)

  // Idle = pengguna berhenti menggulir. Dipakai 3D untuk menghidupkan gerak
  // halus (angin, kamera bernapas) hanya saat layar diam, supaya tidak
  // bertabrakan dengan animasi fase yang dikendalikan scroll.
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    if (reduced) return
    let timer = 0
    const diam = () => setIdle(true)
    const mulai = () => {
      setIdle(false)
      window.clearTimeout(timer)
      // 400 ms: lebih pendek terasa gelisah, lebih panjang terasa mati
      timer = window.setTimeout(diam, 400)
    }
    // mulai dari diam supaya section pertama sudah hidup tanpa perlu scroll
    timer = window.setTimeout(diam, 400)
    window.addEventListener('wheel', mulai, { passive: true })
    window.addEventListener('touchmove', mulai, { passive: true })
    window.addEventListener('keydown', mulai)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('wheel', mulai)
      window.removeEventListener('touchmove', mulai)
      window.removeEventListener('keydown', mulai)
    }
  }, [reduced])
  useEffect(() => {
    // satu-satunya tempat titik section diukur. Dipakai efek Snap lewat ref.
    const hitung = () => {
      const root = ref.current
      if (!root) return
      const secs = [...root.querySelectorAll<HTMLElement>('section[data-stage]')]
      const total = root.scrollHeight - window.innerHeight
      if (!secs.length || total <= 0) return
      const titik = hitungTitik(secs, window.innerHeight, total)
      setBounds(titik.map((t) => t.prog))
      // angka berat berhenti tepat di titik section terakhir
      setWeighProg(titik[titik.length - 1].prog)
    }
    hitung()
    window.addEventListener('resize', hitung)
    // tinggi section tidak bergeser saat font termuat (terukur), tapi teks di
    // dalam panel bisa reflow -> ukur sekali lagi saja saat font siap.
    document.fonts?.ready.then(hitung)
    return () => window.removeEventListener('resize', hitung)
  }, [])

  // Snap per section: tiap kali berhenti scroll, posisi ditarik ke section
  // terdekat supaya animasi 3D tidak terhenti di tengah fase.
  useEffect(() => {
    if (reduced) return
    const root = ref.current
    if (!root) return

    let snap: Snap | null = null
    let removers: Array<() => void> = []

    const pasang = () => {
      if (!snap) return
      removers.forEach((fn) => fn())
      removers = []
      const sections = [...root.querySelectorAll<HTMLElement>('section[data-stage]')]
      const total = root.scrollHeight - window.innerHeight
      if (!sections.length || total <= 0) return

      // titik yang sama persis dengan `bounds` 3D -> animasi rampung tepat
      // saat scroll berhenti. Tidak ada align:'end'/'start' lagi, jadi tidak
      // ada dua titik berdekatan yang bisa saling mengalahkan.
      const titik = hitungTitik(sections, window.innerHeight, total)
      removers = titik.map((t) => snap!.add(t.px))
      // dasar dokumen: tanpa ini tidak bisa mencapai footer / akhir section 5
      const dasar = root.scrollHeight - window.innerHeight
      if (Math.abs(dasar - titik[titik.length - 1].px) > 1)
        removers.push(snap.add(dasar))
    }

    const lepas = () => {
      removers.forEach((fn) => fn())
      removers = []
      snap?.destroy()
      snap = null
    }

    // Lenis dibuat oleh efek induk (PublicLayout) yang berjalan SETELAH efek
    // ini, jadi jangan panggil getLenis() sekali. Berlangganan: begitu Lenis
    // ada snap dipasang; saat Lenis dilepas (navigasi/reduced-motion) snap
    // dibongkar lebih dulu.
    const unsub = onLenisChange((lenis) => {
      lepas()
      if (!lenis) return
      snap = new Snap(lenis, {
        type: 'proximity',
        // ambang besar supaya hampir selalu menempel
        distanceThreshold: '45%',
        debounce: 110,
        duration: 1.05,
        easing: (t: number) => 1 - Math.pow(1 - t, 3),
      })
      pasang()
    })

    // Diukur di 1440x900 dengan cache dimatikan: tinggi section TIDAK bergeser
    // saat font termuat ([900,900,900,1012,1350] konstan, docH 5363 tetap).
    // Jadi 3 timer 300/900/2000 ms dulu tidak memperbaiki apa pun -> dihapus.
    // Cukup: saat resize (teks reflow), dan saat font siap.
    const onResize = () => pasang()
    window.addEventListener('resize', onResize)
    document.fonts?.ready.then(pasang)

    return () => {
      unsub()
      window.removeEventListener('resize', onResize)
      lepas()
    }
  }, [reduced])

  useEffect(() => {
    const root = ref.current
    if (!root) return
    const sec = root.querySelector<HTMLElement>('section[data-stage="4"]')
    if (!sec) return
    // hanya aktif kalau section Ditimbang mengisi sebagian besar layar
    const io = new IntersectionObserver(
      ([e]) => setWeighing(e.isIntersecting && e.intersectionRatio > 0.45),
      { threshold: [0, 0.45, 0.7, 0.9, 1] }
    )
    io.observe(sec)
    return () => io.disconnect()
  }, [])

  const progress = useSpring(scrollYProgress, { stiffness: 80, damping: 24, mass: 0.45 })
  const [progressValue, setProgressValue] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setProgressValue(progress.get()), 50)
    return () => clearInterval(id)
  }, [progress])

  // Berat penuh tepat di titik snap section terakhir. Rentang hardcoded
  // [0.82, 1] membuat angka mentok di 1011 g walau timbangan sudah penuh.
  // bounds[3] = titik section Matang, weighProg = titik section Ditimbang.
  const weightStart = bounds.length === 5 ? bounds[3] : 0.78
  const weight = useTransform(progress, [weightStart, weighProg], [0, 1250])
  const weightText = useTransform(weight, (v) => `${Math.round(v)} g`)
  const barScale = useTransform(scrollYProgress, [0, 1], [0, 1])

  return (
    <PublicLayout hash="#/">
      {/* data-idle: penanda untuk verifikasi + pemicu CSS bila perlu */}
      <div ref={ref} className="relative" data-idle={idle ? '1' : '0'} data-prog={progressValue.toFixed(3)} data-weigh={weighing ? '1' : '0'} data-bounds={bounds.join(',')}>
        {!reduced && (
          <div className="pub-scene pointer-events-none sticky top-0 z-0 h-screen w-full">
            <Suspense fallback={<SceneSkeleton />}>
              {sceneReady ? (
                <GrapeScene
                  progress={progressValue}
                  reduced={reduced}
                  dark={dark}
                  bounds={bounds}
                  weighing={weighing}
                  onReady={() => setReady(true)}
                />
              ) : (
                <SceneSkeleton />
              )}
            </Suspense>
            <div
              className={`pub-glow right-[12%] top-[24%] h-[360px] w-[360px] transition-opacity duration-700 ${
                ready ? 'opacity-100' : 'opacity-0'
              }`}
              aria-hidden="true"
            />
            {/* loader tipis di atas canvas, hilang setelah frame pertama */}
            {!ready && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="flex flex-col items-center gap-4">
                  <span className="pub-loader" />
                  <span className="pub-label">Menyiapkan kebun…</span>
                </div>
              </div>
            )}
          </div>
        )}

        {reduced && <StaticVine />}

        <div className={`relative z-10 ${reduced ? '' : '-mt-[100vh]'}`}>
          {/* satu panel latar untuk seluruh alur: tidak ada sambungan antar
              section yang terbaca seperti gambar "kepotong" */}
          <div aria-hidden="true" className="pub-panel pointer-events-none" />
          <StageHero />
          <StagePaket db={db} />
          <StageTercatat />
          <StageCara />
          <StagePanen />
        </div>

        {!reduced && (
          <div className="pointer-events-none sticky bottom-0 z-20 -mt-20 px-6 pb-6 lg:px-12">
            <div className="mx-auto max-w-[1400px]">
              <div className="h-[1px] w-full bg-[var(--pub-line)]">
                <motion.div
                  style={{ scaleX: barScale, transformOrigin: 'left' }}
                  className="h-full w-full bg-[var(--pub-cream)]"
                />
              </div>
              <div
                className="mt-3 flex items-center justify-between"
                role="group"
                aria-label="Simulasi pertumbuhan dan penimbangan anggur"
              >
                <span className="pub-label">Benih → Ditimbang</span>
                <span className="pub-label">
                  Berat tercatat:{' '}
                  {/* angka berubah tiap frame; kalau dibacakan akan membanjiri
                      pembaca layar, jadi hanya versi statis yang diumumkan */}
                  <motion.span aria-hidden="true">{weightText}</motion.span>
                  <span className="sr-only">simulasi, mengikuti posisi gulir</span>
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  )
}

function SceneSkeleton() {
  return (
    <div className="absolute inset-0 flex items-center justify-end pr-[8%]">
      <div className="pub-glow h-[320px] w-[320px]" />
      <div className="h-[46vh] w-[30vw] max-w-sm rounded-full border border-[var(--pub-line)] opacity-30" />
    </div>
  )
}

function StaticVine() {
  return (
    <div className="pointer-events-none absolute inset-y-0 right-0 z-0 w-1/2">
      <div className="pub-glow right-[10%] top-[20%] h-[380px] w-[380px]" />
      <div className="relative mx-auto h-full w-[38vw] max-w-md">
        <div className="absolute left-1/2 top-[10%] h-[70%] w-[2px] -translate-x-1/2 bg-[#5c6b3f]/70" />
        {[0.12, 0.26, 0.4, 0.54].map((p, i) => (
          <div
            key={i}
            className="absolute h-3 w-16 rounded-full bg-[#6f8a4e]/80"
            style={{
              top: `${10 + p * 100}%`,
              left: i % 2 ? '50%' : 'auto',
              right: i % 2 ? 'auto' : '50%',
              transform: `rotate(${i % 2 ? -18 : 18}deg)`,
            }}
          />
        ))}
        <div className="absolute left-1/2 top-[62%] h-24 w-24 -translate-x-1/2">
          {[
            [0, 0], [14, 6], [-14, 6], [6, 18], [-6, 18],
            [18, 20], [-18, 20], [0, 30], [12, 32], [-12, 32], [0, 44],
          ].map(([x, y], i) => (
            <span
              key={i}
              className="absolute h-6 w-6 rounded-full"
              style={{
                left: `calc(50% + ${x}px - 12px)`,
                top: y,
                background: 'radial-gradient(circle at 32% 28%, #7d5a8c, #3a2246)',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
