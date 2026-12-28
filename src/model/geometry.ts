import type { Level, Vec2, Wall, ID } from './types'

export const v = (x: number, y: number): Vec2 => ({ x, y })
export const add = (a: Vec2, b: Vec2) => v(a.x + b.x, a.y + b.y)
export const sub = (a: Vec2, b: Vec2) => v(a.x - b.x, a.y - b.y)
export const mul = (a: Vec2, s: number) => v(a.x * s, a.y * s)
export const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.y * b.y
export const cross = (a: Vec2, b: Vec2) => a.x * b.y - a.y * b.x
export const len = (a: Vec2) => Math.hypot(a.x, a.y)
export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y)
export const norm = (a: Vec2) => {
  const l = len(a) || 1
  return v(a.x / l, a.y / l)
}
export const perpL = (d: Vec2) => v(d.y, -d.x) // "izquierda" en pantalla (y hacia abajo)
export const rot = (p: Vec2, ang: number) => v(p.x * Math.cos(ang) - p.y * Math.sin(ang), p.x * Math.sin(ang) + p.y * Math.cos(ang))

export function projectOnSegment(p: Vec2, a: Vec2, b: Vec2) {
  const ab = sub(b, a)
  const L2 = dot(ab, ab) || 1e-9
  let t = dot(sub(p, a), ab) / L2
  t = Math.max(0, Math.min(1, t))
  const point = add(a, mul(ab, t))
  return { t, point, dist: dist(p, point), length: Math.sqrt(L2) }
}

export function lineIntersect(p: Vec2, r: Vec2, q: Vec2, s: Vec2): Vec2 | null {
  const rxs = cross(r, s)
  if (Math.abs(rxs) < 1e-9) return null
  const t = cross(sub(q, p), s) / rxs
  return add(p, mul(r, t))
}

export function polygonArea(pts: Vec2[]) {
  let a = 0
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length]
    a += p.x * q.y - q.x * p.y
  }
  return a / 2
}

export function polygonCentroid(pts: Vec2[]): Vec2 {
  const A = polygonArea(pts)
  if (Math.abs(A) < 1e-9) {
    const s = pts.reduce((acc, p) => add(acc, p), v(0, 0))
    return mul(s, 1 / Math.max(1, pts.length))
  }
  let cx = 0, cy = 0
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length]
    const f = p.x * q.y - q.x * p.y
    cx += (p.x + q.x) * f
    cy += (p.y + q.y) * f
  }
  return v(cx / (6 * A), cy / (6 * A))
}

export function pointInPolygon(p: Vec2, pts: Vec2[]) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/** Etiqueta visible del área */
export const fmtM = (m: number) => `${m.toFixed(2)} m`
export const fmtM2 = (m: number) => `${m.toFixed(1)} m²`

export function wallEnds(level: Level, w: Wall) {
  return { a: level.nodes[w.a], b: level.nodes[w.b] }
}
export function wallLength(level: Level, w: Wall) {
  const { a, b } = wallEnds(level, w)
  return a && b ? dist(a, b) : 0
}

/**
 * Encuentra las caras (habitaciones cerradas) del grafo de paredes.
 * Devuelve listas de ids de nodos con orientación consistente (área positiva).
 */
