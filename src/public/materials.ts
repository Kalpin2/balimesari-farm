// Material & tekstur prosedural untuk scene anggur.
// Semua tekstur dibuat di canvas 2D sekali di awal (murah, tanpa file unduhan),
// lalu dipakai shader sebagai detail permukaan.

import * as THREE from 'three'

/* ---------- tekstur prosedural ---------- */

/** kulit batang & sulur: guratan vertikal gelap-terang; repeat di sumbu Y */
let barkTex: THREE.CanvasTexture | null = null
export function barkTexture(): THREE.Texture {
  if (barkTex) return barkTex
  const w = 64
  const h = 256
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#5a4a38'
  ctx.fillRect(0, 0, w, h)
  // guratan memanjang: garis vertikal dengan lebar/acak + bayangan tipis
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * w
    const lw = Math.random() * 1.8 + 0.4
    const dark = Math.random() > 0.5
    ctx.strokeStyle = dark
      ? `rgba(38,28,18,${0.25 + Math.random() * 0.3})`
      : `rgba(214,190,150,${0.12 + Math.random() * 0.16})`
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(x, 0)
    // sedikit miring + retak di tengah
    ctx.lineTo(x + (Math.random() - 0.5) * 6, h * (0.35 + Math.random() * 0.3))
    ctx.lineTo(x + (Math.random() - 0.5) * 8, h)
    ctx.stroke()
  }
  // bintik lentisel halus
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(30,22,14,${Math.random() * 0.28})`
    ctx.fillRect(Math.random() * w, Math.random() * h, 1.4, Math.random() * 2.4)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1, 3)
  t.colorSpace = THREE.NoColorSpace
  barkTex = t
  return t
}


/** bintik kulit buah: noise halus + sedikit bercak, dipakai sebagai detail */
export function berryTexture(): THREE.Texture {
  const size = 128
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const r = Math.random() * 1.6 + 0.3
    const a = Math.random() * 0.16
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(2, 2)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** tulang daun: pola jari-jari dari pangkal ke ujung */
export function leafTexture(): THREE.Texture {
  const w = 128
  const h = 128
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, w, h)

  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(2, h / 2)
  ctx.lineTo(w - 4, h / 2)
  ctx.stroke()

  ctx.lineWidth = 1.4
  for (let i = 1; i < 7; i++) {
    const x = (w / 7) * i
    ctx.beginPath()
    ctx.moveTo(x, h / 2)
    ctx.lineTo(x + 8, h / 2 - 26)
    ctx.moveTo(x, h / 2)
    ctx.lineTo(x + 8, h / 2 + 26)
    ctx.stroke()
  }

  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.1})`
    ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1)
  }

  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.NoColorSpace
  return t
}

/* ---------- butir anggur ---------- */

