import type { Level, OpeningKind, Project, RoomType, ZoneKind } from './types'
import { addRectWalls, emptyLevel, findWallNear, newId, newOpening, newProject, newZone, syncRooms } from './ops'
import { CATALOG_BY_ID } from '../catalog/furniture'
import { pointInPolygon } from './geometry'

const PI = Math.PI

function room(l: Level, x0: number, y0: number, x1: number, y1: number, type: RoomType, name?: string) {
  const before = structuredClone(l)
  addRectWalls(l, x0, y0, x1, y1)
  syncRooms(l, { rect: [x0, y0, x1, y1], type }, before)
  if (name) {
    const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
    const r = Object.values(l.rooms).find((r) => pointInPolygon(c, r.nodes.map((id) => l.nodes[id])))
    if (r) r.name = name
  }
}
function op(l: Level, x: number, y: number, kind: OpeningKind, opts: Partial<{ width: number; height: number; sill: number; style: string; flip: boolean; hingeRight: boolean }> = {}) {
  const wn = findWallNear(l, { x, y }, 0.2)
  if (!wn) return
  const o = newOpening(l, wn.wall.id, wn.along, kind)
  if (!o) return
  Object.assign(o, opts)
  l.openings[o.id] = o
}
function it(l: Level, type: string, x: number, y: number, r = 0, opts: Partial<{ style: string; w: number; d: number; h: number; elev: number; color: Record<string, string> }> = {}) {
  const c = CATALOG_BY_ID[type]
  if (!c) return
  const style = opts.style ?? c.styles[0]
  const id = newId()
  const mats = c.defaults(style)
  if (opts.color) for (const k in opts.color) mats[k] = { ...mats[k], color: opts.color[k] }
  l.items[id] = { id, type, style, x, y, rot: r, w: opts.w ?? c.w, d: opts.d ?? c.d, h: opts.h ?? c.h, elev: opts.elev ?? c.elev ?? 0, mats }
}
function zone(p: Project, kind: ZoneKind, x: number, y: number, w: number, d: number) {
  const z = newZone(kind, x, y, w, d)
  p.zones[z.id] = z
}

export function templateEmpty(): Project {
  const p = newProject()
  p.lot = { x: 0, y: 0, w: 12, d: 25, ground: { material: 'cesped' } }
  return p
}

