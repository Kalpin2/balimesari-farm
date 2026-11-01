// Bali Mesari Farm — Figma design import
// Membuat 4 frame: Beranda, Paket Wisata, Form Reservasi, Admin Dashboard.
// Jalankan lewat Plugins → Development → Import plugin from manifest.

/* ---------------- token ---------------- */

const C = {
  dark: '#14521a',
  green: '#1a7a24',
  mid: '#2e8c33',
  gold: '#fdd30b',
  lilac: '#eac1f9',
  light: '#eef5ec',
  cream: '#f7faf6',
  white: '#ffffff',
  ink: '#0f1a10',
  mute: '#5f6f60',
  line: '#dbe6da',
  canvas: '#f4f7f3',
  amberBg: '#fdf3cd',
  redBg: '#fdeceb',
  redText: '#b3261e',
}

const W = 1440

function rgb(hex) {
  const h = hex.replace('#', '')
  return {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255,
  }
}

function solid(hex, opacity) {
  return { type: 'SOLID', color: rgb(hex), opacity: opacity === undefined ? 1 : opacity }
}

const FONTS = {
  reg: { family: 'Inter', style: 'Regular' },
  med: { family: 'Inter', style: 'Medium' },
  semi: { family: 'Inter', style: 'Semi Bold' },
  bold: { family: 'Inter', style: 'Bold' },
}

async function loadFonts() {
  await Promise.all(Object.values(FONTS).map((f) => figma.loadFontAsync(f)))
}

/* ---------------- helper ---------------- */

function frame(name, w, h, opts) {
  const o = opts || {}
  const f = figma.createFrame()
  f.name = name
  f.resize(w, h)
  f.fills = o.fill === null ? [] : [solid(o.fill || C.white)]
  f.cornerRadius = o.radius || 0
  if (o.stroke) {
    f.strokes = [solid(o.stroke)]
    f.strokeWeight = o.strokeWeight || 1
    f.strokeAlign = 'INSIDE'
  }
  f.clipsContent = o.clip === undefined ? false : o.clip
  if (o.shadow) {
    f.effects = [
      {
        type: 'DROP_SHADOW',
        color: { r: rgb(C.green).r, g: rgb(C.green).g, b: rgb(C.green).b, a: 0.1 },
        offset: { x: 0, y: 12 },
        radius: 32,
        spread: -20,
        visible: true,
        blendMode: 'NORMAL',
      },
    ]
  }
  return f
}

function txt(str, o) {
  const opt = o || {}
  const t = figma.createText()
  t.fontName = FONTS[opt.weight || 'reg']
  t.characters = str
  t.fontSize = opt.size || 14
  t.fills = [solid(opt.color || C.dark, opt.opacity)]
  if (opt.lineHeight) t.lineHeight = { unit: 'PERCENT', value: opt.lineHeight }
  if (opt.tracking !== undefined) t.letterSpacing = { unit: 'PERCENT', value: opt.tracking }
  if (opt.upper) t.textCase = 'UPPER'
  t.textAutoResize = 'HEIGHT'
  if (opt.width) t.resize(opt.width, 10)
  return t
}

function place(parent, node, x, y) {
  parent.appendChild(node)
  node.x = x
  node.y = y
  return node
}

function stack(parent, o) {
  const f = frame(o.name || 'stack', o.w || 100, o.h || 100, o)
  if (parent && typeof parent.appendChild === 'function') parent.appendChild(f)
  f.layoutMode = o.dir || 'VERTICAL'
  f.primaryAxisSizingMode = o.hug ? 'AUTO' : 'FIXED'
  f.counterAxisSizingMode = o.hugW ? 'AUTO' : 'FIXED'
  f.itemSpacing = o.gap === undefined ? 0 : o.gap
  f.paddingTop = o.pt || 0
  f.paddingBottom = o.pb || 0
  f.paddingLeft = o.pl || 0
  f.paddingRight = o.pr || 0
  f.primaryAxisAlignItems = o.main || 'MIN'
  f.counterAxisAlignItems = o.cross || 'MIN'
  return f
}

