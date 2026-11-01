// Scene 3D timelapse anggur — versi sederhana, tanpa shader kustom.
// Material standar Three.js saja (cepat, aman di semua GPU).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { barkTexture } from './materials'
import { sceneTheme } from './scene-theme'

type Props = {
  progress: number
  reduced: boolean
  dark: boolean
  bounds?: number[]
  weighing?: boolean
  onReady?: () => void
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const seg = (t: number, from: number, to: number) => clamp01((t - from) / (to - from))
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

const SHIFT_X = 1.15
const PLANT_X = 0.9 // tanaman digeser agak ke kanan
// timbangan libra (neraca dua lengan) — ditaruh di depan (z+) supaya tidak nabrak pohon
const SCALE_Z = 1.15
const BEAM_H = 0.9
const BEAM_HALF = 0.5
const STRING_LEN = 0.42
const PAN_R = 0.24
const PAN_DEPTH = Math.PI / 3.4
const PAN_Y = BEAM_H - STRING_LEN - PAN_R * 0.28
const BRASS = '#c9a227'
const BRASS_DARK = '#9a7a1c'

const BERRY_POINTS: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = []
  for (let r = 0; r < 5; r++) {
    const count = 5 - Math.floor(r / 2)
    const rad = 0.16 - r * 0.02
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + r * 0.85
      out.push([Math.cos(a) * rad, -r * 0.07, Math.sin(a) * rad, 0.062 - r * 0.004])
    }
  }
  return out
})()

const TREES = [
  { offset: [-1.25, 0, -0.55] as [number, number, number], scale: 0.8, delay: 0.05, lean: 1, seed: 1 },
  { offset: [0.05, 0, 0.2] as [number, number, number], scale: 1, delay: 0, lean: -1, seed: 2 },
  { offset: [1.28, 0, -0.4] as [number, number, number], scale: 0.72, delay: 0.1, lean: 1, seed: 3 },
] as const

const CLUSTERS_PER_TREE = [
  [1.44, 0.3, 0.08],
  [1.12, -0.34, -0.06],
  [0.78, 0.3, 0.05],
] as const

// tata letak berry di piring: spiral golden-angle -> tidak menumpuk di satu titik
const PAN_SLOTS: [number, number, number][] = BERRY_POINTS.map((_, i) => {
  const ga = Math.PI * (3 - Math.sqrt(5))
  const rr = PAN_R * 0.66 * Math.sqrt((i + 0.5) / BERRY_POINTS.length)
  const a = i * ga
  return [Math.cos(a) * rr, (i % 3) * 0.028, Math.sin(a) * rr]
})

const BLOOM_COUNT = TREES.length * CLUSTERS_PER_TREE.length * BERRY_POINTS.length
const PICK_TREE = 1
const PICK_CLUSTER = 0

const GREEN = new THREE.Color('#6f8f3a')
const PURPLE = new THREE.Color('#7c3f93')

type Schedule = {
  sprout: number
  grown: number
  bud: number
  open: number
  fruit: number
  ripe: number
  pick: number
  landed: number
  scaleIn: number
  bowl: number
}

function makeSchedule(bounds?: number[]): Schedule {
  const b = bounds && bounds.length === 5 ? bounds : [0.11, 0.33, 0.56, 0.78, 0.95]
  const [s0, s1, s2, s3] = b
  // urutan tegas, tanpa tumpang-tindih:
  // matang -> timbangan naik -> anggur jatuh ke piring -> pohon tenggelam
  return {
    sprout: lerp(s0, s1, 0.05),
    grown: s1,
    bud: lerp(s1, s2, 0.08),
    open: s2,
    fruit: lerp(s2, s3, 0.22),
    ripe: s3,
    scaleIn: lerp(s3, 1, 0.02), // timbangan langsung muncul begitu matang
    pick: lerp(s3, 1, 0.03),    // buah dipetik langsung terbang
    landed: lerp(s3, 1, 0.08),  // mendarat kilat di piring
    bowl: lerp(s3, 1, 0.14),    // pohon & sisa buah langsung tenggelam (tidak nunggu)
  }
}