export function templateHouse(): Project {
  const p = newProject()
  p.name = 'Casa de muestra'
  p.lot = { x: 0, y: 0, w: 16, d: 28, ground: { material: 'cesped' } }
  const l = p.levels[0]
  room(l, 4, 4, 8.5, 8, 'dormitorio', 'Dormitorio principal')
  room(l, 8.5, 4, 10.5, 8, 'bano', 'Baño principal')
  room(l, 10.5, 4, 14, 8, 'dormitorio', 'Dormitorio 2')
  room(l, 4, 8, 14, 9.2, 'pasillo')
  room(l, 4, 9.2, 10.5, 15, 'sala', 'Sala y comedor')
  room(l, 10.5, 9.2, 14, 12.5, 'cocina')
  room(l, 10.5, 12.5, 12.2, 15, 'bano', 'Baño social')
  room(l, 12.2, 12.5, 14, 15, 'lavanderia')
  // pintura de algunos ambientes
  for (const w of Object.values(l.walls)) { w.left.color = '#efe8da'; w.right.color = '#efe8da' }
  // aberturas
  op(l, 4, 8.6, 'puerta', { width: 1.0, style: 'clasica' })
  op(l, 7.6, 8, 'puerta', { flip: true, hingeRight: true })
  op(l, 8.5, 5.0, 'puerta', { width: 0.8, flip: false })
  op(l, 11.2, 8, 'puerta', { flip: true })
  op(l, 9.5, 9.2, 'arco', { width: 1.4 })
  op(l, 10.5, 10.9, 'arco', { width: 1.6 })
  op(l, 10.5, 13.4, 'puerta', { width: 0.8, flip: false })
  op(l, 13.1, 15, 'puerta', { width: 0.8, style: 'vidrio', flip: true })
  op(l, 4, 6, 'ventana', { width: 1.4 })
  op(l, 9.5, 4, 'ventana', { width: 0.6, height: 0.5, sill: 1.6, style: 'abatible' })
  op(l, 12.25, 4, 'ventana', { width: 1.5 })
  op(l, 7.25, 15, 'corrediza', { width: 3.0, style: 'negro' })
  op(l, 4, 12, 'ventanal', { width: 1.8 })
  op(l, 14, 10.85, 'ventana', { width: 1.2, sill: 1.1, height: 1.0 })
  // dormitorio principal
  it(l, 'cama', 6.25, 4.075 + 1.025, 0, { style: 'moderno' })
  it(l, 'velador', 5.1, 4.3, 0, { style: 'moderno' })
  it(l, 'velador', 7.4, 4.3, 0, { style: 'moderno' })
  it(l, 'closet', 5.4, 7.625, PI, { style: 'moderno' })
  it(l, 'ventilador', 6.25, 6.2, 0)
  it(l, 'alfombra', 6.25, 6.4, 0, { w: 2.0, d: 1.4, color: { tela: '#b8a48d' } })
  // baño principal
  it(l, 'inodoro', 8.95, 4.075 + 0.34, 0)
  it(l, 'lavamanos', 9.95, 4.075 + 0.24, 0, { w: 0.8 })
  it(l, 'espejo', 9.95, 4.09, 0, { style: 'redondo', w: 0.6, h: 0.6, elev: 1.25 })
  it(l, 'ducha', 9.975, 7.475, 0, { style: 'negro' })
  // dormitorio 2
  it(l, 'cama', 12.975, 6.2, PI / 2, { style: 'nordico', w: 1.35, d: 1.9, h: 1.0 })
  it(l, 'velador', 13.6, 4.6, PI / 2, { style: 'nordico' })
  it(l, 'escritorio', 11.4, 4.4, 0, { style: 'nordico', w: 1.2, d: 0.6 })
  it(l, 'silla-oficina', 11.4, 5.15, PI)
  it(l, 'planta', 10.85, 7.5, 0, { style: 'monstera' })
  // sala y comedor
  it(l, 'mueble-tv', 6.5, 9.275 + 0.21, 0, { style: 'nordico' })
  it(l, 'tv', 6.5, 9.35, 0, { elev: 0.75 })
  it(l, 'alfombra', 6.5, 10.9, 0, { w: 2.6, d: 1.8 })
  it(l, 'mesa-centro', 6.5, 10.9, 0, { style: 'redonda', w: 0.8, d: 0.8 })
  it(l, 'sofa', 6.5, 12.0, PI, { style: 'moderno', w: 2.2 })
  it(l, 'sillon', 4.9, 10.9, -PI / 2, { style: 'nordico' })
  it(l, 'lampara-pie', 4.5, 12.3, 0, { style: 'nordico' })
  it(l, 'mesa-comedor', 6.4, 13.85, 0, { style: 'nordico', w: 1.6, d: 0.9 })
  for (const dx of [-0.45, 0.45]) {
    it(l, 'silla', 6.4 + dx, 13.15, 0, { style: 'nordico' })
    it(l, 'silla', 6.4 + dx, 14.55, PI, { style: 'nordico' })
  }
  it(l, 'lampara-colgante', 6.4, 13.85, 0, { style: 'nordico' })
  it(l, 'planta', 4.45, 14.55, 0, { style: 'ficus', h: 1.6 })
  it(l, 'cuadro', 10.42, 13.7, PI / 2, { w: 1.0, d: 0.03, h: 0.7 })
  it(l, 'aire', 8.7, 9.275 + 0.11, 0)
  // cocina
  it(l, 'refri-americana', 11.04, 9.275 + 0.375, 0, { style: 'inox' })
  it(l, 'gabinete-bajo', 13.625, 9.85, PI / 2, { w: 1.1, style: 'moderno' })
  it(l, 'fregadero', 13.625, 10.9, PI / 2, { style: 'moderno' })
  it(l, 'cocina', 13.625, 11.78, PI / 2, { style: 'induccion' })
  it(l, 'campana', 13.675, 11.78, PI / 2, { elev: 1.55 })
  it(l, 'gabinete-bajo', 13.625, 12.29, PI / 2, { w: 0.25, style: 'moderno' })
  it(l, 'isla', 11.75, 11.3, PI / 2, { w: 1.4, d: 0.8, style: 'moderno' })
  // baño social
  it(l, 'inodoro', 11.0, 14.925 - 0.34, PI, { style: 'clasico' })
  it(l, 'lavamanos', 11.75, 14.925 - 0.24, PI, { style: 'vintage', w: 0.6 })
  it(l, 'espejo', 11.75, 14.91, PI, { style: 'vintage', w: 0.5, h: 0.7, elev: 1.15 })
  // lavandería
  it(l, 'lavadora', 13.625, 12.95, PI / 2)
  it(l, 'secadora', 13.625, 13.6, PI / 2)
  it(l, 'lavadero', 12.75, 12.875, 0, { w: 0.9 })
  // exterior
  zone(p, 'deck', 4, 15.1, 8, 1.6)
  zone(p, 'piscina', 5, 17.6, 6, 3.4)
  zone(p, 'entrada', 0.6, 0, 3, 11)
  zone(p, 'jardinera', 4.5, 2.9, 4.5, 0.6)
  zone(p, 'patio', 12, 15.1, 3, 3)
  it(l, 'auto', 2.1, 4.8, PI / 2, { style: 'suv', w: 4.7, d: 1.85, h: 1.72, color: { cuerpo: '#d9dcdf' } })
  it(l, 'reposera', 12.0, 19.3, 0)
  it(l, 'reposera', 13.0, 19.3, 0)
  it(l, 'juego-terraza', 2.4, 18.5, 0)
  it(l, 'parrilla', 13.5, 16.0, 0)
  it(l, 'arbol', 2.2, 24.5, 0, { style: 'guayacan' })
  it(l, 'arbol', 14.3, 23.8, 0, { style: 'palmera', w: 3, d: 3, h: 6.5 })
  it(l, 'arbol', 8.5, 26.0, 0, { style: 'frondoso' })
  it(l, 'hamaca', 8.0, 23.0, 0)
  for (const x of [5.2, 6.4, 7.6, 8.6]) it(l, 'arbusto', x, 3.2, 0, { w: 0.55, d: 0.55, h: 0.5 })
  it(l, 'arbusto', 15.2, 10, 0, { style: 'rect', w: 0.6, d: 8, h: 1.6 })
  return p
}