function swatch(label, hex) {
  const row = figma.createFrame()
  row.layoutMode = 'HORIZONTAL'
  row.primaryAxisSizingMode = 'AUTO'
  row.counterAxisSizingMode = 'AUTO'
  row.counterAxisAlignItems = 'CENTER'
  row.itemSpacing = 10
  row.fills = []
  const box = figma.createRectangle()
  box.resize(28, 28)
  box.cornerRadius = 6
  box.fills = [solid(hex)]
  if (hex === C.white) {
    box.strokes = [solid(C.line)]
    box.strokeWeight = 1
  }
  row.appendChild(box)
  row.appendChild(txt(label + '  ' + hex, { size: 11, color: C.mute }))
  return row
}

/* ---------------- komponen ---------------- */

function navbar(w, opts) {
  const o = opts || {}
  const bar = frame('Navbar', w, 80, { fill: o.transparent ? null : C.cream })
  if (o.transparent) bar.fills = []

  const logo = figma.createRectangle()
  logo.name = 'Logo'
  logo.resize(40, 40)
  logo.cornerRadius = 0
  const img = figma.createImage(figma.base64Decode(LOGO_B64))
  logo.fills = [{ type: 'IMAGE', imageHash: img.hash, scaleMode: 'FIT' }]
  place(bar, logo, 32, 20)

  place(bar, txt('Bali Mesari Farm', { size: 20, color: C.dark }), 84, 28)

  let x = 300
  ;['Paket Wisata', 'Cara Reservasi', 'Cek Reservasi', 'Admin'].forEach((l) => {
    const t = txt(l.toUpperCase(), { size: 13, color: C.dark, tracking: 2 })
    place(bar, t, x, 32)
    x += t.width + 32
  })

  const cta = frame('CTA Reservasi', 150, 40, { fill: C.dark, radius: 20 })
  cta.layoutMode = 'HORIZONTAL'
  cta.primaryAxisAlignItems = 'CENTER'
  cta.counterAxisAlignItems = 'CENTER'
  cta.appendChild(txt('RESERVASI', { size: 12, color: C.white, tracking: 3, weight: 'med' }))
  place(bar, cta, w - 32 - 150, 20)

  return bar
}

function card(name, w, h, o) {
  const opt = o || {}
  return frame(name, w, h, {
    fill: opt.fill || C.white,
    radius: opt.radius === undefined ? 16 : opt.radius,
    stroke: opt.stroke || C.line,
    shadow: opt.shadow === undefined ? true : opt.shadow,
  })
}

function pill(label, o) {
  const opt = o || {}
  const f = frame(opt.name || 'pill', 10, 26, { fill: opt.bg || C.light, radius: 13 })
  f.layoutMode = 'HORIZONTAL'
  f.primaryAxisSizingMode = 'AUTO'
  f.counterAxisSizingMode = 'AUTO'
  f.paddingLeft = 10
  f.paddingRight = 10
  f.paddingTop = 5
  f.paddingBottom = 5
  f.appendChild(txt(label, { size: 11, color: opt.color || C.dark, weight: 'med' }))
  return f
}

function sectionLabel(str, parent) {
  const row = stack(parent, { name: 'label', dir: 'HORIZONTAL', hug: true, hugW: true, gap: 10, cross: 'CENTER' })
  row.fills = []
  const dash = figma.createRectangle()
  dash.resize(24, 3)
  dash.cornerRadius = 2
  dash.fills = [solid(C.gold)]
  row.appendChild(dash)
  row.appendChild(txt(str.toUpperCase(), { size: 11, color: C.mute, tracking: 22 }))
  return row
}

/* ---------------- 01 Beranda ---------------- */

