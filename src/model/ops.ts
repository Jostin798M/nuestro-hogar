import { nanoid } from 'nanoid'
import type { ID, Level, Opening, OpeningKind, Project, Room, RoomType, Surface, Vec2, Wall, Zone, ZoneKind } from './types'
import { add, dist, findFaces, lineIntersect, mul, norm, pointInPolygon, polygonCentroid, projectOnSegment, sub, cross } from './geometry'

export const newId = () => nanoid(10)

export const ROOM_TYPES: Record<RoomType, { label: string; floor: Surface; icon: string }> = {
  sala: { label: 'Sala', floor: { material: 'madera-roble' }, icon: '🛋️' },
  comedor: { label: 'Comedor', floor: { material: 'madera-roble' }, icon: '🍽️' },
  cocina: { label: 'Cocina', floor: { material: 'porcelanato-gris' }, icon: '🍳' },
  dormitorio: { label: 'Dormitorio', floor: { material: 'laminado-claro' }, icon: '🛏️' },
  bano: { label: 'Baño', floor: { material: 'porcelanato-cartago' }, icon: '🛁' },
  estudio: { label: 'Estudio', floor: { material: 'laminado-claro' }, icon: '💻' },
  lavanderia: { label: 'Lavandería', floor: { material: 'ceramica-interior' }, icon: '🧺' },
  pasillo: { label: 'Pasillo', floor: { material: 'madera-roble' }, icon: '🚪' },
  garaje: { label: 'Garaje', floor: { material: 'microcemento' }, icon: '🚗' },
  terraza: { label: 'Terraza', floor: { material: 'baldosa-patio' }, icon: '☀️' },
  bodega: { label: 'Bodega', floor: { material: 'ceramica-interior' }, icon: '📦' },
  otro: { label: 'Ambiente', floor: { material: 'porcelanato-gris' }, icon: '⬜' },
}

export const ZONE_TYPES: Record<ZoneKind, { label: string; surface: Surface; icon: string }> = {
  cesped: { label: 'Césped', surface: { material: 'cesped-natural' }, icon: '🌱' },
  piscina: { label: 'Piscina', surface: { material: 'piscina-azulejo' }, icon: '🏊' },
  patio: { label: 'Patio', surface: { material: 'baldosa-patio' }, icon: '🧱' },
  deck: { label: 'Deck de madera', surface: { material: 'deck' }, icon: '🪵' },
  grava: { label: 'Grava', surface: { material: 'grava' }, icon: '🪨' },
  entrada: { label: 'Entrada de autos', surface: { material: 'adoquin' }, icon: '🚘' },
  jardinera: { label: 'Jardinera', surface: { material: 'tierra' }, icon: '🌷' },
}

export const OPENING_TYPES: Record<OpeningKind, { label: string; width: number; height: number; sill: number; styles: string[]; icon: string }> = {
  puerta: { label: 'Puerta', width: 0.9, height: 2.1, sill: 0, styles: ['moderna', 'clasica', 'vidrio', 'rustica'], icon: '🚪' },
  'puerta-doble': { label: 'Puerta doble', width: 1.6, height: 2.2, sill: 0, styles: ['moderna', 'clasica', 'vidrio'], icon: '🚪' },
  corrediza: { label: 'Puerta corrediza de vidrio', width: 2.4, height: 2.2, sill: 0, styles: ['aluminio', 'negro', 'madera'], icon: '🪟' },
  ventana: { label: 'Ventana', width: 1.2, height: 1.2, sill: 1.0, styles: ['corrediza', 'abatible', 'guillotina', 'negro'], icon: '🪟' },
  ventanal: { label: 'Ventanal piso-techo', width: 2.4, height: 2.3, sill: 0.1, styles: ['negro', 'aluminio', 'madera'], icon: '🪟' },
  garaje: { label: 'Puerta de garaje', width: 2.8, height: 2.3, sill: 0, styles: ['seccional', 'madera'], icon: '🚗' },
  arco: { label: 'Vano / arco sin puerta', width: 1.0, height: 2.2, sill: 0, styles: ['recto', 'arco'], icon: '⌒' },
}