export const grapeVertex = /* glsl */ `
  attribute float aBloom;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec3 vPosL;
  varying vec2 vUv;
  varying float vBloom;

  void main() {
    vUv = uv;
    vPosL = position;
    vBloom = aBloom;

    mat4 m = modelMatrix;
    mat3 nm = mat3(modelMatrix);
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
      nm = mat3(modelMatrix) * mat3(instanceMatrix);
    #endif

    vec4 world = m * vec4(position, 1.0);
    vNormalW = normalize(nm * normal);
    vViewDirW = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

export const grapeFragment = /* glsl */ `
  uniform vec3 uRaw;
  uniform vec3 uRipe;
  uniform float uRipeMix;
  // fase bunga: 0 = kuntum (krem), 1 = buah (hijau->ungu)
  uniform float uBloom;
  uniform vec3 uBud;
  uniform vec3 uPetal;
  uniform float uLight;
  uniform vec3 uKeyColor;
  uniform vec3 uRimColor;
  uniform float uTime;
  uniform sampler2D uNoise;

  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec3 vPosL;
  varying vec2 vUv;
  varying float vBloom;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(vViewDirW);

    // detail permukaan: bintik kulit + gelombang halus (bump palsu)
    float grain = texture2D(uNoise, vUv * 2.4).r;
    float n1 = texture2D(uNoise, vUv * 6.0).r - 0.5;
    float n2 = texture2D(uNoise, vUv * 12.0 + 0.37).r - 0.5;
    vec3 bumpN = normalize(N + vec3(n1, n2, n1) * 0.16);

    // matang dari bawah ke atas seperti buah asli
    float vertical = clamp(vPosL.y * 1.7 + 0.5, 0.0, 1.0);
    float grade = clamp(uRipeMix + (1.0 - vertical) * 0.22 + (grain - 0.5) * 0.08, 0.0, 1.0);
    vec3 buah = mix(uRaw, uRipe, grade);
    // warna kuntum bunga -> warna buah, disilang halus
    float petalShade = 0.72 + grain * 0.28;
    vec3 bunga = mix(uBud, uPetal, petalShade);
    vec3 base = mix(bunga, buah, vBloom);

    float fres = pow(1.0 - clamp(dot(bumpN, V), 0.0, 1.0), 2.4);

    vec3 keyDir = normalize(vec3(-0.45, 0.85, 0.55));
    float diff = clamp(dot(bumpN, keyDir), 0.0, 1.0);
    vec3 rimDir = normalize(vec3(0.6, 0.2, -0.8));
    float rim = pow(clamp(dot(bumpN, rimDir), 0.0, 1.0), 3.0);

    vec3 h1 = normalize(keyDir + V);
    float spec = pow(clamp(dot(bumpN, h1), 0.0, 1.0), 38.0);
    vec3 h2 = normalize(normalize(vec3(0.8, 0.5, 0.2)) + V);
    spec += pow(clamp(dot(bumpN, h2), 0.0, 1.0), 64.0) * 0.55;

    // fill light dari depan: tanpa ini buah jadi bola hitam di sisi gelap
    float fill = clamp(dot(bumpN, normalize(vec3(0.2, 0.1, 1.0))), 0.0, 1.0) * 0.28;

    // pantulan dalam (subsurface sederhana)
    float sss = pow(clamp(dot(-bumpN, keyDir), 0.0, 1.0), 2.0) * 0.22;

    vec3 col = base * (0.52 + diff * 0.72);
    col += uKeyColor * spec * mix(0.10, 0.95, vBloom);
    col += uRimColor * rim * 0.32;
    col += uRimColor * fres * 0.16;
    // mode terang: butir yang belum matang mirip warna latar, beri tepi gelap
    col *= 1.0 - fres * (uLight < 0.8 ? 0.34 : 0.0);
    col += base * sss;
    col += base * fill;
    col += (grain - 0.5) * 0.045;

    col *= uLight;

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

let noiseCache: THREE.Texture | null = null

export function makeGrapeMaterial(ripe: boolean, light: number) {
  if (!noiseCache) noiseCache = berryTexture()
  return new THREE.ShaderMaterial({
    vertexShader: grapeVertex,
    fragmentShader: grapeFragment,
    uniforms: {
      // mode terang punya palet sage/beige: ungu pekat terlihat sebagai satu-satunya
      // warna saturasi tinggi, jadi dipudarkan
      uRaw: { value: new THREE.Color(light < 0.8 ? '#7d8f63' : '#a8c47a') },
      // mode terang: siluet abu kehijauan, bukan ungu pekat (menyatu dgn palet)
      uRipe: {
        value: new THREE.Color(
          light < 0.8 ? (ripe ? '#8a8391' : '#8d9686') : ripe ? '#6b2f7d' : '#6d9550'
        ),
      },
      uRipeMix: { value: ripe ? 1 : 0.12 },
      uLight: { value: light },
      uKeyColor: { value: new THREE.Color(light < 0.8 ? '#7a6845' : '#ffe3b0') },
      uRimColor: { value: new THREE.Color(light < 0.8 ? '#6d4b8a' : '#8f6bb0') },
      uTime: { value: 0 },
      uNoise: { value: noiseCache },
      uBud: { value: new THREE.Color(light < 0.8 ? '#9aa87c' : '#c8d3ab') },
      uPetal: { value: new THREE.Color(light < 0.8 ? '#dcdcc6' : '#f4f1de') },
    },
  })
}