// posisi timbangan sepenuhnya fungsi progress (bukan prop) -> tidak pernah lompat
const SCALE_REST_X = 1.0 // fase timbang: timbangan agak ke kanan
const panShift = (progress: number, sch: Schedule) => {
  const k = easeInOut(seg(progress, sch.scaleIn, sch.landed))
  return lerp(-SHIFT_X * 0.55, SCALE_REST_X, k)
}

// kemiringan lengan: sisi anggur (kiri) turun = lebih berat
const beamTilt = (progress: number, sch: Schedule) => easeOut(seg(progress, sch.pick, sch.landed)) * 0.17

// posisi dunia piring kiri (yang diisi anggur) — dipakai Scale & Berries
function leftPan(progress: number, sch: Schedule) {
  const tilt = beamTilt(progress, sch)
  const x = panShift(progress, sch) - BEAM_HALF * Math.cos(tilt)
  const y = BEAM_H + 0.1 - BEAM_HALF * Math.sin(tilt) - STRING_LEN
  return { x, y, z: SCALE_Z }
}

function Berries({ progress, sch, weighing }: { progress: number; sch: Schedule; weighing: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const tRef = useRef(progress)
  useEffect(() => { tRef.current = progress }, [progress])

  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const now = tRef.current
    const sink = easeInOut(seg(now, sch.bowl, lerp(sch.bowl, 1, 0.5)))
    const pan = leftPan(now, sch) // piring kiri ikut miring bersama lengan
    const panX = pan.x
    const panY = pan.y + 0.03
    const panZ = pan.z
    let i = 0
    TREES.forEach((tree) => {
      CLUSTERS_PER_TREE.forEach(([cy, cx, cz], ci) => {
        const st = (tree.delay * 0.25 + ci * 0.02) * (sch.open - sch.bud)
        const grow = easeOut(seg(now, sch.bud + st, sch.open + st))
        const bloom = easeInOut(seg(now, sch.fruit + st, sch.ripe + st))
        const picked = tree.seed === PICK_TREE && ci === PICK_CLUSTER
        BERRY_POINTS.forEach(([x, y, z, sz], bi) => {
          const on = grow > 0.01
          if (!on) {
            dummy.position.set(0, -999, 0)
            dummy.scale.setScalar(0)
          } else if (picked) {
            // tetap terlihat: terbang lalu MENDIAM di piring (tidak hilang)
            const ax = (cx + x * grow) * tree.scale + tree.offset[0] + PLANT_X
            const ay = cy + y * grow * 1.05 + tree.offset[1]
            const az = (cz + z * grow) * tree.scale + tree.offset[2]
            // berangkat berurutan (bukan serentak) supaya tidak menggumpal di udara
            const n = BERRY_POINTS.length
            const win = Math.max(0.01, sch.landed - sch.pick)
            const t = easeInOut(seg(now, sch.pick + (bi / n) * win * 0.55, sch.landed))
            const arc = Math.sin(t * Math.PI) * (0.22 + (bi % 4) * 0.075) // beda tinggi busur
            const [sx, sy, szs] = PAN_SLOTS[bi] // slot tetap di piring, tidak bertumpuk
            dummy.position.set(lerp(ax, panX + sx, t), lerp(ay, panY + 0.055 + sy, t) + arc, lerp(az, panZ + szs, t))
            dummy.scale.setScalar(sz * tree.scale)
          } else {
            dummy.position.set(
              (cx + x * grow) * tree.scale + tree.offset[0] + PLANT_X,
              cy + y * grow * 1.05 + tree.offset[1] - sink * 6,
              (cz + z * grow) * tree.scale + tree.offset[2]
            )
            // ukuran bunga == ukuran anggur: hanya warna yang berubah
            dummy.scale.setScalar(sz * tree.scale * clamp01(grow * 3))
          }
          dummy.rotation.set(0, 0, 0)
          dummy.updateMatrix()
          mesh.setMatrixAt(i, dummy.matrix)
          mesh.setColorAt(i, GREEN.clone().lerp(PURPLE, 0.12 + bloom * 0.88))
          i++
        })
      })
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    tRef.current = progress
  })

  return (
    <instancedMesh ref={ref} frustumCulled={false} args={[undefined, undefined, BLOOM_COUNT]}>
      <sphereGeometry args={[1, 10, 10]} />
      <meshStandardMaterial roughness={0.32} metalness={0.06} />
    </instancedMesh>
  )
}

function Seed({ progress, sch }: { progress: number; sch: Schedule }) {
  const ref = useRef<THREE.Group>(null!)
  const tRef = useRef(progress)
  useEffect(() => { tRef.current = progress }, [progress])
  useFrame(() => {
    const el = ref.current
    if (!el) return
    const fade = 1 - seg(tRef.current, sch.sprout * 0.7, sch.sprout * 1.6)
    el.visible = fade > 0.01
    el.children.forEach((c, i) => {
      const m = c as THREE.Mesh
      m.scale.setScalar(0.09 * (0.7 + i * 0.15))
      ;(m.material as THREE.MeshStandardMaterial).opacity = fade
    })
    tRef.current = progress
  })
  return (
    <group ref={ref}>
      {TREES.map((tree, i) => (
        <mesh key={i} position={[tree.offset[0] + PLANT_X + 0.02 * tree.lean, -0.22, tree.offset[2]]} scale={0.1}>
          <sphereGeometry args={[1, 10, 10]} />
          <meshStandardMaterial color="#5a3670" roughness={0.5} transparent opacity={1} />
        </mesh>
      ))}
    </group>
  )
}

function Trunk({ progress, tree, sch }: { progress: number; tree: typeof TREES[number]; sch: Schedule }) {
  const bark = useMemo(() => barkTexture(), [])
  const st = tree.delay * 0.06
  const tRef = useRef(progress)
  useEffect(() => { tRef.current = progress }, [progress])

  const fullCurve = useMemo(() => new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.07 * tree.lean, 0.5, 0.04),
    new THREE.Vector3(-0.05 * tree.lean, 1.05, -0.03), new THREE.Vector3(0.06 * tree.lean, 1.6, 0.03),
    new THREE.Vector3(0, 2.05, 0),
  ]), [tree.lean])

  const [grow, setGrow] = useState(0)
  const [branchesOn, setBranchesOn] = useState(0)
  const [leavesOn, setLeavesOn] = useState(0)

  useFrame(() => {
    const g = easeOut(seg(tRef.current, sch.sprout + st, sch.grown))
    if (Math.abs(g - grow) > 0.004) setGrow(g)
    const b = easeOut(seg(tRef.current, lerp(sch.sprout, sch.grown, 0.3) + st, sch.grown))
    if (Math.abs(b - branchesOn) > 0.004) setBranchesOn(b)
    const l = easeOut(seg(tRef.current, lerp(sch.sprout, sch.grown, 0.4) + st, sch.grown))
    if (Math.abs(l - leavesOn) > 0.004) setLeavesOn(l)
    tRef.current = progress
  })

  // geometri batang dibangun ulang hanya saat `grow` berubah (bukan tiap frame)
  const trunk = useMemo(() => {
    const pts = fullCurve.getPoints(30)
    const visible = Math.max(2, Math.floor(pts.length * Math.max(grow, 0.001)))
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.slice(0, visible)), 12, 0.035, 6, false)
  }, [fullCurve, grow])

  if (grow <= 0.001) return null
  const branches = [[0.62, 1, 0.46, 0.55], [0.95, -1, 0.52, 0.5], [1.28, 1, 0.42, 0.6], [1.56, -1, 0.36, 0.68], [1.78, 1, 0.28, 0.75]] as const
  const leaves = [[0.7, 0.34, 0.06, -0.9, 0.34], [0.88, -0.3, -0.08, 0.8, 0.3], [1.06, -0.42, 0.05, 0.95, 0.36], [1.2, 0.32, -0.06, -1.05, 0.32], [1.38, 0.32, 0.07, -0.85, 0.28], [1.52, -0.28, -0.05, 0.9, 0.26], [1.68, 0.22, 0.04, -0.7, 0.23], [1.82, -0.18, -0.03, 0.6, 0.2]] as const
  return (
    <group position={tree.offset} scale={tree.scale}>
      <mesh geometry={trunk}>
        <meshStandardMaterial map={bark} color="#b09a76" roughness={0.92} metalness={0.02} />
      </mesh>
      {branches.map(([y, dir, len, tilt], i) => {
        const bl = easeOut(clamp01((branchesOn - i * 0.08) / 0.6))
        if (bl <= 0.01) return null
        return (
          <mesh key={i} position={[0, y, 0]} rotation={[0, 0, dir * tilt * bl]} scale={[bl, 1, 1]}>
            <cylinderGeometry args={[0.013, 0.021, len, 6]} />
            <meshStandardMaterial map={bark} color="#a89472" roughness={0.92} metalness={0.02} />
          </mesh>
        )
      })}
      {leaves.map(([y, x, z, rot, sc], i) => {
        const lo = easeOut(clamp01((leavesOn - i * 0.07) / 0.6))
        if (lo <= 0.01) return null
        return (
          <mesh key={i} position={[x * lo, y, z]} rotation={[0.2, rot, -0.5 + lo * 0.32]} scale={[sc * lo, 0.012, sc * 0.66 * lo]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color="#3f7d3a" roughness={0.85} metalness={0} />
          </mesh>
        )
      })}
    </group>
  )
}