function beranda() {
  const f = frame('01 Beranda', W, 900, { fill: C.cream, clip: true })

  // 1. area video (placeholder datar — video Figma tidak bisa di-embed via plugin)
  const hero = frame('Hero video', W, 820, { fill: '#e6eee3' })
  place(f, hero, 0, 0)
  place(hero, txt('[ video hero CloudFront · object-cover object-bottom ]', { size: 11, color: C.mute }), 32, 782)

  // 2. haze cream kiri → transparan kanan
  const haze = frame('Haze cream [overlay]', 900, 820, { fill: null })
  haze.fills = [
    {
      type: 'GRADIENT_LINEAR',
      gradientTransform: [[1, 0, 0], [0, 1, 0]],
      gradientStops: [
        { position: 0, color: { ...rgb(C.cream), a: 0.9 } },
        { position: 0.55, color: { ...rgb(C.cream), a: 0 } },
      ],
    },
  ]
  place(f, haze, 0, 0)

  // 3. konten hero — satu stack, semua jarak eksplisit
  const content = stack(f, { name: 'Hero content', w: 880, hug: true, gap: 24 })
  content.x = 32
  content.y = 104
  content.fills = []

  // pill pengumuman
  const pillRow = frame('Pill pengumuman', 480, 40, { fill: C.white, radius: 20, stroke: C.green })
  pillRow.fills = [solid(C.white, 0.7)]
  pillRow.layoutMode = 'HORIZONTAL'
  pillRow.primaryAxisSizingMode = 'AUTO'
  pillRow.counterAxisSizingMode = 'AUTO'
  pillRow.counterAxisAlignItems = 'CENTER'
  pillRow.paddingLeft = 16
  pillRow.paddingRight = 16
  pillRow.paddingTop = 10
  pillRow.paddingBottom = 10
  pillRow.itemSpacing = 8
  pillRow.appendChild(txt('Reservasi online dibuka. Kuota 15 orang per sesi.', { size: 13, color: C.dark }))
  content.appendChild(pillRow)

  // headline
  content.appendChild(
    txt('Satu sistem untuk merencanakan,', { size: 58, color: C.dark, lineHeight: 105, width: 880 })
  )
  content.appendChild(
    txt('memesan, dan mengelola kunjungan', { size: 58, color: C.dark, lineHeight: 105, width: 880 })
  )

  // label lokasi
  const loc = stack(content, { name: 'Lokasi', dir: 'HORIZONTAL', hug: true, hugW: true, gap: 10, cross: 'CENTER' })
  loc.fills = []
  const dash1 = figma.createRectangle()
  dash1.resize(24, 3)
  dash1.cornerRadius = 2
  dash1.fills = [solid(C.gold)]
  loc.appendChild(dash1)
  loc.appendChild(txt('AGROWISATA KESIMAN, DENPASAR TIMUR', { size: 11, color: C.mute, tracking: 22 }))

  // baris wordmark
  const words = stack(content, { name: 'Wordmark', dir: 'HORIZONTAL', hug: true, hugW: true, gap: 44, cross: 'CENTER' })
  words.fills = []
  ;[
    ['Anggur', 'reg'],
    ['SAYUR', 'med'],
    ['Lele', 'semi'],
    ['KAMBING', 'semi'],
    ['Bali Mesari', 'semi'],
  ].forEach(([label, weight]) => {
    words.appendChild(txt(label, { size: 22, color: C.dark, weight: weight }))
  })

  return f
}

/* ---------------- 02 Paket Wisata ---------------- */

function paket() {
  const f = frame('02 Paket Wisata', W, 1100, { fill: C.cream })

  const inner = stack(f, { name: 'Isi halaman', w: W - 64, hug: true, gap: 40 })
  inner.x = 32
  inner.y = 152
  inner.fills = []

  const head = stack(inner, { name: 'Judul', w: W - 64, hug: true, gap: 12 })
  head.fills = []
  head.appendChild(sectionLabel('Paket wisata', head))
  head.appendChild(txt('Empat paket agrowisata yang bisa dipesan per sesi.', { size: 36, color: C.dark, width: 820 }))

  const grid = stack(inner, { name: 'Grid paket', w: W - 64, dir: 'HORIZONTAL', hug: true, gap: 20 })
  grid.fills = []

  const data = [
    ['Kebun Anggur', 'Tur kebun anggur impor seluas 13 are dengan sekitar 30 varietas dan 150 pohon, dipandu pengelola.', 'Rp25.000'],
    ['Kebun Sayur', 'Belajar menanam dan memanen sayur harian langsung dari bedeng kebun Bali Mesari Farm.', 'Rp15.000'],
    ['Budi Daya Lele', 'Mengenal kolam lele dan proses pembesaran ikan, cocok untuk pengunjung anak-anak.', 'Rp15.000'],
    ['Peternakan Kambing', 'Berinteraksi langsung dengan kambing ternak, memberi pakan, dan mengenal kandang.', 'Rp20.000'],
  ]

  data.forEach(([nama, desc, harga]) => {
    const c = card(nama, 331, 300)
    c.layoutMode = 'VERTICAL'
    c.primaryAxisSizingMode = 'FIXED'
    c.counterAxisSizingMode = 'FIXED'
    c.paddingTop = 24
    c.paddingBottom = 24
    c.paddingLeft = 24
    c.paddingRight = 24
    c.itemSpacing = 12
    grid.appendChild(c)

    c.appendChild(txt(nama, { size: 22, color: C.dark }))
    c.appendChild(txt(desc, { size: 13, color: C.mute, lineHeight: 145, width: 283 }))
    c.appendChild(txt('60 MENIT · KUOTA 15 ORANG', { size: 10, color: C.mute, tracking: 12 }))

    const foot = stack(c, { name: 'Harga', dir: 'HORIZONTAL', w: 283, hug: true, gap: 8, cross: 'CENTER' })
    foot.fills = []
    foot.appendChild(txt(harga, { size: 15, color: C.dark, weight: 'med' }))
    foot.appendChild(txt('/orang', { size: 12, color: C.mute }))
  })

  return f
}