export function findFaces(level: Level): ID[][] {
  const adj: Record<ID, ID[]> = {}
  for (const w of Object.values(level.walls)) {
    if (!level.nodes[w.a] || !level.nodes[w.b] || w.a === w.b) continue
    ;(adj[w.a] ||= []).push(w.b)
    ;(adj[w.b] ||= []).push(w.a)
  }
  const ang = (from: ID, to: ID) => {
    const a = level.nodes[from], b = level.nodes[to]
    return Math.atan2(b.y - a.y, b.x - a.x)
  }
  for (const n in adj) {
    adj[n] = [...new Set(adj[n])].sort((p, q) => ang(n, p) - ang(n, q))
  }
  const visited = new Set<string>()
  const faces: ID[][] = []
  for (const u in adj) {
    for (const w0 of adj[u]) {
      if (visited.has(u + '>' + w0)) continue
      const face: ID[] = []
      let a = u, b = w0
      let guard = 0
      while (!visited.has(a + '>' + b) && guard++ < 1000) {
        visited.add(a + '>' + b)
        face.push(a)
        // en b, la siguiente arista es la anterior a (b→a) en orden angular
        const list = adj[b]
        const i = list.indexOf(a)
        const next = list[(i - 1 + list.length) % list.length]
        a = b
        b = next
      }
      if (face.length >= 3) faces.push(face)
    }
  }
  // caras interiores = área positiva con este recorrido (y hacia abajo)
  return faces.filter((f) => {
    const pts = f.map((id) => level.nodes[id])
    const A = polygonArea(pts)
    return A > 0.25 && new Set(f).size === f.length
  })
}

/**
 * Esquinas "a inglete" de cada pared: para cada extremo devuelve el punto izquierdo y derecho
 * (las caras de la pared), de modo que las uniones queden limpias.
 */
export interface WallOutline {
  aL: Vec2; aR: Vec2; bL: Vec2; bR: Vec2
  dir: Vec2; len: number
}
export function computeWallOutlines(level: Level): Record<ID, WallOutline> {
  const out: Record<ID, WallOutline> = {}
  const byNode: Record<ID, { wall: Wall; atA: boolean; dir: Vec2; ang: number }[]> = {}
  for (const w of Object.values(level.walls)) {
    const a = level.nodes[w.a], b = level.nodes[w.b]
    if (!a || !b) continue
    const d = norm(sub(b, a))
    ;(byNode[w.a] ||= []).push({ wall: w, atA: true, dir: d, ang: Math.atan2(d.y, d.x) })
    const nd = mul(d, -1)
    ;(byNode[w.b] ||= []).push({ wall: w, atA: false, dir: nd, ang: Math.atan2(nd.y, nd.x) })
  }
  // Para un extremo, "izquierda/derecha" relativo a la dirección saliente del nodo.
  const corners: Record<string, { L: Vec2; R: Vec2 }> = {}
  for (const nid in byNode) {
    const N = level.nodes[nid]
    const list = byNode[nid].sort((p, q) => p.ang - q.ang)
    const n = list.length
    for (let i = 0; i < n; i++) {
      const e = list[i]
      const t = e.wall.thickness / 2
      const nL = perpL(e.dir)
      const myL = add(N, mul(nL, t))
      const myR = add(N, mul(nL, -t))
      let L = myL, R = myR
      if (n > 1) {
        // vecino en sentido horario/antihorario
        const prev = list[(i - 1 + n) % n]
        const next = list[(i + 1) % n]
        // con y hacia abajo, perpL apunta al lado de ángulo menor → el vecino "prev"
        const pt = prev.wall.thickness / 2
        const pL = perpL(prev.dir)
        const prevR = add(N, mul(pL, -pt))
        const iL = lineIntersect(myL, e.dir, prevR, prev.dir)
        if (iL && dist(iL, N) < 3 * Math.max(t, pt) + 0.05) L = iL
        const nt = next.wall.thickness / 2
        const nL2 = perpL(next.dir)
        const nextL = add(N, mul(nL2, nt))
        const iR = lineIntersect(myR, e.dir, nextL, next.dir)
        if (iR && dist(iR, N) < 3 * Math.max(t, nt) + 0.05) R = iR
      }
      corners[e.wall.id + (e.atA ? ':a' : ':b')] = { L, R }
    }
  }
  for (const w of Object.values(level.walls)) {
    const a = level.nodes[w.a], b = level.nodes[w.b]
    if (!a || !b) continue
    const ca = corners[w.id + ':a'], cb = corners[w.id + ':b']
    if (!ca || !cb) continue
    // en el extremo b la dirección saliente está invertida → L y R se intercambian
    out[w.id] = { aL: ca.L, aR: ca.R, bL: cb.R, bR: cb.L, dir: norm(sub(b, a)), len: dist(a, b) }
  }
  return out
}