/* ---------- daun ---------- */

export const leafVertex = /* glsl */ `
  uniform float uTime;
  uniform float uSway;
  varying vec3 vNormalW;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 p = position;
    p.x += sin(uTime * 1.4 + position.y * 3.0) * 0.035 * uSway;
    p.z += cos(uTime * 1.1 + position.y * 2.2) * 0.022 * uSway;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

export const leafFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uVein;
  uniform float uLight;
  uniform sampler2D uVeinTex;
  varying vec3 vNormalW;
  varying vec2 vUv;

  void main() {
    float veinMask = texture2D(uVeinTex, vUv).r;

    vec3 keyDir = normalize(vec3(-0.45, 0.85, 0.55));
    float diff = clamp(dot(normalize(vNormalW), keyDir), 0.0, 1.0);

    vec3 col = mix(uColor, uVein, veinMask * 0.55);
    float edge = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
    col *= 0.82 + edge * 0.18;

    col *= (0.62 + diff * 0.62) * max(uLight, 0.95);

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

let leafTexCache: THREE.Texture | null = null

export function makeLeafMaterial(light: number) {
  if (!leafTexCache) leafTexCache = leafTexture()
  return new THREE.ShaderMaterial({
    vertexShader: leafVertex,
    fragmentShader: leafFragment,
    uniforms: {
      uColor: { value: new THREE.Color(light < 0.8 ? '#5f7d3a' : '#7fa04d') },
      uVein: { value: new THREE.Color(light < 0.8 ? '#8fac63' : '#b2cc80') },
      uLight: { value: light },
      uTime: { value: 0 },
      uSway: { value: 1 },
      uVeinTex: { value: leafTexCache },
    },
    side: THREE.DoubleSide,
  })
}

/* ---------- bunga anggur ----------
   Bunga anggur asli: malai kecil berisi puluhan kuntum putih-kehijauan
   berukuran 2-3 mm, bukan satu bola. */

export const flowerVertex = /* glsl */ `
  varying vec3 vNormalW;
  varying float vSeed;
  void main() {
    vSeed = fract(sin(dot(position.xy, vec2(12.9898, 78.233))) * 43758.5453);

    mat4 m = modelMatrix;
    mat3 nm = mat3(modelMatrix);
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
      nm = mat3(modelMatrix) * mat3(instanceMatrix);
    #endif

    vec4 world = m * vec4(position, 1.0);
    vNormalW = normalize(nm * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

export const flowerFragment = /* glsl */ `
  uniform float uOpen;
  uniform float uLight;
  uniform vec3 uBud;
  uniform vec3 uPetal;
  varying vec3 vNormalW;
  varying float vSeed;

  void main() {
    vec3 keyDir = normalize(vec3(-0.45, 0.85, 0.55));
    float diff = clamp(dot(normalize(vNormalW), keyDir), 0.0, 1.0);

    vec3 col = mix(uBud, uPetal, uOpen * (0.55 + vSeed * 0.45));
    col += uPetal * pow(diff, 3.0) * 0.35;
    // tepi lebih gelap: tanpa ini kuntum putih hilang di latar krem
    float edge = 1.0 - clamp(diff, 0.0, 1.0);
    col *= 1.0 - edge * 0.42;
    col *= (0.5 + diff * 0.7) * max(uLight, 0.95);

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

export function makeFlowerMaterial(light: number) {
  return new THREE.ShaderMaterial({
    vertexShader: flowerVertex,
    fragmentShader: flowerFragment,
    uniforms: {
      uOpen: { value: 0 },
      uLight: { value: light },
      // mode terang: putih krem menyatu dengan latar, jadi bud & petal digelapkan
      uBud: { value: new THREE.Color(light < 0.8 ? '#9aa87c' : '#c9d6a8') },
      uPetal: { value: new THREE.Color(light < 0.8 ? '#d8d9c4' : '#f6f3e2') },
    },
  })
}