/* ---------------- 03 Form Reservasi ---------------- */

function inputBox(label, value, placeholder) {
  const wrap = stack(null, { name: label, w: 324, hug: true, gap: 6 })
  wrap.fills = []
  wrap.appendChild(txt(label, { size: 10, color: C.mute, tracking: 14 }))
  const box = frame('field', 324, 44, { fill: C.white, radius: 8, stroke: C.line })
  box.layoutMode = 'HORIZONTAL'
  box.primaryAxisSizingMode = 'FIXED'
  box.counterAxisSizingMode = 'FIXED'
  box.counterAxisAlignItems = 'CENTER'
  box.paddingLeft = 12
  box.paddingRight = 12
  box.appendChild(txt(value, { size: 13, color: placeholder ? C.mute : C.dark }))
  wrap.appendChild(box)
  return wrap
}

function reservasi() {
  const f = frame('03 Form Reservasi', W, 900, { fill: C.cream })

  const inner = stack(f, { name: 'Isi halaman', w: W - 64, hug: true, gap: 40 })
  inner.x = 32
  inner.y = 152
  inner.fills = []

  const head = stack(inner, { name: 'Judul', w: W - 64, hug: true, gap: 12 })
  head.fills = []
  head.appendChild(sectionLabel('Form reservasi', head))
  head.appendChild(txt('Isi data kunjungan, kuota dicek otomatis.', { size: 36, color: C.dark, width: 820 }))

  const cols = stack(inner, { name: 'Kolom', w: W - 64, dir: 'HORIZONTAL', hug: true, gap: 28 })
  cols.fills = []
  cols.counterAxisAlignItems = 'MIN'

  /* kiri: kartu form */
  const form = card('Kartu form', 760, 604)
  cols.appendChild(form)
  const formInner = stack(form, { name: 'fields', w: 712, hug: true, gap: 20 })
  formInner.x = 24
  formInner.y = 24
  formInner.fills = []

  const rowsDef = [
    [
      ['PAKET WISATA', 'Kebun Anggur — Rp25.000/orang', false],
      ['TANGGAL KUNJUNGAN', '27 Okt 2026 — 4 sesi tersedia', false],
    ],
    [
      ['SESI KUNJUNGAN', 'Pilih sesi', true],
      ['NAMA LENGKAP', 'Nama penanggung jawab', true],
    ],
    [
      ['NOMOR HP / WHATSAPP', '08xxxxxxxxxx', true],
      ['EMAIL', 'nama@email.com', true],
    ],
    [
      ['INSTANSI (OPSIONAL)', 'Sekolah, komunitas, atau umum', true],
      ['JUMLAH PENGUNJUNG', '2', false],
    ],
  ]

  rowsDef.forEach((pair) => {
    const row = stack(formInner, { name: 'baris', w: 712, dir: 'HORIZONTAL', hug: true, gap: 64 })
    row.fills = []
    pair.forEach(([label, value, ph]) => row.appendChild(inputBox(label, value, ph)))
  })

  formInner.appendChild(inputBox('CATATAN (OPSIONAL)', 'Permintaan khusus, jumlah kursi roda, dsb.', true))

  /* kanan: panel ringkasan */
  const panel = card('Panel ringkasan', 480, 424)
  cols.appendChild(panel)

  const head2 = frame('Header gelap', 480, 130, { fill: C.dark })
  head2.topLeftRadius = 16
  head2.topRightRadius = 16
  head2.bottomLeftRadius = 0
  head2.bottomRightRadius = 0
  place(panel, head2, 0, 0)

  const hl = stack(head2, { name: 'label', dir: 'HORIZONTAL', hug: true, hugW: true, gap: 8, cross: 'CENTER' })
  hl.fills = []
  hl.x = 24
  hl.y = 24
  const dash2 = figma.createRectangle()
  dash2.resize(20, 3)
  dash2.cornerRadius = 2
  dash2.fills = [solid(C.gold)]
  hl.appendChild(dash2)
  hl.appendChild(txt('RINGKASAN', { size: 10, color: C.white, tracking: 20, opacity: 0.6 }))

  place(head2, txt('Kebun Anggur', { size: 20, color: C.white }), 24, 58)
  place(head2, txt('27 Okt 2026 · 09:00–10:00', { size: 13, color: C.white, opacity: 0.7 }), 24, 90)

  const body = stack(panel, { name: 'rincian', w: 432, hug: true, gap: 12 })
  body.x = 24
  body.y = 154
  body.fills = []

  ;[
    ['Harga / orang', 'Rp25.000'],
    ['Jumlah', '3 orang'],
    ['Sisa kuota', '12 orang'],
  ].forEach(([k, v]) => {
    const r = stack(body, { name: k, w: 432, dir: 'HORIZONTAL', hug: true, main: 'SPACE_BETWEEN' })
    r.fills = []
    r.appendChild(txt(k, { size: 13, color: C.mute }))
    r.appendChild(txt(v, { size: 13, color: C.dark }))
  })

  const divider = figma.createRectangle()
  divider.resize(432, 1)
  divider.fills = [solid(C.line)]
  body.appendChild(divider)

  const totalRow = stack(body, { name: 'total', w: 432, dir: 'HORIZONTAL', hug: true, main: 'SPACE_BETWEEN', cross: 'CENTER' })
  totalRow.fills = []
  totalRow.appendChild(txt('TOTAL BIAYA', { size: 10, color: C.mute, tracking: 14 }))
  totalRow.appendChild(txt('Rp75.000', { size: 24, color: C.dark }))

  const btn = frame('Tombol kirim', 432, 48, { fill: C.dark, radius: 24 })
  btn.layoutMode = 'HORIZONTAL'
  btn.primaryAxisSizingMode = 'FIXED'
  btn.counterAxisSizingMode = 'FIXED'
  btn.primaryAxisAlignItems = 'CENTER'
  btn.counterAxisAlignItems = 'CENTER'
  btn.appendChild(txt('KIRIM RESERVASI', { size: 12, color: C.white, tracking: 25, weight: 'med' }))
  body.appendChild(btn)

  return f
}

