import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { MAT_BY_ID } from '../catalog/materials'
import { pointInPolygon } from '../model/geometry'
import type { Project } from '../model/types'
import { rng } from './prims'

/** Mata de césped: varias hojas finas, con color de raíz oscura a punta clara */
function clumpGeometry() {
  const pos: number[] = [], col: number[] = [], idx: number[] = []
  const r = rng(7)
  const base = new THREE.Color('#2c5419'), tip = new THREE.Color('#a3c95e')
  const blades = 9
  for (let b = 0; b < blades; b++) {
    const a = r() * Math.PI * 2
    const ox = (r() - 0.5) * 0.09, oz = (r() - 0.5) * 0.09
    const h = 0.03 + r() * 0.045
    const w = 0.0045 + r() * 0.003
    const bend = (r() - 0.3) * 0.04
    const dx = Math.cos(a), dz = Math.sin(a)
    const px = -dz, pz = dx
    const seg = 3
    const start = pos.length / 3
    for (let s = 0; s <= seg; s++) {
      const t = s / seg
      const ww = w * (1 - t * 0.85)
      const x = ox + dx * bend * t * t, z = oz + dz * bend * t * t, y = h * t
      pos.push(x - px * ww, y, z - pz * ww, x + px * ww, y, z + pz * ww)
      const c = base.clone().lerp(tip, t * (0.7 + r() * 0.3))
      col.push(c.r, c.g, c.b, c.r, c.g, c.b)
    }
    for (let s = 0; s < seg; s++) {
      const i = start + s * 2
      idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  // normales hacia arriba: el césped se ilumina como una superficie, no como láminas
  const n = g.getAttribute('normal') as THREE.BufferAttribute
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0)
  return g
}

export default function Grass({ project, density }: { project: Project; density: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const time = useRef({ value: 0 })
  const geo = useMemo(clumpGeometry, [])
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 })
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time.current
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sway = sin(uTime * 1.7 + wp.x * 0.6 + wp.z * 0.4) * 0.5 + sin(uTime * 3.1 + wp.x * 1.3) * 0.25;
          transformed.x += sway * position.y * 0.25;
          transformed.z += sway * position.y * 0.12;`)
    }
    return m
  }, [])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])

  const key = JSON.stringify([project.lot, project.zones, project.levels[0].nodes, Object.values(project.levels[0].rooms).map((r) => r.nodes), density])
  const pts = useMemo(() => {
    const lot = project.lot
    const def = MAT_BY_ID[lot.ground.material]
    const lotGrass = def?.cat === 'cesped'
    const level = project.levels[0]
    const rooms = Object.values(level.rooms).map((r) => r.nodes.map((id) => level.nodes[id]).filter(Boolean))
    const zones = Object.values(project.zones)
    const r = rng(42)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
    const pts: THREE.Matrix4[] = []
    const add = (x0: number, y0: number, w: number, d: number, check: (x: number, y: number) => boolean) => {
      const n = Math.min(120000 - pts.length, Math.round(w * d * density))
      for (let i = 0; i < n; i++) {
        const x = x0 + r() * w, y = y0 + r() * d
        if (!check(x, y)) continue
        p.set(x, 0, y)
        q.setFromAxisAngle(up, r() * Math.PI * 2)
        const k = 0.7 + r() * 0.7
        s.set(k, k * (0.8 + r() * 0.5), k)
        pts.push(m.clone().compose(p, q, s))
      }
    }
    const free = (x: number, y: number) =>
      !rooms.some((pl) => pointInPolygon({ x, y }, pl)) &&
      !zones.some((z) => z.kind !== 'cesped' && x > z.x - (z.kind === 'piscina' ? 0.32 : 0.02) && x < z.x + z.w + (z.kind === 'piscina' ? 0.32 : 0.02) && y > z.y - (z.kind === 'piscina' ? 0.32 : 0.02) && y < z.y + z.d + (z.kind === 'piscina' ? 0.32 : 0.02))
    if (lotGrass) add(lot.x, lot.y, lot.w, lot.d, free)
    for (const z of zones) if (z.kind === 'cesped') add(z.x, z.y, z.w, z.d, () => true)
    return pts
  }, [key])
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    pts.forEach((mm, i) => mesh.setMatrixAt(i, mm))
    mesh.count = pts.length
    mesh.instanceMatrix.needsUpdate = true
  }, [pts])

  useFrame((_, dt) => { time.current.value += dt })

  return <instancedMesh ref={ref} args={[geo, mat, 120000]} receiveShadow frustumCulled={false} />
}
