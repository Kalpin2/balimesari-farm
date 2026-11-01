import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  CreditCard,
  Download,
  Leaf,
  LogOut,
  MapPin,
  QrCode,
  RotateCcw,
  Search,
  Star,
  Ticket,
  Users,
  X,
} from 'lucide-react'
import {
  KUOTA_DEFAULT,
  SESI,
  catat,
  jadwalDari,
  loadDB,
  nextId,
  paketDari,
  resetDB,
  pemesananLengkap,
  pengunjungDari,
  rupiah,
  saveDB,
  sisaKuota,
  tanggalIndo,
  tanggalSingkat,
  waktuIndo,
  type DB,
  type StatusPemesanan,
  type StatusTiket,
} from './data'
import PublicRouter from './public/PublicRouter'
import { ThemeToggle, useTheme } from './theme'

const VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260820_010308_b1636845-4c15-4ab6-b0c9-9a29bfb0c6e3.mp4'

const HAZE =
  'absolute inset-0 bg-[linear-gradient(100deg,rgba(247,250,246,0.82)_0%,rgba(247,250,246,0.5)_30%,rgba(247,250,246,0)_58%)]'

const linkCls =
  'text-sm text-brand-dark tracking-wide uppercase whitespace-nowrap hover:opacity-70 transition-opacity'

const inputCls =
  'w-full mt-1.5 rounded-lg border border-brand-dark/15 bg-white px-3 py-2.5 text-sm text-brand-dark outline-none focus:border-brand-green'
const labelCls = 'text-xs uppercase tracking-wider text-brand-dark/60'
const cardCls =
  'rounded-2xl border border-brand-dark/10 bg-white shadow-[0_1px_2px_rgba(29,122,36,0.06),0_12px_32px_-20px_rgba(29,122,36,0.45)]'

const btnPill =
  'inline-flex items-center justify-center gap-2 px-5 py-3 bg-brand-dark text-white text-sm uppercase tracking-wide rounded-full hover:bg-brand-green transition-colors disabled:opacity-40 disabled:pointer-events-none'
const btnGhost =
  'inline-flex items-center justify-center gap-2 px-5 py-3 border border-brand-dark/20 text-brand-dark text-sm uppercase tracking-wide rounded-full hover:bg-brand-light transition-colors'

/* ---------------- routing ---------------- */