/* ---------------- 04 Admin Dashboard ---------------- */

function admin() {
  const f = frame('04 Admin Dashboard', W, 1024, { fill: C.canvas, clip: true })

  /* sidebar */
  const sb = frame('Sidebar', 264, 1024, { fill: C.white })
  sb.strokes = []
  place(f, sb, 0, 0)
  const sbLine = figma.createRectangle()
  sbLine.resize(1, 1024)
  sbLine.fills = [solid(C.line)]
  place(sb, sbLine, 263, 0)

  const logo = figma.createRectangle()
  logo.resize(32, 32)
  logo.fills = [{ type: 'IMAGE', imageHash: figma.createImage(figma.base64Decode(LOGO_B64)).hash, scaleMode: 'FIT' }]
  place(sb, logo, 24, 24)
  place(sb, txt('Bali Mesari', { size: 17, color: C.dark, weight: 'semi' }), 66, 26)
  place(sb, txt('FARM', { size: 9, color: C.mute, tracking: 40 }), 67, 44)

  place(sb, txt('MENU', { size: 9, color: C.mute, tracking: 30 }), 24, 100)

  const nav = [
    ['Reservasi', true],
    ['Pembayaran', false],
    ['Jadwal & Kuota', false],
    ['Paket Wisata', false],
    ['Pengunjung', false],
    ['Laporan', false],
    ['Notifikasi', false],
  ]

  nav.forEach(([label, active], i) => {
    const y = 124 + i * 44
    if (active) {
      const bg = frame('aktif', 216, 36, { fill: '#e9f2e7', radius: 10 })
      place(sb, bg, 24, y)
      const bar = figma.createRectangle()
      bar.resize(3, 20)
      bar.cornerRadius = 2
      bar.fills = [solid(C.green)]
      place(bg, bar, 0, 8)
    }
    const dot = figma.createEllipse()
    dot.resize(16, 16)
    dot.fills = []
    dot.strokes = [solid(active ? C.green : C.mute)]
    dot.strokeWeight = 1.5
    place(sb, dot, 36, y + 10)
    place(sb, txt(label, { size: 13, color: active ? C.dark : C.mute, weight: active ? 'med' : 'reg' }), 62, y + 9)
  })

  place(sb, txt('AKUN', { size: 9, color: C.mute, tracking: 30 }), 24, 470)
  const acct = frame('profil', 216, 60, { fill: C.cream, radius: 12 })
  place(sb, acct, 24, 492)
  const av = figma.createEllipse()
  av.resize(32, 32)
  av.fills = [solid(C.green)]
  place(acct, av, 12, 14)
  place(acct, txt('Wayan Gede', { size: 12, color: C.dark, weight: 'med' }), 52, 16)
  place(acct, txt('Superadmin', { size: 10, color: C.mute }), 52, 32)

  /* topbar */
  const top = frame('Topbar', W - 264, 72, { fill: C.white })
  place(f, top, 264, 0)
  const topLine = figma.createRectangle()
  topLine.resize(W - 264, 1)
  topLine.fills = [solid(C.line)]
  place(top, topLine, 0, 71)

  const search = frame('Search', 320, 40, { fill: C.canvas, radius: 20 })
  search.layoutMode = 'HORIZONTAL'
  search.counterAxisAlignItems = 'CENTER'
  search.paddingLeft = 14
  search.appendChild(txt('Cari kode reservasi, nama, atau paket', { size: 12, color: C.mute }))
  place(top, search, 24, 16)

  const dateTxt = txt('Selasa, 27 Oktober 2026', { size: 12, color: C.mute })
  place(top, dateTxt, W - 264 - 24 - 34 - 20 - dateTxt.width, 28)
  const bell = figma.createEllipse()
  bell.resize(34, 34)
  bell.fills = [solid(C.canvas)]
  place(top, bell, W - 264 - 24 - 34, 19)

  /* baris KPI */
  const kpis = [
    ['TOTAL RESERVASI', '128', '+12 bulan ini'],
    ['TOTAL PENGUNJUNG', '341', 'orang tercatat'],
    ['MENUNGGU VERIFIKASI', '7', 'perlu tindakan'],
    ['PENDAPATAN LUNAS', 'Rp6.825.000', 'terverifikasi'],
  ]

  kpis.forEach(([label, value, sub], i) => {
    const x = 264 + 24 + i * (268 + 16)
    const c = card('KPI ' + label, 268, 128)
    place(f, c, x, 96)
    place(c, txt(label, { size: 9, color: C.mute, tracking: 16 }), 20, 20)
    place(c, txt(value, { size: i === 3 ? 20 : 28, color: C.dark, weight: 'semi' }), 20, 44)
    const p = pill(sub, { bg: i === 2 ? C.amberBg : C.light, color: i === 2 ? C.dark : C.mute })
    place(c, p, 20, 88)
  })

  /* tabel reservasi */
  const table = card('Tabel reservasi', 856, 420)
  place(f, table, 264 + 24, 248)

  place(table, txt('Reservasi terbaru', { size: 16, color: C.dark, weight: 'semi' }), 20, 18)
  place(table, txt('Semua paket · 14 hari terakhir', { size: 11, color: C.mute }), 20, 42)

  const filter = frame('Filter', 120, 32, { fill: C.white, radius: 16, stroke: C.line })
  filter.layoutMode = 'HORIZONTAL'
  filter.primaryAxisAlignItems = 'CENTER'
  filter.counterAxisAlignItems = 'CENTER'
  filter.appendChild(txt('Semua status', { size: 11, color: C.dark }))
  place(table, filter, 856 - 20 - 120, 20)

  const heads = ['KODE', 'PENGUNJUNG', 'PAKET', 'JADWAL', 'JML', 'TOTAL', 'STATUS']
  const colX = [20, 100, 260, 400, 520, 570, 680]
  const headY = 84
  heads.forEach((h, i) => place(table, txt(h, { size: 9, color: C.mute, tracking: 14 }), colX[i], headY))

  const hLine = figma.createRectangle()
  hLine.resize(856 - 40, 1)
  hLine.fills = [solid(C.line)]
  place(table, hLine, 20, headY + 22)

  const rows = [
    ['BMF-001', 'Arlan Pratama', 'Kebun Anggur', '27 Okt · 09:00', '3', 'Rp75.000', 'lunas'],
    ['BMF-002', 'Ni Luh Sari', 'Kebun Sayur', '27 Okt · 11:00', '2', 'Rp30.000', 'menunggu'],
    ['BMF-003', 'Bagus Wirawan', 'Peternakan Kambing', '28 Okt · 13:00', '5', 'Rp100.000', 'lunas'],
    ['BMF-004', 'SMA Negeri 2', 'Budi Daya Lele', '28 Okt · 15:00', '8', 'Rp120.000', 'menunggu'],
    ['BMF-005', 'Ketut Yuli', 'Kebun Anggur', '29 Okt · 09:00', '1', 'Rp25.000', 'batal'],
  ]

  rows.forEach((row, r) => {
    const y = headY + 40 + r * 56
    row.forEach((cell, i) => {
      if (i === 6) {
        const isWait = cell === 'menunggu'
        const isCancel = cell === 'batal'
        const p = pill(cell, {
          bg: isWait ? C.amberBg : isCancel ? C.redBg : '#e6f4e4',
          color: isCancel ? C.redText : C.dark,
        })
        place(table, p, colX[i], y - 6)
      } else {
        place(table, txt(cell, { size: 12, color: i === 0 ? C.dark : C.mute, weight: i === 0 ? 'med' : 'reg' }), colX[i], y)
      }
    })
    if (r < rows.length - 1) {
      const l = figma.createRectangle()
      l.resize(856 - 40, 1)
      l.fills = [solid('#eff4ee')]
      place(table, l, 20, y + 34)
    }
  })

  /* panel kanan: verifikasi pembayaran */
  const side = card('Panel verifikasi', 264, 420)
  place(f, side, W - 24 - 264, 248)
  place(side, txt('Perlu verifikasi', { size: 15, color: C.dark, weight: 'semi' }), 20, 18)
  place(side, txt('7 bukti bayar menunggu', { size: 11, color: C.mute }), 20, 42)

  const items = [
    ['BMF-002', 'Ni Luh Sari', 'Rp30.000'],
    ['BMF-004', 'SMA Negeri 2', 'Rp120.000'],
    ['BMF-006', 'Made Astawa', 'Rp50.000'],
  ]
  items.forEach(([kode, nama, total], i) => {
    const y = 76 + i * 84
    const box = frame('item', 224, 72, { fill: C.cream, radius: 12 })
    place(side, box, 20, y)
    place(box, txt(kode, { size: 12, color: C.dark, weight: 'semi' }), 14, 14)
    place(box, txt(nama, { size: 11, color: C.mute }), 14, 32)
    place(box, txt(total, { size: 11, color: C.dark }), 14, 48)
    const ok = frame('verifikasi', 44, 24, { fill: C.green, radius: 12 })
    ok.layoutMode = 'HORIZONTAL'
    ok.primaryAxisAlignItems = 'CENTER'
    ok.counterAxisAlignItems = 'CENTER'
    ok.appendChild(txt('OK', { size: 10, color: C.white, weight: 'semi' }))
    place(box, ok, 224 - 14 - 44, 24)
  })

  const more = frame('lihat semua', 224, 34, { fill: C.white, radius: 17, stroke: C.line })
  more.layoutMode = 'HORIZONTAL'
  more.primaryAxisAlignItems = 'CENTER'
  more.counterAxisAlignItems = 'CENTER'
  more.appendChild(txt('Lihat semua pembayaran', { size: 11, color: C.dark }))
  place(side, more, 20, 340)

  /* grafik pendapatan */
  const chart = card('Grafik pendapatan', 856 - 264 - 16, 300)
  place(f, chart, 264 + 24, 700)
  place(chart, txt('Pendapatan per paket', { size: 15, color: C.dark, weight: 'semi' }), 20, 18)
  place(chart, txt('Total 14 hari terakhir · semua status lunas', { size: 11, color: C.mute }), 20, 42)

  const bars = [
    ['Kebun Anggur', 168, C.green],
    ['Kebun Sayur', 92, C.mid],
    ['Budi Daya Lele', 64, C.gold],
    ['Peternakan Kambing', 118, C.lilac],
  ]
  bars.forEach(([label, h, color], i) => {
    const x = 20 + i * 92
    const bar = figma.createRectangle()
    bar.resize(48, h)
    bar.cornerRadius = 6
    bar.fills = [solid(color)]
    place(chart, bar, x, 246 - h)
    place(chart, txt(label.split(' ')[0], { size: 9, color: C.mute }), x, 254)
  })

  const axis = figma.createRectangle()
  axis.resize(chart.width - 40, 1)
  axis.fills = [solid(C.line)]
  place(chart, axis, 20, 246)

  return f
}