function VineGroup({ progress, sch, children }: { progress: number; sch: Schedule; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null!)
  const tRef = useRef(progress)
  useEffect(() => { tRef.current = progress }, [progress])
  useFrame(() => {
    const el = g.current
    if (!el) return
    const sink = easeInOut(seg(tRef.current, sch.bowl, lerp(sch.bowl, 1, 0.45)))
    el.visible = sink < 0.99
    el.position.y = -sink * 6
    el.scale.setScalar(1 - sink * 0.4)
    tRef.current = progress
  })
  return <group ref={g}>{children}</group>
}

function Plant({ progress, sch, tree }: { progress: number; sch: Schedule; tree: typeof TREES[number] }) {
  return (
    <group position={[0, -0.3, 0]}>
      <VineGroup progress={progress} sch={sch}>
        <Trunk progress={progress} tree={tree} sch={sch} />
      </VineGroup>
    </group>
  )
}

function Scale({ progress, sch, weighing }: { progress: number; sch: Schedule; weighing: boolean }) {
  const scaleIn = easeOut(seg(progress, sch.scaleIn, sch.scaleIn + 0.1))
  const show = scaleIn > 0.005
  const weighShift = easeOut(seg(progress, sch.pick, sch.landed))
  const tilt = beamTilt(progress, sch) // +tilt: piring kiri (anggur) turun
  const dz = SCALE_Z * (1 - weighShift) * 0.35 // masuk sedikit ke depan saat mulai menimbang
  const s = show ? scaleIn : 0.001
  return (
    <group position={[panShift(progress, sch), 0, SCALE_Z - dz]} scale={[s, s, s]}>
      {/* alas bertingkat */}
      <mesh position={[0, 0.035, 0]}><cylinderGeometry args={[0.3, 0.34, 0.07, 24]} /><meshStandardMaterial color={BRASS_DARK} metalness={0.8} roughness={0.32} /></mesh>
      <mesh position={[0, 0.095, 0]}><cylinderGeometry args={[0.2, 0.26, 0.06, 24]} /><meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.26} /></mesh>
      {/* tiang + kenop puncak */}
      <mesh position={[0, BEAM_H * 0.5 + 0.1, 0]}><cylinderGeometry args={[0.028, 0.04, BEAM_H, 12]} /><meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.24} /></mesh>
      <mesh position={[0, BEAM_H + 0.1, 0]}><sphereGeometry args={[0.055, 16, 12]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.2} /></mesh>
      {/* lengan */}
      <group position={[0, BEAM_H + 0.1, 0]} rotation={[0, 0, tilt]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.018, 0.018, BEAM_HALF * 2, 10]} /><meshStandardMaterial color={BRASS} metalness={0.85} roughness={0.24} /></mesh>
        {[1, -1].map((side) => (
          <group key={side} position={[side * BEAM_HALF, 0, 0]} rotation={[0, 0, -tilt]}>
            <mesh><sphereGeometry args={[0.035, 12, 10]} /><meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.2} /></mesh>
            {/* tiga rantai: dari engsel lengan tepat ke bibir piring */}
            {[0, 2.09, 4.19].map((a, i) => (
              <mesh key={i} position={[0, -STRING_LEN / 2, 0]} rotation={[0, -a, 0]}>
                <cylinderGeometry args={[0.0075, 0.0075, STRING_LEN, 6]} />
                <meshStandardMaterial color="#cfc8b8" metalness={0.75} roughness={0.3} />
              </mesh>
            ))}
            {[0, 2.09, 4.19].map((a, i) => (
              <mesh key={'c' + i} position={[Math.cos(a) * PAN_R * 0.92, -STRING_LEN + 0.012, Math.sin(a) * PAN_R * 0.92]}>
                <sphereGeometry args={[0.014, 8, 6]} />
                <meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.25} />
              </mesh>
            ))}
            {/* piring: cakram dangkal + bibir — bentuk neraca yang jelas */}
            <mesh position={[0, -STRING_LEN, 0]}>
              <cylinderGeometry args={[PAN_R, PAN_R * 0.88, 0.022, 28]} />
              <meshStandardMaterial color="#d8b86a" metalness={0.85} roughness={0.26} />
            </mesh>
            <mesh position={[0, -STRING_LEN + 0.022, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[PAN_R, 0.012, 8, 30]} />
              <meshStandardMaterial color={BRASS} metalness={0.9} roughness={0.2} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

function CameraRig({ progress, sch }: { progress: number; sch: Schedule }) {
  const tRef = useRef(progress)
  useEffect(() => { tRef.current = progress }, [progress])
  useFrame(({ camera }) => {
    const t = tRef.current
    // geser + zoom halus mengikuti progres (tidak ada lompatan saat section berganti)
    const k = easeInOut(seg(t, sch.scaleIn, sch.landed))
    // framing akhir dikunci: seluruh timbangan (y 0..1.05) muat di tengah frame
    const fx = panShift(1, sch)
    camera.position.x = lerp(-SHIFT_X, fx - 0.35, k)
    camera.position.y = lerp(1.15, 1.0, k)
    camera.position.z = lerp(8, SCALE_Z + 2.8, k)
    camera.lookAt(lerp(PLANT_X * 0.35, fx - 0.35, k), lerp(0.2, BEAM_H * 0.55, k), lerp(0, SCALE_Z, k))
    camera.updateProjectionMatrix()
    tRef.current = progress
  })
  return null
}

export default function GrapeScene({ progress, reduced, dark, bounds, weighing, onReady }: Props) {
  const sch = useMemo(() => makeSchedule(bounds), [bounds])
  const theme = sceneTheme(dark)
  useEffect(() => { if (!reduced) onReady?.() }, [reduced, onReady])
  return (
    <Canvas camera={{ fov: 46, position: [-SHIFT_X, 1.15, 8] }} dpr={[1, 2]} gl={{ powerPreference: 'high-performance', antialias: true }}>
      <color attach="background" args={[theme.background]} />
      <fog attach="fog" args={[theme.fog, 12, 28]} />
      <directionalLight position={[2, 5, 2]} intensity={theme.dirIntensity} color={theme.dirLight} />
      <pointLight position={[-1, 3, 1]} intensity={theme.pointIntensity} color={theme.pointLight} />
      <ambientLight intensity={1.0} color="#fff" />
      <CameraRig progress={progress} sch={sch} />
      <group position={[PLANT_X, 0, 0]}>{TREES.map((tree) => (<Plant key={tree.seed} progress={progress} sch={sch} tree={tree} />))}</group>
      <Berries progress={progress} sch={sch} weighing={!!weighing} />
      <Seed progress={progress} sch={sch} />
      <Scale progress={progress} sch={sch} weighing={!!weighing} />
    </Canvas>
  )
}