function useRoute() {
  const [route, setRoute] = useState(() => window.location.hash.slice(1) || '/')
  useEffect(() => {
    const on = () => setRoute(window.location.hash.slice(1) || '/')
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

function go(path: string) {
  window.location.hash = path
  window.scrollTo(0, 0)
}

/* ---------------- state DB ---------------- */

function useDB() {
  const [db, setDb] = useState<DB>(() => loadDB())
  const update = (fn: (d: DB) => void) => {
    setDb((prev) => {
      const next: DB = JSON.parse(JSON.stringify(prev))
      fn(next)
      saveDB(next)
      return next
    })
  }
  return { db, update, setDb }
}

/* ---------------- navbar ---------------- */

function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    onScroll()
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  const items = [
    { label: 'Paket Wisata', href: '/paket' },
    { label: 'Cara Reservasi', href: '/cara' },
    { label: 'Cek Reservasi', href: '/cek' },
  ]

  const nav = (href: string) => {
    setOpen(false)
    go(href)
  }

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-[background-color,box-shadow,backdrop-filter] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          scrolled
            ? 'bg-brand-cream/92 backdrop-blur-md shadow-[0_1px_0_rgba(20,82,26,0.08)]'
            : 'bg-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="relative flex items-center h-16 md:h-20">
            <button
              onClick={() => nav('/')}
              className="flex items-center gap-2 shrink-0 animate-fade-down stagger-1"
            >
              <img
                src="/logo-mark.png"
                srcSet="/logo-mark.png 1x, /logo-mark@2x.png 2x"
                alt=""
                className="h-9 w-9 md:h-10 md:w-10 object-contain"
              />
              <span className="text-lg sm:text-xl text-brand-dark tracking-tight whitespace-nowrap">
                Bali Mesari Farm
              </span>
            </button>

            <div className="hidden lg:flex items-center gap-7 xl:gap-8 ml-10 xl:ml-14 shrink-0 animate-fade-down stagger-2">
              {items.map((it) => (
                <button key={it.href} onClick={() => nav(it.href)} className={linkCls}>
                  {it.label}
                </button>
              ))}
              <button onClick={() => nav('/admin')} className={linkCls}>
                Admin
              </button>
            </div>

            <div className="hidden lg:flex items-center ml-auto shrink-0 gap-3 animate-fade-down stagger-3">
              <ThemeToggle className="border-brand-dark/20 text-brand-dark hover:border-brand-dark" />
              <button
                onClick={() => nav('/reservasi')}
                className="inline-flex items-center px-5 py-2.5 bg-brand-dark text-[var(--color-white)] text-sm tracking-wide uppercase rounded-full hover:bg-brand-green transition-colors"
              >
                Reservasi
              </button>
            </div>

            <ThemeToggle className="lg:hidden ml-auto mr-3 h-10 w-10 border-brand-dark/20 text-brand-dark" />

            <button
              aria-label="Toggle menu"
              onClick={() => setOpen((v) => !v)}
              className="lg:hidden relative z-50 w-10 h-10"
            >
              <span
                className={`absolute left-1/2 -translate-x-1/2 top-[6px] w-6 h-[2px] bg-brand-dark rounded transition-all duration-300 ease-[cubic-bezier(0.68,-0.6,0.32,1.6)] ${
                  open ? 'rotate-45 translate-y-[5px]' : ''
                }`}
              />
              <span
                className={`absolute left-1/2 -translate-x-1/2 top-[13px] w-6 h-[2px] bg-brand-dark rounded transition-all duration-300 ease-[cubic-bezier(0.68,-0.6,0.32,1.6)] ${
                  open ? '-rotate-45' : ''
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      <div
        className={`lg:hidden fixed inset-0 bg-brand-cream z-40 transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className={`flex flex-col items-center justify-center h-full gap-7 transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] delay-100 ${
            open ? 'translate-y-0 opacity-100' : '-translate-y-8 opacity-0'
          }`}
        >
          {items.map((it) => (
            <button
              key={it.href}
              onClick={() => nav(it.href)}
              className="text-3xl text-brand-dark tracking-tight"
            >
              {it.label}
            </button>
          ))}
          <button onClick={() => nav('/admin')} className="text-3xl text-brand-dark tracking-tight">
            Admin
          </button>
          <button
            onClick={() => nav('/reservasi')}
            className="mt-3 inline-flex items-center px-8 py-3.5 bg-brand-dark text-white text-lg tracking-wide rounded-full"
          >
            Reservasi
          </button>
        </div>
      </div>
    </>
  )
}

/* ---------------- hero ---------------- */

function Hero() {
  return (
    <section className="relative w-full h-screen min-h-[700px] overflow-hidden bg-brand-cream">
      <div className="absolute inset-0">
        <video
          src={VIDEO_URL}
          autoPlay
          muted
          loop
          playsInline
          className="w-full h-full object-cover object-bottom"
        />
      </div>
      <div aria-hidden="true" className={HAZE} />

      <div className="relative z-10 flex flex-col items-start max-w-7xl mx-auto pt-28 md:pt-36 px-6 lg:px-8">
        <button
          onClick={() => go('/reservasi')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-brand-green/25 bg-white/70 backdrop-blur-sm hover:bg-white transition-colors mb-5 md:mb-6 animate-fade-up stagger-3"
        >
          <span className="text-sm text-brand-dark">
            Reservasi online dibuka. Kuota {KUOTA_DEFAULT} orang per sesi.
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-brand-dark" />
        </button>

        <h1 className="text-left text-3xl sm:text-4xl md:text-5xl lg:text-6xl text-brand-dark leading-[1.05] tracking-tight max-w-4xl animate-fade-up stagger-4">
          Satu sistem untuk merencanakan,
          <br className="hidden sm:block" /> memesan, dan mengelola kunjungan
        </h1>

        <div className="w-full mt-8 md:mt-10 animate-fade-up stagger-5">
          <p className="mb-6 flex items-center gap-2 text-left text-xs tracking-[0.25em] uppercase text-brand-dark/70 md:mb-8">
            <span className="h-[3px] w-6 rounded-full bg-brand-gold" />
            Agrowisata Kesiman, Denpasar Timur
          </p>
          <div className="flex flex-wrap items-center justify-start gap-6 md:gap-12 lg:gap-16 animate-fade-up stagger-6">
            <span className="text-lg md:text-xl lg:text-2xl text-brand-dark whitespace-nowrap font-playfair">
              Anggur
            </span>
            <span className="text-lg md:text-xl lg:text-2xl text-brand-dark whitespace-nowrap font-oswald uppercase">
              Sayur
            </span>
            <span className="text-lg md:text-xl lg:text-2xl text-brand-dark whitespace-nowrap font-montserrat">
              Lele
            </span>
            <span className="text-lg md:text-xl lg:text-2xl text-brand-dark whitespace-nowrap font-roboto-slab uppercase">
              Kambing
            </span>
            <span className="text-lg md:text-xl lg:text-2xl text-brand-dark whitespace-nowrap font-raleway">
              Bali Mesari
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------------- bagian umum ---------------- */

function Judul({ kecil, besar }: { kecil: string; besar: string }) {
  return (
    <>
      <p className="mb-4 flex items-center gap-2 text-xs tracking-[0.25em] uppercase text-brand-dark/50">
        <span className="h-[3px] w-6 rounded-full bg-brand-gold" />
        {kecil}
      </p>
      <h2 className="text-3xl md:text-4xl text-brand-dark tracking-tight max-w-2xl leading-tight">
        {besar}
      </h2>
    </>
  )
}

function Halaman({ children, sempit }: { children: React.ReactNode; sempit?: boolean }) {
  return (
    <section className="bg-brand-cream pt-28 md:pt-36 pb-24 min-h-screen">
      <div className={`mx-auto px-6 lg:px-8 ${sempit ? 'max-w-3xl' : 'max-w-7xl'}`}>
        {children}
      </div>
    </section>
  )
}

function Kartu({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`${cardCls} p-6 ${className}`}>{children}</div>
}

function Badge({ children, warna }: { children: React.ReactNode; warna: 'kuning' | 'hijau' | 'merah' | 'netral' }) {
  const map = {
    kuning: 'bg-brand-gold/25 text-brand-dark',
    hijau: 'bg-brand-green/15 text-brand-green',
    merah: 'bg-red-50 text-red-700',
    netral: 'bg-brand-light text-brand-dark/60',
  }
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs whitespace-nowrap ${map[warna]}`}>
      {children}
    </span>
  )
}

function statusWarna(s: string): 'kuning' | 'hijau' | 'merah' | 'netral' {
  if (s === 'lunas' || s === 'verified' || s === 'aktif') return 'hijau'
  if (s === 'batal' || s === 'ditolak' || s === 'digunakan') return 'merah'
  if (s === 'menunggu') return 'kuning'
  return 'netral'
}

/* ---------------- kartu paket ---------------- */

function KartuPaket({ db, id }: { db: DB; id: number }) {
  const p = paketDari(db, id)!
  return (
    <article className={`flex flex-col ${cardCls} p-6 transition-shadow hover:shadow-[0_2px_4px_rgba(29,122,36,0.08),0_18px_40px_-20px_rgba(29,122,36,0.55)]`}>
      <h3 className={`text-2xl text-brand-dark ${p.font}`}>{p.nama_paket}</h3>
      <p className="mt-3 text-sm text-brand-dark/70 leading-relaxed flex-1">{p.deskripsi}</p>
      <dl className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-brand-dark/60 uppercase tracking-wider">
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          60 menit
        </div>
        <div className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          Kuota {KUOTA_DEFAULT}
        </div>
      </dl>
      <div className="mt-6 flex items-center justify-between gap-3">
        <span className="text-sm text-brand-dark">
          {rupiah(p.harga)}
          <span className="text-brand-dark/50"> /orang</span>
        </span>
        <button
          onClick={() => go('/paket/' + p.id_paket)}
          className="inline-flex items-center gap-1 text-xs uppercase tracking-wide text-brand-dark hover:opacity-70"
        >
          Detail
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </article>
  )
}

function HalamanPaket({ db }: { db: DB }) {
  return (
    <Halaman>
      <Judul
        kecil="Paket wisata"
        besar="Empat paket agrowisata yang bisa dipesan per sesi."
      />
      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {db.paket_wisata
          .filter((p) => p.aktif)
          .map((p) => (
            <KartuPaket key={p.id_paket} db={db} id={p.id_paket} />
          ))}
      </div>
    </Halaman>
  )
}

function HalamanDetail({ db, id }: { db: DB; id: number }) {
  const p = paketDari(db, id)
  if (!p || !p.aktif)
    return (
      <Halaman sempit>
        <p className="text-brand-dark">Paket tidak ditemukan.</p>
        <button onClick={() => go('/paket')} className="mt-4 text-sm underline text-brand-dark">
          Kembali ke paket wisata
        </button>
      </Halaman>
    )

  return (
    <Halaman>
      <button
        onClick={() => go('/paket')}
        className="text-xs uppercase tracking-wider text-brand-dark/60 hover:opacity-70"
      >
        ← Paket wisata
      </button>

      <div className="mt-8 grid gap-12 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h1 className={`text-4xl md:text-5xl text-brand-dark ${p.font}`}>{p.nama_paket}</h1>
          <p className="mt-5 text-base text-brand-dark/70 leading-relaxed max-w-2xl">
            {p.deskripsi}
          </p>

          <h2 className="mt-10 text-xs tracking-[0.25em] uppercase text-brand-dark/50">
            Aktivitas
          </h2>
          <ul className="mt-4 space-y-2.5">
            {p.aktivitas.map((a) => (
              <li key={a} className="flex items-start gap-2.5 text-sm text-brand-dark/80">
                <Check className="w-4 h-4 mt-0.5 shrink-0 text-brand-green" />
                {a}
              </li>
            ))}
          </ul>

          <h2 className="mt-10 text-xs tracking-[0.25em] uppercase text-brand-dark/50">
            Fasilitas
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {p.fasilitas.map((f) => (
              <li
                key={f}
                className="rounded-full border border-brand-dark/15 px-3 py-1 text-xs text-brand-dark/70"
              >
                {f}
              </li>
            ))}
          </ul>
        </div>

        <aside className={`h-fit ${cardCls} p-6`}>
          <p className="text-xs uppercase tracking-wider text-brand-dark/50">Harga</p>
          <p className="mt-1 text-3xl text-brand-dark">{rupiah(p.harga)}</p>
          <p className="text-xs text-brand-dark/50">per orang</p>

          <div className="mt-6 space-y-2 text-sm text-brand-dark/70">
            <p className="flex items-center gap-2">
              <Clock className="w-4 h-4" /> 60 menit per sesi
            </p>
            <p className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4" /> 4 sesi per hari
            </p>
            <p className="flex items-center gap-2">
              <Users className="w-4 h-4" /> Kuota {KUOTA_DEFAULT} orang per sesi
            </p>
          </div>

          <button onClick={() => go('/reservasi/' + p.id_paket)} className={`mt-8 w-full ${btnPill}`}>
            Pesan paket ini
            <ArrowRight className="w-4 h-4" />
          </button>
          <p className="mt-3 text-[11px] leading-relaxed text-brand-dark/50">
            Pembayaran diverifikasi manual oleh pengelola. E-tiket diterbitkan setelah
            pembayaran berstatus lunas.
          </p>
        </aside>
      </div>
    </Halaman>
  )
}

function HalamanCara() {
  const langkah = [
    ['Pilih paket', 'Buka halaman paket wisata, lalu pilih salah satu dari empat paket.'],
    ['Tentukan jadwal', 'Pilih tanggal dan sesi kunjungan. Sisa kuota tampil langsung.'],
    ['Isi data pengunjung', 'Lengkapi nama, kontak, dan jumlah peserta. Sistem memvalidasi input.'],
    ['Bayar & unggah bukti', 'Lakukan pembayaran manual, lalu unggah bukti melalui halaman status.'],
    ['Verifikasi pengelola', 'Admin memverifikasi pembayaran. Status berubah menjadi lunas.'],
    ['Terima e-tiket', 'E-tiket dengan nomor dan kode QR terbit otomatis setelah lunas.'],
  ]
  return (
    <Halaman>
      <Judul kecil="Cara reservasi" besar="Enam langkah dari memilih paket sampai menerima e-tiket." />
      <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {langkah.map(([judul, isi], i) => (
          <li key={judul} className={`${cardCls} p-6`}>
            <span className="text-xs tracking-[0.2em] text-brand-dark/40">0{i + 1}</span>
            <h3 className="mt-3 text-lg text-brand-dark">{judul}</h3>
            <p className="mt-2 text-sm text-brand-dark/70 leading-relaxed">{isi}</p>
          </li>
        ))}
      </ol>

      <div className="mt-12 flex items-start gap-2 text-sm text-brand-dark/60">
        <MapPin className="w-4 h-4 mt-0.5" />
        Kelurahan Kesiman, Kecamatan Denpasar Timur, Kota Denpasar, Bali.
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <button onClick={() => go('/reservasi')} className={btnPill}>
          Mulai reservasi
          <ArrowRight className="w-4 h-4" />
        </button>
        <button onClick={() => go('/cek')} className={btnGhost}>
          Cek status reservasi
        </button>
      </div>
    </Halaman>
  )
}

/* ---------------- form reservasi ---------------- */

function HalamanReservasi({ db, update, paketAwal }: { db: DB; update: (fn: (d: DB) => void) => void; paketAwal?: number }) {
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
      const lama = d.pengunjung.find(
        (p) => p.email.toLowerCase() === email.trim().toLowerCase()
      )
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

  if (kode)
    return (
      <Halaman sempit>
        <Kartu className="p-8">
          <p className="text-xs tracking-[0.25em] uppercase text-brand-dark/50">
            Reservasi tercatat
          </p>
          <h1 className="mt-3 text-3xl text-brand-dark">Kode {kode} berhasil dibuat.</h1>
          <p className="mt-4 text-sm text-brand-dark/70 leading-relaxed">
            Simpan kode ini untuk memeriksa status. Reservasi berstatus{' '}
            <strong>menunggu</strong> sampai pembayaran diverifikasi pengelola.
          </p>
          <div className="mt-6 space-y-1 text-sm text-brand-dark/70">
            <p>Paket: {paket.nama_paket}</p>
            <p>
              Jadwal: {jadwal ? tanggalIndo(jadwal.tanggal) : '-'} · {jadwal?.jam_mulai}–
              {jadwal?.jam_selesai}
            </p>
            <p>Pengunjung: {jumlah} orang</p>
            <p>Total biaya: {rupiah(jumlah * paket.harga)}</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <button onClick={() => go('/status/' + kode)} className={btnPill}>
              Lanjut ke pembayaran
              <ArrowRight className="w-4 h-4" />
            </button>
            <button onClick={() => go('/paket')} className={btnGhost}>
              Paket lain
            </button>
          </div>
        </Kartu>
      </Halaman>
    )

  return (
    <Halaman>
      <Judul kecil="Form reservasi" besar="Isi data kunjungan, kuota dicek otomatis." />

      <form onSubmit={kirim} noValidate className="mt-10 grid gap-6 lg:grid-cols-[1.3fr_1fr] max-w-5xl items-start">
        <div className={`${cardCls} grid gap-5 p-6 sm:grid-cols-2`}>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="paket">
              Paket wisata
            </label>
            <select
              id="paket"
              value={idPaket}
              onChange={(e) => {
                setIdPaket(Number(e.target.value))
                setIdJadwal(null)
              }}
              className={inputCls}
            >
              {db.paket_wisata
                .filter((p) => p.aktif)
                .map((p) => (
                  <option key={p.id_paket} value={p.id_paket}>
                    {p.nama_paket} — {rupiah(p.harga)}/orang
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className={labelCls} htmlFor="tanggal">
              Tanggal kunjungan
            </label>
            <select
              id="tanggal"
              value={tanggalAktif}
              onChange={(e) => {
                setTgl(e.target.value)
                setIdJadwal(null)
              }}
              className={inputCls}
            >
              {perTanggal.map(([t, list]) => {
                const tersedia = list.filter((j) => sisaKuota(db, j.id_jadwal) > 0).length
                return (
                  <option key={t} value={t}>
                    {tanggalSingkat(t)} — {tersedia} sesi tersedia
                  </option>
                )
              })}
            </select>
          </div>

          <div>
            <label className={labelCls} htmlFor="sesi">
              Sesi kunjungan
            </label>
            <select
              id="sesi"
              value={idJadwal ?? ''}
              onChange={(e) => setIdJadwal(e.target.value ? Number(e.target.value) : null)}
              className={inputCls}
            >
              <option value="">Pilih sesi</option>
              {sesiTanggal.map((j) => {
                const s2 = sisaKuota(db, j.id_jadwal)
                return (
                  <option key={j.id_jadwal} value={j.id_jadwal} disabled={s2 < 1}>
                    {j.jam_mulai}–{j.jam_selesai} · {s2 < 1 ? 'kuota penuh' : `sisa ${s2}`}
                  </option>
                )
              })}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="nama">
              Nama lengkap
            </label>
            <input
              id="nama"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className={inputCls}
              placeholder="Nama penanggung jawab"
            />
          </div>

          <div>
            <label className={labelCls} htmlFor="hp">
              Nomor HP / WhatsApp
            </label>
            <input
              id="hp"
              value={noHp}
              onChange={(e) => setNoHp(e.target.value)}
              className={inputCls}
              placeholder="08xxxxxxxxxx"
            />
          </div>

          <div>
            <label className={labelCls} htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
              placeholder="nama@email.com"
            />
          </div>

          <div>
            <label className={labelCls} htmlFor="instansi">
              Instansi (opsional)
            </label>
            <input
              id="instansi"
              value={instansi}
              onChange={(e) => setInstansi(e.target.value)}
              className={inputCls}
              placeholder="Sekolah, komunitas, atau umum"
            />
          </div>

          <div>
            <label className={labelCls} htmlFor="jumlah">
              Jumlah pengunjung
            </label>
            <input
              id="jumlah"
              type="number"
              min={1}
              max={Math.max(1, sisa)}
              value={jumlah}
              onChange={(e) => setJumlah(Number(e.target.value))}
              className={inputCls}
            />
          </div>

          {error && (
            <p className="sm:col-span-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <aside className="h-fit space-y-4">
          <div className={`${cardCls} overflow-hidden`}>
            <div className="bg-brand-dark px-6 py-5 text-white">
              <p className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-white/60">
                <span className="h-[3px] w-5 rounded-full bg-brand-gold" />
                Ringkasan
              </p>
              <p className="mt-1.5 text-lg">{paket.nama_paket}</p>
              <p className="mt-1 text-sm text-white/70">
                {jadwal
                  ? `${tanggalSingkat(jadwal.tanggal)} · ${jadwal.jam_mulai}–${jadwal.jam_selesai}`
                  : 'Jadwal belum dipilih'}
              </p>
            </div>
            <div className="p-6">
              <dl className="space-y-3 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-brand-dark/50">Harga / orang</dt>
                  <dd className="text-brand-dark">{rupiah(paket.harga)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-brand-dark/50">Jumlah</dt>
                  <dd className="text-brand-dark">{jumlah || 0} orang</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-brand-dark/50">Sisa kuota</dt>
                  <dd className={idJadwal ? 'text-brand-dark' : 'text-brand-dark/40'}>
                    {idJadwal ? `${sisa} orang` : '—'}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 flex items-baseline justify-between border-t border-brand-dark/10 pt-4">
                <span className="text-xs uppercase tracking-wider text-brand-dark/50">
                  Total biaya
                </span>
                <span className="text-2xl text-brand-dark">
                  {rupiah((jumlah || 0) * paket.harga)}
                </span>
              </div>

              <button type="submit" className={`mt-5 w-full ${btnPill}`}>
                Kirim reservasi
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <p className="px-1 text-[11px] leading-relaxed text-brand-dark/50">
            Pembayaran belum terintegrasi payment gateway. Konfirmasi dilakukan manual oleh
            admin.
          </p>
        </aside>
      </form>
    </Halaman>
  )
}

/* ---------------- cek status ---------------- */

function HalamanCek() {
  const [kode, setKode] = useState('')
  return (
    <Halaman sempit>
      <Judul kecil="Cek reservasi" besar="Masukkan kode reservasi untuk melihat status." />
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (kode.trim()) go('/status/' + kode.trim().toUpperCase())
        }}
        className="mt-8 flex flex-col sm:flex-row gap-3 max-w-md"
      >
        <input
          value={kode}
          onChange={(e) => setKode(e.target.value)}
          placeholder="BMF-001"
          className="flex-1 rounded-lg border border-brand-dark/15 bg-white px-3 py-2.5 text-sm text-brand-dark outline-none focus:border-brand-green"
        />
        <button type="submit" className={btnPill}>
          <Search className="w-4 h-4" />
          Cari
        </button>
      </form>
      <p className="mt-4 text-xs text-brand-dark/50">
        Kode reservasi diberikan setelah form reservasi dikirim.
      </p>
    </Halaman>
  )
}

function HalamanStatus({ db, update, kode }: { db: DB; update: (fn: (d: DB) => void) => void; kode: string }) {
  const pem = db.pemesanan.find((p) => p.kode.toUpperCase() === kode.toUpperCase())
  const data = pem ? pemesananLengkap(db, pem.id_pemesanan) : null

  const [metode, setMetode] = useState('Transfer Bank BCA')
  const [rating, setRating] = useState(5)
  const [isi, setIsi] = useState('')
  const [pesan, setPesan] = useState('')

  if (!data)
    return (
      <Halaman sempit>
        <p className="text-brand-dark">Kode reservasi “{kode}” tidak ditemukan.</p>
        <button onClick={() => go('/cek')} className="mt-4 text-sm underline text-brand-dark">
          Coba kode lain
        </button>
      </Halaman>
    )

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

  return (
    <Halaman>
      <button
        onClick={() => go('/cek')}
        className="text-xs uppercase tracking-wider text-brand-dark/60 hover:opacity-70"
      >
        ← Cek reservasi
      </button>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl md:text-4xl text-brand-dark tracking-tight">
          {pemesanan.kode}
        </h1>
        <Badge warna={statusWarna(pemesanan.status)}>{pemesanan.status}</Badge>
        {tiket && <Badge warna={statusWarna(tiket.status)}>e-tiket {tiket.status}</Badge>}
      </div>

      {pesan && (
        <p className="mt-4 rounded-lg border border-brand-green/30 bg-brand-green/10 px-3 py-2 text-sm text-brand-dark">
          {pesan}
        </p>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <Kartu>
            <p className="text-xs uppercase tracking-wider text-brand-dark/50">Detail kunjungan</p>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2 text-sm">
              {[
                ['Paket', paket.nama_paket],
                ['Jadwal', `${tanggalIndo(jadwal.tanggal)}`],
                ['Sesi', `${jadwal.jam_mulai}–${jadwal.jam_selesai}`],
                ['Pengunjung', `${pemesanan.jumlah_pengunjung} orang`],
                ['Atas nama', pengunjung.nama],
                ['Kontak', `${pengunjung.no_hp} · ${pengunjung.email}`],
                ['Total biaya', rupiah(pemesanan.total_biaya)],
                ['Dipesan', waktuIndo(pemesanan.tanggal_pemesanan)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs uppercase tracking-wider text-brand-dark/45">{k}</dt>
                  <dd className="text-brand-dark">{v}</dd>
                </div>
              ))}
            </dl>
          </Kartu>

          {tiket ? (
            <Kartu>
              <p className="text-xs uppercase tracking-wider text-brand-dark/50">E-tiket</p>
              <div className="mt-4 flex flex-wrap items-center gap-5">
                <div className="flex flex-col items-center gap-1 rounded-xl border border-brand-dark/15 px-4 py-3">
                  <QrCode className="w-14 h-14 text-brand-dark" />
                  <span className="font-mono text-[10px] text-brand-dark/60">{tiket.kode_qr}</span>
                </div>
                <div className="text-sm text-brand-dark/70">
                  <p className="text-lg text-brand-dark">{tiket.nomor_tiket}</p>
                  <p>Status: {tiket.status}</p>
                  <p className="mt-1 text-xs text-brand-dark/50">
                    Tunjukkan e-tiket ini di pos penerimaan Bali Mesari Farm.
                  </p>
                  <button
                    onClick={() => window.print()}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-brand-dark hover:opacity-70"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Cetak / simpan PDF
                  </button>
                </div>
              </div>
            </Kartu>
          ) : (
            <Kartu>
              <p className="text-xs uppercase tracking-wider text-brand-dark/50">Pembayaran</p>
              {pembayaran?.waktu_bayar ? (
                <p className="mt-3 text-sm text-brand-dark/70">
                  Bukti dikirim {waktuIndo(pembayaran.waktu_bayar)} · status{' '}
                  <strong>{pembayaran.status}</strong>. E-tiket terbit setelah admin
                  memverifikasi.
                </p>
              ) : (
                <form onSubmit={bayar} className="mt-3 space-y-4 max-w-md">
                  <div>
                    <label className={labelCls} htmlFor="metode">
                      Metode pembayaran
                    </label>
                    <select
                      id="metode"
                      value={metode}
                      onChange={(e) => setMetode(e.target.value)}
                      className={inputCls}
                    >
                      <option>Transfer Bank BCA</option>
                      <option>Transfer Bank BRI</option>
                      <option>QRIS</option>
                      <option>Tunai di lokasi</option>
                    </select>
                  </div>
                  <p className="text-sm text-brand-dark/70">
                    Jumlah: <strong>{rupiah(pemesanan.total_biaya)}</strong>
                  </p>
                  <p className="text-xs text-brand-dark/50 leading-relaxed">
                    Prototipe: unggah bukti disimulasikan. Pada implementasi PHP, berkas
                    disimpan ke folder uploads dan dicatat di tabel pembayaran.
                  </p>
                  <button type="submit" disabled={!perluBayar} className={btnPill}>
                    <CreditCard className="w-4 h-4" />
                    Kirim bukti pembayaran
                  </button>
                </form>
              )}
            </Kartu>
          )}

          {tiket && (
            <Kartu>
              <p className="text-xs uppercase tracking-wider text-brand-dark/50">Ulasan</p>
              {ulasan ? (
                <div className="mt-3 text-sm text-brand-dark/70">
                  <div className="flex items-center gap-1 text-brand-green">
                    {Array.from({ length: ulasan.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-brand-green" />
                    ))}
                  </div>
                  <p className="mt-2">{ulasan.isi}</p>
                </div>
              ) : (
                <form onSubmit={kirimUlasan} className="mt-3 space-y-3 max-w-md">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        aria-label={`Beri ${n} bintang`}
                      >
                        <Star
                          className={`w-5 h-5 ${
                            n <= rating ? 'fill-brand-green text-brand-green' : 'text-brand-dark/25'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={isi}
                    onChange={(e) => setIsi(e.target.value)}
                    rows={2}
                    placeholder="Ceritakan pengalaman kunjungan"
                    className={inputCls}
                  />
                  <button type="submit" className={btnGhost}>
                    Kirim ulasan
                  </button>
                </form>
              )}
            </Kartu>
          )}
        </div>

        <aside className="h-fit space-y-4">
          <Kartu>
            <p className="text-xs uppercase tracking-wider text-brand-dark/50">Alur reservasi</p>
            <ol className="mt-4 space-y-3 text-sm">
              {[
                ['Reservasi dibuat', true],
                ['Bukti pembayaran diunggah', !!pembayaran?.waktu_bayar],
                ['Pembayaran diverifikasi admin', pembayaran?.status === 'verified'],
                ['E-tiket diterbitkan', !!tiket],
              ].map(([label, done]) => (
                <li key={String(label)} className="flex items-center gap-2.5">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center ${
                      done ? 'bg-brand-green text-white' : 'border border-brand-dark/20'
                    }`}
                  >
                    {done ? <Check className="w-3 h-3" /> : null}
                  </span>
                  <span className={done ? 'text-brand-dark' : 'text-brand-dark/50'}>
                    {label}
                  </span>
                </li>
              ))}
            </ol>
          </Kartu>
          <Kartu>
            <p className="text-xs uppercase tracking-wider text-brand-dark/50">Butuh bantuan?</p>
            <p className="mt-2 text-sm text-brand-dark/70 leading-relaxed">
              Hubungi pengelola Bali Mesari Farm di Kelurahan Kesiman, Denpasar Timur,
              dengan menyertakan kode {pemesanan.kode}.
            </p>
          </Kartu>
        </aside>
      </div>
    </Halaman>
  )
}

/* ---------------- admin ---------------- */

function LoginAdmin({ db, onLogin }: { db: DB; onLogin: (id: number) => void }) {
  const [username, setUsername] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')

  function masuk(e: React.FormEvent) {
    e.preventDefault()

    // ponytail: prototipe tanpa backend — kredensial tidak diverifikasi, asal
    // form terisi langsung masuk sebagai admin pertama. Ganti dengan query
    // `SELECT * FROM admin WHERE username=? AND password=?` saat backend siap.
    const a =
      db.admin.find((x) => x.username.toLowerCase() === username.trim().toLowerCase()) ?? db.admin[0]
    if (!a) {
      setErr('Data admin belum ada.')
      return
    }
    void pw
    sessionStorage.setItem('bmf_admin', String(a.id_admin))
    onLogin(a.id_admin)
  }

  return (
    <Halaman sempit>
      <p className="text-xs tracking-[0.25em] uppercase text-brand-dark/50">Halaman admin</p>
      <h1 className="mt-3 text-3xl text-brand-dark">Masuk sebagai pengelola</h1>
      <p className="mt-3 text-sm text-brand-dark/60">
        Kelola paket wisata, jadwal, kuota, verifikasi pembayaran, dan laporan kunjungan.
      </p>

      <form onSubmit={masuk} className="mt-8 space-y-4 max-w-sm">
        <div>
          <label className={labelCls} htmlFor="user">
            Username
          </label>
          <input
            id="user"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={inputCls}
            placeholder="admin"
          />
        </div>
        <div>
          <label className={labelCls} htmlFor="pw">
            Kata sandi
          </label>
          <input
            id="pw"
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            className={inputCls}
            placeholder="••••••••"
          />
        </div>
        {err && <p className="text-sm text-red-700">{err}</p>}
        <button type="submit" className={`w-full ${btnPill}`}>
          Masuk
        </button>
      </form>

      <p className="mt-6 text-xs text-brand-dark/40">
        Demo: <code className="text-brand-dark/70">admin</code> /{' '}
        <code className="text-brand-dark/70">mesari2026</code>
      </p>
    </Halaman>
  )
}

type TabAdmin = 'reservasi' | 'pembayaran' | 'jadwal' | 'paket' | 'pengunjung' | 'laporan' | 'notifikasi'

function Dashboard({
  db,
  update,
  onLogout,
}: {
  db: DB
  update: (fn: (d: DB) => void) => void
  onLogout: () => void
}) {
  const [tab, setTab] = useState<TabAdmin>('reservasi')

  const totalPengunjung = db.pemesanan
    .filter((p) => p.status !== 'batal')
    .reduce((n, p) => n + p.jumlah_pengunjung, 0)
  const totalPendapatan = db.pemesanan
    .filter((p) => p.status === 'lunas')
    .reduce((n, p) => n + p.total_biaya, 0)
  const perluVerif = db.pembayaran.filter((p) => p.status === 'menunggu' && p.waktu_bayar).length

  const tabs: [TabAdmin, string][] = [
    ['reservasi', 'Reservasi'],
    ['pembayaran', `Pembayaran${perluVerif ? ` (${perluVerif})` : ''}`],
    ['jadwal', 'Jadwal & Kuota'],
    ['paket', 'Paket Wisata'],
    ['pengunjung', 'Pengunjung'],
    ['laporan', 'Laporan'],
    ['notifikasi', 'Notifikasi'],
  ]

  function setPemesananStatus(id: number, status: StatusPemesanan) {
    update((d) => {
      const p = d.pemesanan.find((x) => x.id_pemesanan === id)!
      p.status = status
      catat(d, id, 'status', `Status ${p.kode} diubah menjadi ${status}.`)
    })
  }

  function verifikasi(idPembayaran: number, diterima: boolean) {
    update((d) => {
      const pb = d.pembayaran.find((x) => x.id_pembayaran === idPembayaran)!
      const pem = d.pemesanan.find((x) => x.id_pemesanan === pb.id_pemesanan)!
      pb.status = diterima ? 'verified' : 'ditolak'
      pem.status = diterima ? 'lunas' : 'menunggu'
      if (diterima && !d.tiket.some((t) => t.id_pemesanan === pem.id_pemesanan)) {
        const idTiket = nextId(d, 'tiket')
        d.tiket.push({
          id_tiket: idTiket,
          id_pemesanan: pem.id_pemesanan,
          nomor_tiket: `TKT-${pem.kode}-${String(idTiket).padStart(2, '0')}`,
          kode_qr: `BMF|${pem.kode}|${idTiket}`,
          status: 'aktif',
        })
        catat(d, pem.id_pemesanan, 'tiket', `E-tiket ${pem.kode} diterbitkan.`)
      }
      catat(
        d,
        pem.id_pemesanan,
        'verifikasi',
        `Pembayaran ${pem.kode} ${diterima ? 'diverifikasi' : 'ditolak'} oleh admin.`
      )
    })
  }

  function pakaiTiket(idTiket: number) {
    update((d) => {
      const t = d.tiket.find((x) => x.id_tiket === idTiket)!
      t.status = 'digunakan'
      catat(d, t.id_pemesanan, 'check-in', `Tiket ${t.nomor_tiket} ditandai digunakan.`)
    })
  }

  function ubahKuota(idJadwal: number, kuota: number) {
    update((d) => {
      const j = d.jadwal.find((x) => x.id_jadwal === idJadwal)!
      j.kuota = Math.max(1, kuota)
    })
  }

  function togglePaket(id: number) {
    update((d) => {
      const p = d.paket_wisata.find((x) => x.id_paket === id)!
      p.aktif = !p.aktif
    })
  }

  function ubahHarga(id: number, harga: number) {
    update((d) => {
      const p = d.paket_wisata.find((x) => x.id_paket === id)!
      p.harga = Math.max(0, harga)
    })
  }

  const rekapPaket = db.paket_wisata.map((p) => {
    const baris = db.pemesanan.filter((x) => {
      const j = jadwalDari(db, x.id_jadwal)
      return j?.id_paket === p.id_paket && x.status !== 'batal'
    })
    return {
      nama: p.nama_paket,
      transaksi: baris.length,
      orang: baris.reduce((n, x) => n + x.jumlah_pengunjung, 0),
      pendapatan: baris
        .filter((x) => x.status === 'lunas')
        .reduce((n, x) => n + x.total_biaya, 0),
    }
  })

  const jadwalTerpakai = db.jadwal
    .map((j) => ({ ...j, sisa: sisaKuota(db, j.id_jadwal) }))
    .filter((j) => j.sisa < j.kuota)
    .sort((a, b) => (a.tanggal + a.jam_mulai).localeCompare(b.tanggal + b.jam_mulai))

  function unduhCSV() {
    const head = ['kode', 'nama', 'paket', 'tanggal', 'sesi', 'jumlah', 'total', 'status']
    const rows = db.pemesanan.map((p) => {
      const data = pemesananLengkap(db, p.id_pemesanan)!
      return [
        p.kode,
        data.pengunjung.nama,
        data.paket.nama_paket,
        data.jadwal.tanggal,
        data.jadwal.jam_mulai,
        p.jumlah_pengunjung,
        p.total_biaya,
        p.status,
      ]
    })
    const csv = [head, ...rows].map((r) => r.join(';')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'laporan-kunjungan.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Halaman>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.25em] uppercase text-brand-dark/50">
            Dashboard pengelola
          </p>
          <h1 className="mt-2 text-3xl md:text-4xl text-brand-dark tracking-tight">
            Manajemen kunjungan
          </h1>
        </div>
        <button
          onClick={onLogout}
          className="inline-flex items-center gap-2 text-xs uppercase tracking-wider text-brand-dark/60 hover:opacity-70"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar
        </button>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Total reservasi', String(db.pemesanan.length)],
          ['Total pengunjung', String(totalPengunjung)],
          ['Menunggu verifikasi', String(perluVerif)],
          ['Pendapatan lunas', rupiah(totalPendapatan)],
        ].map(([k, v]) => (
          <div key={k} className={`${cardCls} p-5`}>
            <p className="text-xs uppercase tracking-wider text-brand-dark/50">{k}</p>
            <p className="mt-1 text-2xl text-brand-green">{v}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-full text-xs uppercase tracking-wider transition-colors ${
              tab === id
                ? 'bg-brand-dark text-white'
                : 'border border-brand-dark/15 text-brand-dark/70 hover:bg-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={`mt-6 ${cardCls} overflow-hidden`}>
        {tab === 'reservasi' &&
          (db.pemesanan.length === 0 ? (
            <p className="p-8 text-sm text-brand-dark/50">Belum ada reservasi masuk.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-brand-light/60 text-xs uppercase tracking-wider text-brand-dark/50">
                  <tr>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Pengunjung</th>
                    <th className="px-4 py-3">Paket</th>
                    <th className="px-4 py-3">Jadwal</th>
                    <th className="px-4 py-3">Jml</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {db.pemesanan.map((r) => {
                    const d = pemesananLengkap(db, r.id_pemesanan)!
                    return (
                      <tr key={r.id_pemesanan} className="border-t border-brand-dark/5">
                        <td className="px-4 py-3 text-brand-dark">{r.kode}</td>
                        <td className="px-4 py-3">
                          <p className="text-brand-dark">{d.pengunjung.nama}</p>
                          <p className="text-xs text-brand-dark/50">{d.pengunjung.no_hp}</p>
                        </td>
                        <td className="px-4 py-3 text-brand-dark/70">{d.paket.nama_paket}</td>
                        <td className="px-4 py-3 text-brand-dark/70">
                          {tanggalSingkat(d.jadwal.tanggal)}
                          <br />
                          <span className="text-xs">{d.jadwal.jam_mulai}</span>
                        </td>
                        <td className="px-4 py-3 text-brand-dark/70">{r.jumlah_pengunjung}</td>
                        <td className="px-4 py-3 text-brand-dark/70">{rupiah(r.total_biaya)}</td>
                        <td className="px-4 py-3">
                          <Badge warna={statusWarna(r.status)}>{r.status}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1.5">
                            {d.tiket?.status === 'aktif' && (
                              <button
                                onClick={() => pakaiTiket(d.tiket!.id_tiket)}
                                title="Check-in tiket"
                                className="p-1.5 rounded border border-brand-dark/15 hover:bg-brand-light"
                              >
                                <Ticket className="w-3.5 h-3.5 text-brand-green" />
                              </button>
                            )}
                            <button
                              onClick={() => setPemesananStatus(r.id_pemesanan, 'batal')}
                              title="Batalkan"
                              className="p-1.5 rounded border border-brand-dark/15 hover:bg-brand-light"
                            >
                              <X className="w-3.5 h-3.5 text-red-700" />
                            </button>
                            <button
                              onClick={() => go('/status/' + r.kode)}
                              title="Lihat"
                              className="p-1.5 rounded border border-brand-dark/15 hover:bg-brand-light"
                            >
                              <Search className="w-3.5 h-3.5 text-brand-dark" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {tab === 'pembayaran' &&
          (db.pembayaran.filter((p) => p.waktu_bayar).length === 0 ? (
            <p className="p-8 text-sm text-brand-dark/50">Belum ada bukti pembayaran diunggah.</p>
          ) : (
            <div className="divide-y divide-brand-dark/5">
              {db.pembayaran
                .filter((p) => p.waktu_bayar)
                .map((pb) => {
                  const d = pemesananLengkap(db, pb.id_pemesanan)!
                  return (
                    <div key={pb.id_pembayaran} className="flex flex-wrap items-center gap-4 p-4">
                      <div className="flex-1 min-w-[200px]">
                        <p className="text-sm text-brand-dark">
                          {d.pemesanan.kode} · {d.pengunjung.nama}
                        </p>
                        <p className="text-xs text-brand-dark/50">
                          {pb.metode} · {rupiah(pb.jumlah_bayar)} ·{' '}
                          {pb.waktu_bayar ? waktuIndo(pb.waktu_bayar) : '-'}
                        </p>
                        <p className="text-xs text-brand-dark/40">Bukti: {pb.bukti_bayar}</p>
                      </div>
                      <Badge warna={statusWarna(pb.status)}>{pb.status}</Badge>
                      {pb.status === 'menunggu' && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => verifikasi(pb.id_pembayaran, true)}
                            className="inline-flex items-center gap-1 rounded-full bg-brand-dark px-3 py-1.5 text-xs uppercase tracking-wide text-white hover:bg-brand-green"
                          >
                            <Check className="w-3.5 h-3.5" /> Verifikasi
                          </button>
                          <button
                            onClick={() => verifikasi(pb.id_pembayaran, false)}
                            className="inline-flex items-center gap-1 rounded-full border border-brand-dark/20 px-3 py-1.5 text-xs uppercase tracking-wide text-brand-dark hover:bg-brand-light"
                          >
                            <X className="w-3.5 h-3.5" /> Tolak
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
            </div>
          ))}

        {tab === 'jadwal' && (
          <div>
            <p className="px-4 pt-4 text-xs text-brand-dark/50">
              Hanya sesi yang sudah terpakai ditampilkan. Kuota dasar {KUOTA_DEFAULT} orang.
            </p>
            {jadwalTerpakai.length === 0 ? (
              <p className="p-8 text-sm text-brand-dark/50">Belum ada jadwal terpakai.</p>
            ) : (
              <div className="divide-y divide-brand-dark/5">
                {jadwalTerpakai.map((j) => (
                  <div key={j.id_jadwal} className="flex flex-wrap items-center gap-4 p-4">
                    <div className="flex-1 min-w-[180px]">
                      <p className="text-sm text-brand-dark">
                        {tanggalIndo(j.tanggal)} · {j.jam_mulai}
                      </p>
                      <p className="text-xs text-brand-dark/50">
                        {paketDari(db, j.id_paket)?.nama_paket}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-brand-dark/70">
                      <span>Kuota</span>
                      <input
                        type="number"
                        min={1}
                        value={j.kuota}
                        onChange={(e) => ubahKuota(j.id_jadwal, Number(e.target.value))}
                        className="w-20 rounded-lg border border-brand-dark/15 bg-white px-2 py-1.5 text-sm text-brand-dark outline-none focus:border-brand-green"
                      />
                      <span className="text-xs text-brand-dark/50">sisa {j.sisa}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'paket' && (
          <div className="divide-y divide-brand-dark/5">
            {db.paket_wisata.map((p) => (
              <div key={p.id_paket} className="flex flex-wrap items-center gap-4 p-4">
                <div className="flex-1 min-w-[200px]">
                  <p className="text-sm text-brand-dark">{p.nama_paket}</p>
                  <p className="text-xs text-brand-dark/50 line-clamp-2">{p.deskripsi}</p>
                </div>
                <div className="flex items-center gap-2 text-sm text-brand-dark/70">
                  <span>Harga</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={p.harga}
                    onChange={(e) => ubahHarga(p.id_paket, Number(e.target.value))}
                    className="w-28 rounded-lg border border-brand-dark/15 bg-white px-2 py-1.5 text-sm text-brand-dark outline-none focus:border-brand-green"
                  />
                </div>
                <button
                  onClick={() => togglePaket(p.id_paket)}
                  className={`rounded-full px-3 py-1.5 text-xs uppercase tracking-wide ${
                    p.aktif
                      ? 'bg-brand-green/15 text-brand-green'
                      : 'border border-brand-dark/20 text-brand-dark/50'
                  }`}
                >
                  {p.aktif ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === 'pengunjung' &&
          (db.pengunjung.length === 0 ? (
            <p className="p-8 text-sm text-brand-dark/50">Belum ada data pengunjung.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-brand-light/60 text-xs uppercase tracking-wider text-brand-dark/50">
                  <tr>
                    <th className="px-4 py-3">Nama</th>
                    <th className="px-4 py-3">No. HP</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Instansi</th>
                    <th className="px-4 py-3">Reservasi</th>
                  </tr>
                </thead>
                <tbody>
                  {db.pengunjung.map((p) => (
                    <tr key={p.id_pengunjung} className="border-t border-brand-dark/5">
                      <td className="px-4 py-3 text-brand-dark">{p.nama}</td>
                      <td className="px-4 py-3 text-brand-dark/70">{p.no_hp}</td>
                      <td className="px-4 py-3 text-brand-dark/70">{p.email}</td>
                      <td className="px-4 py-3 text-brand-dark/70">{p.instansi || '-'}</td>
                      <td className="px-4 py-3 text-brand-dark/70">
                        {db.pemesanan.filter((x) => x.id_pengunjung === p.id_pengunjung).length}x
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {tab === 'laporan' && (
          <div className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs uppercase tracking-wider text-brand-dark/50">
                Rekap kunjungan per paket
              </p>
              <button onClick={unduhCSV} className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-brand-dark hover:opacity-70">
                <Download className="w-3.5 h-3.5" />
                Unduh CSV
              </button>
            </div>
            <table className="mt-4 w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-brand-dark/50">
                <tr>
                  <th className="pb-3">Paket</th>
                  <th className="pb-3">Transaksi</th>
                  <th className="pb-3">Pengunjung</th>
                  <th className="pb-3">Pendapatan lunas</th>
                </tr>
              </thead>
              <tbody>
                {rekapPaket.map((r) => (
                  <tr key={r.nama} className="border-t border-brand-dark/5">
                    <td className="py-3 text-brand-dark">{r.nama}</td>
                    <td className="py-3 text-brand-dark/70">{r.transaksi}</td>
                    <td className="py-3 text-brand-dark/70">{r.orang} orang</td>
                    <td className="py-3 text-brand-dark/70">{rupiah(r.pendapatan)}</td>
                  </tr>
                ))}
                <tr className="border-t border-brand-dark/20">
                  <td className="py-3 text-brand-dark">Total</td>
                  <td className="py-3 text-brand-dark">{db.pemesanan.length}</td>
                  <td className="py-3 text-brand-dark">{totalPengunjung} orang</td>
                  <td className="py-3 text-brand-dark">{rupiah(totalPendapatan)}</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-4 text-xs text-brand-dark/40">
              Data ini menggantikan pembukuan manual yang sebelumnya belum tersedia.
            </p>
          </div>
        )}

        {tab === 'notifikasi' &&
          (db.log_notifikasi.length === 0 ? (
            <p className="p-8 text-sm text-brand-dark/50">Belum ada notifikasi.</p>
          ) : (
            <div className="divide-y divide-brand-dark/5">
              {db.log_notifikasi.map((n) => (
                <div key={n.id_log} className="flex flex-wrap items-baseline gap-3 p-4">
                  <Badge warna="netral">{n.jenis}</Badge>
                  <p className="flex-1 text-sm text-brand-dark/80">{n.isi_pesan}</p>
                  <p className="text-xs text-brand-dark/40">{waktuIndo(n.waktu)}</p>
                </div>
              ))}
            </div>
          ))}
      </div>
    </Halaman>
  )
}

/* ---------------- footer ---------------- */

function Footer() {
  return (
    <footer className="border-t-2 border-brand-gold bg-brand-dark text-white/80">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-12 grid gap-8 sm:grid-cols-3">
        <div>
          <div className="flex items-center gap-2">
            <img src="/logo-mark.png" alt="" className="h-7 w-7 object-contain" />
            <span className="text-lg text-white">Bali Mesari Farm</span>
          </div>
          <p className="mt-3 text-sm text-white/60 leading-relaxed">
            Agrowisata anggur, sayur, lele, dan peternakan kambing di Kesiman,
            Denpasar Timur.
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-white/40">Halaman</p>
          <div className="mt-3 flex flex-col gap-2 text-sm">
            {[
              ['Paket Wisata', '/paket'],
              ['Cara Reservasi', '/cara'],
              ['Form Reservasi', '/reservasi'],
              ['Cek Reservasi', '/cek'],
              ['Admin', '/admin'],
            ].map(([label, href]) => (
              <button key={href} onClick={() => go(href)} className="text-left hover:text-white">
                {label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider text-white/40">Kontak</p>
          <p className="mt-3 text-sm text-white/60 flex items-start gap-2">
            <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
            Kelurahan Kesiman, Kecamatan Denpasar Timur, Kota Denpasar, Bali
          </p>
          <p className="mt-2 text-sm text-white/60 flex items-center gap-2">
            <Clock className="w-4 h-4" /> Sesi 09:00 · 11:00 · 13:00 · 15:00
          </p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-white/40">
            Prototipe Sistem Informasi Reservasi dan Manajemen Kunjungan Agrowisata Berbasis
            Web — Kelompok 5, D4 Teknologi Rekayasa Perangkat Lunak, Politeknik Negeri Bali.
          </p>
          <button
            onClick={() => {
              if (!confirm('Hapus semua data demo dan mulai dari awal?')) return
              resetDB()
              window.location.hash = '/'
              window.location.reload()
            }}
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-white/40 hover:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset data demo
          </button>
        </div>
      </div>
    </footer>
  )
}

/* ---------------- app ---------------- */

export default function App() {
  const route = useRoute()
  useTheme()
  const { db, update } = useDB()
  const [idAdmin, setIdAdmin] = useState<number | null>(() => {
    const v = sessionStorage.getItem('bmf_admin')
    return v ? Number(v) : null
  })

  const parts = route.split('/').filter(Boolean)

  // Admin: layout, komponen, dan tema lama — tidak berubah sama sekali.
  if (parts[0] === 'admin') {
    return (
      <div className="font-helvetica-neue bg-brand-cream">
        <Navbar />
        {idAdmin !== null ? (
          <Dashboard
            db={db}
            update={update}
            onLogout={() => {
              sessionStorage.removeItem('bmf_admin')
              setIdAdmin(null)
            }}
          />
        ) : (
          <LoginAdmin db={db} onLogin={setIdAdmin} />
        )}
        <Footer />
      </div>
    )
  }

  // Semua halaman publik: satu layout gelap bersama.
  return <PublicRouter route={route} db={db} update={update} />
}