/* ---------------- halaman token ---------------- */

function tokenBoard() {
  const f = frame('00 Token & Komponen', 900, 780, { fill: C.white })
  place(f, txt('Bali Mesari Farm — Design Tokens', { size: 24, color: C.dark, weight: 'semi' }), 32, 32)
  place(f, txt('Palet diturunkan dari logo. Teks utama brand-dark, aksen gold.', { size: 12, color: C.mute }), 32, 68)

  const list = [
    ['brand-dark', C.dark],
    ['brand-green', C.green],
    ['brand-mid', C.mid],
    ['brand-gold', C.gold],
    ['brand-lilac', C.lilac],
    ['brand-light', C.light],
    ['brand-cream', C.cream],
    ['white', C.white],
  ]
  const col = stack(f, { name: 'swatches', w: 380, hug: true, gap: 10 })
  col.x = 32
  col.y = 104
  col.fills = []
  list.forEach(([n, hex]) => col.appendChild(swatch(n, hex)))

  place(f, txt('Tipografi', { size: 14, color: C.dark, weight: 'semi' }), 460, 104)
  const type = [
    ['H1 · 60 / 105%', 60, 'reg'],
    ['H2 · 36 / 120%', 36, 'reg'],
    ['H3 · 22', 22, 'reg'],
    ['Body · 14', 14, 'reg'],
    ['Label · 11 tracking 22%', 11, 'med'],
  ]
  type.forEach(([label, size, weight], i) => {
    place(f, txt(label, { size: size, color: C.dark, weight: weight }), 460, 136 + i * 74)
  })

  place(f, txt('Komponen', { size: 14, color: C.dark, weight: 'semi' }), 460, 520)
  const btn = frame('Tombol primer', 170, 44, { fill: C.dark, radius: 22 })
  btn.layoutMode = 'HORIZONTAL'
  btn.primaryAxisAlignItems = 'CENTER'
  btn.counterAxisAlignItems = 'CENTER'
  btn.appendChild(txt('RESERVASI', { size: 12, color: C.white, tracking: 25, weight: 'med' }))
  place(f, btn, 460, 556)

  place(f, pill('lunas', { bg: '#e6f4e4', color: C.dark }), 650, 566)
  place(f, pill('menunggu', { bg: C.amberBg, color: C.dark }), 730, 566)
  place(f, pill('batal', { bg: C.redBg, color: C.redText }), 820, 566)

  const inp = frame('Input', 200, 44, { fill: C.white, radius: 8, stroke: C.line })
  inp.layoutMode = 'HORIZONTAL'
  inp.counterAxisAlignItems = 'CENTER'
  inp.paddingLeft = 12
  inp.appendChild(txt('Nama penanggung jawab', { size: 13, color: C.mute }))
  place(f, inp, 460, 620)

  place(f, txt('Tidak ada variabel Figma — nilai ditulis langsung di layer.', { size: 11, color: C.mute }), 32, 740)
  return f
}

/* ---------------- run ---------------- */

const LOGO_B64 = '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'

async function main() {
  await loadFonts()

  const page = figma.currentPage
  page.name = 'Bali Mesari Farm'

  const screens = [tokenBoard(), beranda(), paket(), reservasi(), admin()]
  // navbar ditambahkan setelah frame dibuat supaya selalu di lapisan teratas
  ;[screens[1], screens[2], screens[3]].forEach((s) => {
    const bar = navbar(s.width, { transparent: s === screens[1] })
    s.appendChild(bar)
    bar.x = 0
    bar.y = 0
  })

  let x = 0
  screens.forEach((s) => {
    page.appendChild(s)
    s.x = x
    s.y = 0
    x += s.width + 80
  })

  figma.viewport.scrollAndZoomIntoView(screens)
  figma.notify('4 layar + token berhasil dibuat.', { timeout: 4000 })
  figma.closePlugin()
}

main().catch((e) => {
  figma.notify('Gagal: ' + e.message, { error: true, timeout: 8000 })
  figma.closePlugin()
})
