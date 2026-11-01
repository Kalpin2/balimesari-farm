// Audit geometri: cari anak yang keluar batas frame induk atau tumpang tindih
// dengan saudara kandung (indikasi koordinat salah). Dijalankan setelah mock test.

const fs = require('fs')
const path = require('path')

const nodes = []
const problems = []

function makeNode(type) {
  const n = {
    type,
    name: type,
    x: 0, y: 0, width: 100, height: 100,
    children: [], fills: [], strokes: [], effects: [],
    cornerRadius: 0, layoutMode: 'NONE',
    primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO',
    primaryAxisAlignItems: 'MIN', counterAxisAlignItems: 'MIN',
    itemSpacing: 0,
    paddingTop: 0, paddingBottom: 0, paddingLeft: 0, paddingRight: 0,
    clipsContent: false, strokeWeight: 1, strokeAlign: 'INSIDE',
    resize(w, h) { n.width = w; n.height = h },
    appendChild(c) { n.children.push(c); c.parent = n; return c },
    insertChild(i, c) { n.children.splice(i, 0, c); c.parent = n; return c },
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
      chars = v
      n.name = 'TEXT "' + v.slice(0, 22) + '"'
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
  createImage: () => ({ hash: 'h' }),
  base64Decode: (s) => Buffer.from(s, 'base64'),
  loadFontAsync: async () => undefined,
  notify: () => {},
  closePlugin: () => {},
  viewport: { scrollAndZoomIntoView: () => {} },
  currentPage: Object.assign(makeNode('PAGE'), { name: 'p' }),
}

const code = fs.readFileSync(path.join(__dirname, 'code.js'), 'utf8')

;(async () => {
  const fn = new Function('figma', code)
  await fn(global.figma)
  await new Promise((r) => setTimeout(r, 300))

  const screens = global.figma.currentPage.children
  console.log('screens:', screens.map((s) => s.name + ' ' + s.width + 'x' + s.height).join(' | '))

  function walk(node, depth, rootName) {
    if (node.layoutMode !== 'NONE') return // auto-layout: posisi diatur Figma
    for (const c of node.children) {
      const right = c.x + c.width
      const bottom = c.y + c.height
      if (c.x < -2 || c.y < -2 || right > node.width + 2 || bottom > node.height + 2) {
        if (!node.clipsContent) {
          problems.push(
            rootName + ' › ' + node.name + ' › ' + c.name +
            ' keluar batas: (' + Math.round(c.x) + ',' + Math.round(c.y) + ') ' +
            Math.round(c.width) + 'x' + Math.round(c.height) +
            ' dalam ' + node.width + 'x' + node.height
          )
        }
      }
      walk(c, depth + 1, rootName)
    }
  }

  for (const s of screens) walk(s, 0, s.name)

  // tumpang tindih saudara (hanya node non-layout, abaikan yang menutupi penuh)
  function overlaps(node, rootName) {
    if (node.layoutMode !== 'NONE') return
    const kids = node.children
    for (let i = 0; i < kids.length; i++) {
      for (let j = i + 1; j < kids.length; j++) {
        const a = kids[i], b = kids[j]
        const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
        const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
        // overlay bertanda [overlay] memang menutupi saudaranya
        const isOverlay = a.name.indexOf('[overlay]') >= 0 || b.name.indexOf('[overlay]') >= 0
        if (ox > 4 && oy > 4 && !isOverlay) {
          const aCovers = a.x <= b.x && a.y <= b.y && a.x + a.width >= b.x + b.width && a.y + a.height >= b.y + b.height
          const bCovers = b.x <= a.x && b.y <= a.y && b.x + b.width >= a.x + a.width && b.y + b.height >= a.y + a.height
          if (!aCovers && !bCovers) {
            problems.push(rootName + ' tumpang tindih: ' + a.name + ' x ' + b.name + ' (' + Math.round(ox) + 'x' + Math.round(oy) + 'px)')
          }
        }
      }
    }
    for (const c of kids) overlaps(c, rootName)
  }

  for (const s of screens) overlaps(s, s.name)

  if (!problems.length) console.log('AUDIT: bersih, tidak ada masalah geometri')
  else {
    console.log('AUDIT: ' + problems.length + ' temuan')
    problems.slice(0, 25).forEach((p) => console.log('  - ' + p))
  }
  console.log('total node:', nodes.length)
})()