export const DEFAULT_WALL_SURFACE: Surface = { material: 'pintura', color: '#efe8da', finish: 'mate' }

export function emptyLevel(name = 'Planta baja', elevation = 0, height = 2.6): Level {
  return { id: newId(), name, elevation, height, nodes: {}, walls: {}, rooms: {}, openings: {}, items: {} }
}

export function newProject(): Project {
  return {
    version: 1,
    name: 'Nuestro hogar',
    region: 'gye',
    lot: { x: -2, y: -2, w: 14, d: 24, ground: { material: 'cesped' } },
    zones: {},
    levels: [emptyLevel()],
    north: 0,
  }
}

const SNAP_TOL = 0.12

export function findNodeNear(level: Level, p: Vec2, tol = SNAP_TOL): ID | null {
  let best: ID | null = null, bd = tol
  for (const n of Object.values(level.nodes)) {
    const d = dist(n, p)
    if (d < bd) { bd = d; best = n.id }
  }
  return best
}

export function findWallNear(level: Level, p: Vec2, tol = 0.15): { wall: Wall; t: number; point: Vec2; along: number } | null {
  let best: { wall: Wall; t: number; point: Vec2; along: number } | null = null
  let bd = tol
  for (const w of Object.values(level.walls)) {
    const a = level.nodes[w.a], b = level.nodes[w.b]
    if (!a || !b) continue
    const pr = projectOnSegment(p, a, b)
    const lim = Math.max(tol, w.thickness / 2 + 0.02)
    if (pr.dist < lim && pr.dist <= bd + w.thickness / 2) {
      bd = pr.dist
      best = { wall: w, t: pr.t, point: pr.point, along: pr.t * pr.length }
    }
  }
  return best
}

function addNode(level: Level, p: Vec2): ID {
  const id = newId()
  level.nodes[id] = { id, x: round(p.x), y: round(p.y) }
  return id
}
const round = (x: number) => Math.round(x * 1000) / 1000

export function openingCenter(level: Level, o: Opening): Vec2 | null {
  const w = level.walls[o.wall]
  if (!w) return null
  const a = level.nodes[w.a], b = level.nodes[w.b]
  return add(a, mul(norm(sub(b, a)), o.t))
}

/** Divide una pared en un punto y devuelve el nodo nuevo. Reasigna las aberturas. */
export function splitWallAt(level: Level, wallId: ID, p: Vec2): ID {
  const w = level.walls[wallId]
  const a = level.nodes[w.a], b = level.nodes[w.b]
  const pr = projectOnSegment(p, a, b)
  const nid = addNode(level, pr.point)
  const w2: Wall = { ...structuredClone(w), id: newId(), a: nid, b: w.b }
  w.b = nid
  level.walls[w2.id] = w2
  const cut = pr.t * pr.length
  for (const o of Object.values(level.openings)) {
    if (o.wall === wallId && o.t > cut) {
      o.wall = w2.id
      o.t -= cut
    }
  }
  return nid
}

/** Busca o crea un nodo en p (pegándose a nodos o paredes cercanas). */
export function ensureNode(level: Level, p: Vec2, tol = SNAP_TOL): ID {
  const near = findNodeNear(level, p, tol)
  if (near) return near
  const wn = findWallNear(level, p, tol)
  if (wn && wn.t > 0.001 && wn.t < 0.999) return splitWallAt(level, wn.wall.id, wn.point)
  return addNode(level, p)
}

function wallExists(level: Level, a: ID, b: ID) {
  return Object.values(level.walls).some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a))
}