export function templateApartment(): Project {
  const p = newProject()
  p.name = 'Departamento 2 dormitorios'
  p.lot = { x: 0, y: 0, w: 12, d: 12, ground: { material: 'hormigon-entrada' } }
  const l = p.levels[0]
  room(l, 2, 2, 7, 6, 'sala', 'Sala y comedor')
  room(l, 7, 2, 10, 4.5, 'cocina')
  room(l, 7, 4.5, 10, 6, 'bano')
  room(l, 2, 6, 6, 10.5, 'dormitorio', 'Dormitorio principal')
  room(l, 6, 6, 10, 10.5, 'dormitorio', 'Dormitorio 2')
  op(l, 5.3, 6, 'puerta', { flip: true })
  op(l, 6.5, 6, 'puerta', { width: 0.8, flip: true, hingeRight: true })
  op(l, 7, 5.25, 'puerta', { width: 0.7, flip: true })
  op(l, 7, 3.3, 'arco', { width: 1.4 })
  op(l, 2, 4.8, 'puerta', { style: 'moderna' })
  op(l, 3.8, 2, 'corrediza', { width: 2.4, style: 'aluminio' })
  op(l, 8.5, 2, 'ventana', { width: 1.2, sill: 1.1, height: 1.0 })
  op(l, 2, 8.3, 'ventana', { width: 1.4 })
  op(l, 10, 8.3, 'ventana', { width: 1.4 })
  op(l, 10, 5.25, 'ventana', { width: 0.6, height: 0.5, sill: 1.6, style: 'abatible' })
  zone(p, 'deck', 2.2, 0.6, 4.2, 1.35)
  it(l, 'reposera', 5.5, 1.3, PI / 2, { w: 0.6, d: 1.6 })
  it(l, 'planta', 2.6, 1.0, 0, { style: 'helecho' })
  it(l, 'mueble-tv', 2.075 + 0.21, 3.3, -PI / 2, { style: 'nordico', w: 1.6 })
  it(l, 'tv', 2.1, 3.3, -PI / 2, { elev: 0.75, w: 1.25, h: 0.72 })
  it(l, 'sofa', 4.3, 3.3, PI / 2, { style: 'nordico', w: 2.0 })
  it(l, 'alfombra', 3.2, 3.3, PI / 2, { w: 2.0, d: 1.4 })
  it(l, 'mesa-centro', 3.2, 3.3, PI / 2, { style: 'nordico', w: 0.9, d: 0.5 })
  it(l, 'mesa-redonda', 5.9, 5.0, 0, { style: 'nordico', w: 0.9, d: 0.9 })
  it(l, 'silla', 5.9, 4.4, 0, { style: 'moderno' })
  it(l, 'silla', 5.9, 5.6, PI, { style: 'moderno' })
  it(l, 'silla', 5.3, 5.0, -PI / 2, { style: 'moderno' })
  it(l, 'refri', 9.55, 2.075 + 0.35, 0, { style: 'inox' })
  it(l, 'gabinete-bajo', 9.625, 3.55, PI / 2, { w: 1.0 })
  it(l, 'cocina', 8.5, 2.075 + 0.325, 0, { style: 'gas', w: 0.6 })
  it(l, 'fregadero', 7.7, 2.375, 0, { w: 0.8 })
  it(l, 'gabinete-alto', 8.5, 2.075 + 0.175, 0, { w: 1.6 })
  it(l, 'inodoro', 7.5, 5.925 - 0.34, PI)
  it(l, 'lavamanos', 8.3, 5.925 - 0.24, PI, { w: 0.6 })
  it(l, 'ducha', 9.45, 5.25, 0, { w: 0.9, d: 1.35 })
  it(l, 'cama', 4.0, 10.425 - 1.025, PI, { style: 'vintage' })
  it(l, 'velador', 2.8, 10.2, PI, { style: 'vintage' })
  it(l, 'velador', 5.2, 10.2, PI, { style: 'vintage' })
  it(l, 'comoda', 2.075 + 0.24, 7.2, -PI / 2, { style: 'vintage', w: 1.0 })
  it(l, 'cama', 8.0, 10.425 - 0.95, PI, { style: 'nordico', w: 1.05, d: 1.9, h: 0.95 })
  it(l, 'closet', 9.625, 7.4, PI / 2, { w: 1.6, style: 'nordico' })
  it(l, 'escritorio', 6.6, 8.2, -PI / 2, { style: 'nordico', w: 1.1, d: 0.55 })
  return p
}

export const TEMPLATES: { id: string; name: string; desc: string; make: () => Project }[] = [
  { id: 'casa', name: 'Casa con jardín y piscina', desc: '3 ambientes privados, sala-comedor, cocina abierta, piscina', make: templateHouse },
  { id: 'depto', name: 'Departamento 2 dormitorios', desc: '≈ 68 m² con balcón', make: templateApartment },
  { id: 'vacio', name: 'Lote vacío', desc: 'Empiecen desde cero', make: templateEmpty },
]

void emptyLevel
