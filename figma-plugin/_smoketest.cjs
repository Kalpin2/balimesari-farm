// Mock Figma plugin API — cukup untuk menjalankan code.js di Node dan menangkap
// error runtime (properti salah, fungsi tidak ada, urutan append salah).
// Bukan pengganti uji di Figma; hanya smoke test logika.

const nodes = []

function makeNode(type) {
  const n = {
    type,
    name: '',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    children: [],
    fills: [],
    strokes: [],
    effects: [],
    cornerRadius: 0,
    layoutMode: 'NONE',
    primaryAxisSizingMode: 'AUTO',
    counterAxisSizingMode: 'AUTO',
    primaryAxisAlignItems: 'MIN',
    counterAxisAlignItems: 'MIN',
    itemSpacing: 0,
    paddingTop: 0,
    paddingBottom: 0,
    paddingLeft: 0,
    paddingRight: 0,
    clipsContent: false,
    strokeWeight: 1,
    strokeAlign: 'INSIDE',
    resize(w, h) {
      if (typeof w !== 'number' || typeof h !== 'number') throw new Error('resize butuh angka')
      n.width = w
      n.height = h
    },
    appendChild(child) {
      if (!child || typeof child !== 'object') throw new Error('appendChild: anak tidak valid')
      n.children.push(child)
      child.parent = n
      return child
    },
    insertChild(index, child) {
      n.children.splice(index, 0, child)
      child.parent = n
      return child
    },
    remove() {},
  }
  nodes.push(n)
  return n
}

function makeText() {
  const n = makeNode('TEXT')
  let chars = ''
  Object.defineProperty(n, 'characters', {
    get: () => chars,
    set(v) {
      if (typeof v !== 'string') throw new Error('characters harus string')
      chars = v
      // lebar kasar: 0.55em per karakter
      const size = n.fontSize || 14
      n.width = Math.max(10, Math.round(v.length * size * 0.55))
      n.height = Math.round(size * 1.3)
    },
  })
  n.fontSize = 14
  n.fontName = { family: 'Inter', style: 'Regular' }
  n.textAutoResize = 'NONE'
  n.letterSpacing = { unit: 'PERCENT', value: 0 }
  n.textCase = 'ORIGINAL'
  n.lineHeight = { unit: 'AUTO' }
  return n
}

global.figma = {
  createFrame: () => makeNode('FRAME'),
  createRectangle: () => makeNode('RECTANGLE'),
  createEllipse: () => makeNode('ELLIPSE'),
  createText: makeText,
  createImage: (bytes) => {
    if (!bytes || !bytes.length) throw new Error('createImage butuh byte')
    return { hash: 'hash-' + bytes.length }
  },
  base64Decode: (s) => {
    if (typeof s !== 'string' || s.length < 100) throw new Error('base64Decode: data logo kosong')
    return Buffer.from(s, 'base64')
  },
  loadFontAsync: async (f) => {
    if (!f || !f.family) throw new Error('font tidak valid')
    return undefined
  },
  notify: (msg, o) => {
    console.log('NOTIFY:', msg)
    if (String(msg).indexOf('Gagal') === 0) process.exitCode = 1
  },
  closePlugin: () => {},
  viewport: { scrollAndZoomIntoView: (s) => console.log('ZOOM ke', s.length, 'frame') },
  currentPage: Object.assign(makeNode('PAGE'), { name: 'Page 1' }),
}

const fs = require('fs')
const path = require('path')
const code = fs.readFileSync(path.join(__dirname, 'code.js'), 'utf8')

;(async () => {
  try {
    // jalankan dalam konteks global ini
    const fn = new Function('figma', code + '\n;return {screens: typeof screens !== "undefined" ? screens : null}')
    await fn(global.figma)
    await new Promise((r) => setTimeout(r, 200))
    console.log('OK — tidak ada error runtime')
    console.log('total node dibuat:', nodes.length)
  } catch (e) {
    console.error('FAILED:', e.message)
    console.error(e.stack.split('\n').slice(0, 5).join('\n'))
    process.exit(1)
  }
})()