/** Agrega una pared entre dos puntos, uniendo/dividiendo lo que haga falta. */
export function addWall(level: Level, pa: Vec2, pb: Vec2, thickness = 0.15, surfaces?: { left: Surface; right: Surface }) {
  if (dist(pa, pb) < 0.05) return
  const A = ensureNode(level, pa)
  const B = ensureNode(level, pb)
  if (A === B) return
  const a = level.nodes[A], b = level.nodes[B]
  // Cortar paredes existentes que se cruzan con la nueva
  for (const w of Object.values(level.walls)) {
    const c = level.nodes[w.a], d = level.nodes[w.b]
    if ([w.a, w.b].includes(A) || [w.a, w.b].includes(B)) continue
    const r = sub(b, a), s = sub(d, c)
    if (Math.abs(cross(r, s)) < 1e-9) continue
    const ip = lineIntersect(a, r, c, s)
    if (!ip) continue
    const t1 = projectOnSegment(ip, a, b), t2 = projectOnSegment(ip, c, d)
    if (t1.dist < 1e-4 && t2.dist < 1e-4 && t1.t > 0.001 && t1.t < 0.999 && t2.t > 0.001 && t2.t < 0.999) {
      splitWallAt(level, w.id, ip)
    }
  }
  // Todos los nodos que caen sobre el segmento nuevo, en orden
  const on = Object.values(level.nodes)
    .map((n) => ({ n, pr: projectOnSegment(n, a, b) }))
    .filter(({ pr }) => pr.dist < 0.01)
    .sort((p, q) => p.pr.t - q.pr.t)
    .map(({ n }) => n.id)
  const ids = [A, ...on.filter((id) => id !== A && id !== B), B]
  for (let i = 0; i < ids.length - 1; i++) {
    if (wallExists(level, ids[i], ids[i + 1])) continue
    const id = newId()
    level.walls[id] = {
      id, a: ids[i], b: ids[i + 1], thickness,
      left: structuredClone(surfaces?.left ?? DEFAULT_WALL_SURFACE),
      right: structuredClone(surfaces?.right ?? DEFAULT_WALL_SURFACE),
    }
  }
}

export function addRectWalls(level: Level, x0: number, y0: number, x1: number, y1: number, thickness = 0.15) {
  const [ax, bx] = [Math.min(x0, x1), Math.max(x0, x1)]
  const [ay, by] = [Math.min(y0, y1), Math.max(y0, y1)]
  const pts = [{ x: ax, y: ay }, { x: bx, y: ay }, { x: bx, y: by }, { x: ax, y: by }]
  for (let i = 0; i < 4; i++) addWall(level, pts[i], pts[(i + 1) % 4], thickness)
}

/** Elimina nodos sueltos y une paredes colineales partidas innecesariamente. */
export function cleanup(level: Level) {
  const degree: Record<ID, ID[]> = {}
  for (const w of Object.values(level.walls)) {
    ;(degree[w.a] ||= []).push(w.id)
    ;(degree[w.b] ||= []).push(w.id)
  }
  for (const id in level.nodes) if (!degree[id]) delete level.nodes[id]
  for (const nid in degree) {
    const ws = degree[nid]
    if (ws.length !== 2) continue
    const [w1, w2] = ws.map((id) => level.walls[id])
    if (!w1 || !w2 || w1.thickness !== w2.thickness) continue
    const o1 = w1.a === nid ? w1.b : w1.a
    const o2 = w2.a === nid ? w2.b : w2.a
    const N = level.nodes[nid], P = level.nodes[o1], Q = level.nodes[o2]
    const pr = projectOnSegment(N, P, Q)
    if (pr.dist > 0.002 || o1 === o2) continue
    // fusionar: w1 pasa a ir de o1 a o2; reubicar aberturas
    const centers = Object.values(level.openings)
      .filter((o) => o.wall === w1.id || o.wall === w2.id)
      .map((o) => ({ o, c: openingCenter(level, o)! }))
    w1.a = o1
    w1.b = o2
    delete level.walls[w2.id]
    delete level.nodes[nid]
    for (const { o, c } of centers) {
      o.wall = w1.id
      o.t = projectOnSegment(c, P, Q).t * dist(P, Q)
    }
    degree[o2] = degree[o2].map((x) => (x === w2.id ? w1.id : x))
  }
}

export function deleteWall(level: Level, id: ID) {
  delete level.walls[id]
  for (const o of Object.values(level.openings)) if (o.wall === id) delete level.openings[o.id]
  cleanup(level)
}

export function deleteNode(level: Level, id: ID) {
  for (const w of Object.values(level.walls)) if (w.a === id || w.b === id) deleteWall(level, w.id)
  delete level.nodes[id]
}

