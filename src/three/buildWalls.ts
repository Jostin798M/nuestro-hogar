import * as THREE from 'three'
import type { Level, Opening, Wall } from '../model/types'
import { dot, sub, perpL, type WallOutline } from '../model/geometry'

// Construye una pared como 3 grupos: [cara izquierda + vanos, cara derecha, tapa superior/extremos]
class GeoBuilder {
  pos: number[][] = [[], [], []]
  nor: number[][] = [[], [], []]
  uv: number[][] = [[], [], []]
  quad(g: number, p: THREE.Vector3[], n: THREE.Vector3, uvs: [number, number][]) {
    // asegurar que el triángulo mire hacia n
    const e1 = p[1].clone().sub(p[0]), e2 = p[2].clone().sub(p[0])
    let order = [0, 1, 2, 0, 2, 3]
    if (e1.cross(e2).dot(n) < 0) order = [0, 2, 1, 0, 3, 2]
    for (const i of order) {
      this.pos[g].push(p[i].x, p[i].y, p[i].z)
      this.nor[g].push(n.x, n.y, n.z)
      this.uv[g].push(uvs[i][0], uvs[i][1])
    }
  }
  build() {
    const geo = new THREE.BufferGeometry()
    const P: number[] = [], N: number[] = [], U: number[] = []
    let start = 0
    for (let g = 0; g < 3; g++) {
      P.push(...this.pos[g]); N.push(...this.nor[g]); U.push(...this.uv[g])
      const count = this.pos[g].length / 3
      geo.addGroup(start, count, g)
      start += count
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2))
    return geo
  }
}

export function buildWallGeometry(level: Level, w: Wall, o: WallOutline, openings: Opening[], maxH?: number, freeA = false, freeB = false) {
  const a = level.nodes[w.a]
  const H0 = w.height ?? level.height
  const H = maxH ? Math.min(H0, maxH) : H0
  const d = o.dir
  const n = perpL(d)
  const t = w.thickness / 2
  const gb = new GeoBuilder()
  const P = (u: number, side: number, y: number) => new THREE.Vector3(a.x + d.x * u + n.x * side, y, a.y + d.y * u + n.y * side)
  const uOf = (p: { x: number; y: number }) => dot(sub(p, a), d)

  const ops = openings
    .map((op) => ({ u0: op.t - op.width / 2, u1: op.t + op.width / 2, y0: op.sill, y1: Math.min(op.sill + op.height, H) }))
    .filter((op) => op.u1 > 0 && op.u0 < o.len && op.y0 < H)
    .sort((p, q) => p.u0 - q.u0)

  const face = (g: number, side: number, u0: number, u1: number, normal: THREE.Vector3) => {
    // dividir en tramos según los vanos
    const cuts = new Set<number>([u0, u1])
    for (const op of ops) { cuts.add(Math.max(u0, Math.min(u1, op.u0))); cuts.add(Math.max(u0, Math.min(u1, op.u1))) }
    const us = [...cuts].sort((p, q) => p - q)
    for (let i = 0; i < us.length - 1; i++) {
      const s0 = us[i], s1 = us[i + 1]
      if (s1 - s0 < 1e-4) continue
      const mid = (s0 + s1) / 2
      const op = ops.find((op) => mid > op.u0 && mid < op.u1)
      const spans: [number, number][] = op ? [[0, op.y0], [op.y1, H]] : [[0, H]]
      for (const [y0, y1] of spans) {
        if (y1 - y0 < 1e-4) continue
        const uS = side > 0 ? s0 : -s0, uE = side > 0 ? s1 : -s1
        gb.quad(g, [P(s0, side, y0), P(s1, side, y0), P(s1, side, y1), P(s0, side, y1)], normal, [[uS, y0], [uE, y0], [uE, y1], [uS, y1]])
      }
    }
  }
  const nL = new THREE.Vector3(n.x, 0, n.y)
  const nR = nL.clone().negate()
  face(0, t, uOf(o.aL), uOf(o.bL), nL)
  face(1, -t, uOf(o.aR), uOf(o.bR), nR)

  // jambas, dintel y alféizar de cada vano (con el material del lado izquierdo)
  const dir3 = new THREE.Vector3(d.x, 0, d.y)
  for (const op of ops) {
    const u0 = Math.max(op.u0, 0), u1 = Math.min(op.u1, o.len)
    gb.quad(0, [P(u0, t, op.y0), P(u0, -t, op.y0), P(u0, -t, op.y1), P(u0, t, op.y1)], dir3, [[0, op.y0], [w.thickness, op.y0], [w.thickness, op.y1], [0, op.y1]])
    gb.quad(0, [P(u1, t, op.y0), P(u1, -t, op.y0), P(u1, -t, op.y1), P(u1, t, op.y1)], dir3.clone().negate(), [[0, op.y0], [w.thickness, op.y0], [w.thickness, op.y1], [0, op.y1]])
    if (op.y1 < H - 1e-4) gb.quad(0, [P(u0, t, op.y1), P(u1, t, op.y1), P(u1, -t, op.y1), P(u0, -t, op.y1)], new THREE.Vector3(0, -1, 0), [[u0, 0], [u1, 0], [u1, w.thickness], [u0, w.thickness]])
    if (op.y0 > 1e-4) gb.quad(0, [P(u0, t, op.y0), P(u1, t, op.y0), P(u1, -t, op.y0), P(u0, -t, op.y0)], new THREE.Vector3(0, 1, 0), [[u0, 0], [u1, 0], [u1, w.thickness], [u0, w.thickness]])
  }
  // tapa superior
  const V = (p: { x: number; y: number }, y: number) => new THREE.Vector3(p.x, y, p.y)
  gb.quad(2, [V(o.aL, H), V(o.bL, H), V(o.bR, H), V(o.aR, H)], new THREE.Vector3(0, 1, 0), [[0, 0], [1, 0], [1, 1], [0, 1]])
  // extremos libres
  if (freeA) gb.quad(2, [V(o.aL, 0), V(o.aR, 0), V(o.aR, H), V(o.aL, H)], dir3.clone().negate(), [[0, 0], [1, 0], [1, 1], [0, 1]])
  if (freeB) gb.quad(2, [V(o.bL, 0), V(o.bR, 0), V(o.bR, H), V(o.bL, H)], dir3, [[0, 0], [1, 0], [1, 1], [0, 1]])
  return gb.build()
}