/** Recalcula las habitaciones a partir de las paredes, conservando nombre/tipo/piso. */
export function syncRooms(level: Level, hint?: { rect: [number, number, number, number]; type: RoomType } | null, before?: Level) {
  const faces = findFaces(level)
  const old = Object.values(level.rooms)
  const prevNodes = before?.nodes ?? level.nodes
  const oldPoly = (r: Room) => r.nodes.map((id) => prevNodes[id] ?? level.nodes[id]).filter(Boolean)
  const used = new Set<ID>()
  const rooms: Record<ID, Room> = {}
  const counters: Record<string, number> = {}
  for (const r of old) counters[r.type] = (counters[r.type] || 0) + 1
  for (const f of faces) {
    const pts = f.map((id) => level.nodes[id])
    const key = [...f].sort().join(',')
    let match = old.find((r) => !used.has(r.id) && [...r.nodes].sort().join(',') === key)
    if (!match) {
      match = old.find((r) => {
        if (used.has(r.id)) return false
        const rp = oldPoly(r)
        return rp.length >= 3 && pointInPolygon(polygonCentroid(rp), pts)
      })
    }
    const c = polygonCentroid(pts)
    if (match && !used.has(match.id)) {
      used.add(match.id)
      rooms[match.id] = { ...match, nodes: f }
    } else {
      let type: RoomType = 'otro'
      if (hint) {
        const [x0, y0, x1, y1] = hint.rect
        if (c.x > Math.min(x0, x1) && c.x < Math.max(x0, x1) && c.y > Math.min(y0, y1) && c.y < Math.max(y0, y1)) type = hint.type
      }
      // heredar de una habitación partida
      const parent = old.find((r) => {
        const rp = oldPoly(r)
        return rp.length >= 3 && pointInPolygon(c, rp)
      })
      if (parent && type === 'otro') type = parent.type
      counters[type] = (counters[type] || 0) + 1
      const n = counters[type]
      const id = newId()
      rooms[id] = {
        id,
        name: ROOM_TYPES[type].label + (n > 1 ? ' ' + n : ''),
        type,
        nodes: f,
        floor: structuredClone(parent && type === parent.type ? parent.floor : ROOM_TYPES[type].floor),
      }
    }
  }
  level.rooms = rooms
}

export function newOpening(level: Level, wallId: ID, along: number, kind: OpeningKind): Opening | null {
  const w = level.walls[wallId]
  if (!w) return null
  const def = OPENING_TYPES[kind]
  const L = dist(level.nodes[w.a], level.nodes[w.b])
  const width = Math.min(def.width, Math.max(0.4, L - 0.1))
  const t = Math.max(width / 2 + 0.05, Math.min(L - width / 2 - 0.05, along))
  return {
    id: newId(), wall: wallId, kind, style: def.styles[0], t, width, height: def.height, sill: def.sill,
    flip: false, hingeRight: false,
    frame: { material: kind === 'garaje' ? 'metal-color' : kind === 'puerta' || kind === 'puerta-doble' ? 'laca' : 'negro-mate', color: kind === 'garaje' ? '#e9e9e6' : undefined },
  }
}

export function newZone(kind: ZoneKind, x: number, y: number, w: number, d: number): Zone {
  return { id: newId(), kind, x, y, w, d, surface: structuredClone(ZONE_TYPES[kind].surface), depth: kind === 'piscina' ? 1.5 : 0 }
}

/** Lado de la pared que mira hacia dentro de una habitación */
export function roomWallSides(level: Level, room: Room): { wall: Wall; side: 'left' | 'right' }[] {
  const res: { wall: Wall; side: 'left' | 'right' }[] = []
  const n = room.nodes.length
  for (let i = 0; i < n; i++) {
    const p = room.nodes[i], q = room.nodes[(i + 1) % n]
    const w = Object.values(level.walls).find((w) => (w.a === p && w.b === q) || (w.a === q && w.b === p))
    if (!w) continue
    // Las caras se recorren con área positiva (horario en pantalla) → el interior queda a la derecha de p→q
    res.push({ wall: w, side: w.a === p ? 'right' : 'left' })
  }
  return res
}
