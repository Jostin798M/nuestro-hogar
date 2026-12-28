import * as THREE from 'three'
import type { Surface } from '../model/types'
import { getMaterial } from '../three/materials'
import { box, rbox, cyl, rod, sphere, lathe, torus, extrude, group, rng, mesh, boxGeo } from '../three/prims'

// ======================================================================
// Catálogo de muebles procedurales. Cada mueble se construye por código
// a partir de sus medidas (w ancho, d fondo, h alto) y su estilo.
// Sistema local: x = ancho, y = arriba, z = fondo (el FRENTE mira a +z).
// ======================================================================

export type FurnCat = 'sala' | 'comedor' | 'dormitorio' | 'cocina' | 'bano' | 'lavanderia' | 'oficina' | 'deco' | 'iluminacion' | 'exterior' | 'vehiculos' | 'clima'

export const FURN_CAT_LABEL: Record<FurnCat, string> = {
  sala: '🛋️ Sala', comedor: '🍽️ Comedor', dormitorio: '🛏️ Dormitorio', cocina: '🍳 Cocina',
  bano: '🛁 Baño', lavanderia: '🧺 Lavandería', oficina: '💻 Oficina', deco: '🪴 Decoración',
  iluminacion: '💡 Iluminación', clima: '❄️ Clima', exterior: '🌳 Exterior', vehiculos: '🚗 Vehículos',
}

export const STYLE_LABEL: Record<string, string> = {
  moderno: 'Moderno', nordico: 'Nórdico', vintage: 'Vintage', industrial: 'Industrial', rustico: 'Rústico', clasico: 'Clásico',
  inox: 'Acero inox', negro: 'Negro', blanco: 'Blanco', retro: 'Retro', gas: 'A gas', induccion: 'Inducción',
  frondoso: 'Frondoso', palmera: 'Palmera', pino: 'Pino', guayacan: 'Guayacán (flores amarillas)', jacaranda: 'Jacarandá',
  sedan: 'Sedán', suv: 'SUV', pickup: 'Camioneta', hatchback: 'Hatchback',
  rect: 'Rectangular', redonda: 'Redonda', redondo: 'Redondo', exenta: 'Exenta', empotrada: 'Empotrada',
  monstera: 'Monstera', ficus: 'Ficus', suculenta: 'Suculenta', cactus: 'Cactus', helecho: 'Helecho',
  boho: 'Boho', minimalista: 'Minimalista', split: 'Split', techo: 'De techo', pared: 'De pared',
}

export interface SlotDef { label: string; cats: string[] }
export interface BuildCtx { w: number; d: number; h: number; style: string; m: (slot: string) => THREE.Material; seed: string }
export interface CatalogItem {
  id: string
  name: string
  cat: FurnCat
  styles: string[]
  w: number; d: number; h: number
  elev?: number
  minW?: number; maxW?: number
  slots: Record<string, SlotDef>
  defaults: (style: string) => Record<string, Surface>
  price: { gye: number; cue: number; nor: number }
  build: (c: BuildCtx) => THREE.Object3D
  keepRatio?: boolean
}

const F = (id: string) => getMaterial({ material: id })
const S = (material: string, color?: string): Surface => ({ material, color })
const pr = (gye: number, cue: number, nor: number) => ({ gye, cue, nor })

const SL = {
  tela: { label: 'Tapizado', cats: ['tela'] },
  madera: { label: 'Madera / acabado', cats: ['madera'] },
  patas: { label: 'Patas', cats: ['madera', 'metal'] },
  estructura: { label: 'Estructura', cats: ['madera', 'metal'] },
  frentes: { label: 'Frentes / puertas', cats: ['madera'] },
  encimera: { label: 'Encimera', cats: ['encimera', 'madera'] },
  tiradores: { label: 'Tiradores', cats: ['metal'] },
  cuerpo: { label: 'Cuerpo', cats: ['metal', 'basico'] },
  sabana: { label: 'Ropa de cama', cats: ['tela'] },
  cubierta: { label: 'Cubierta', cats: ['madera', 'encimera', 'metal'] },
  color: { label: 'Color', cats: ['basico', 'tela', 'metal'] },
  marco: { label: 'Marco', cats: ['metal', 'madera'] },
  hojas: { label: 'Follaje', cats: ['basico'] },
  maceta: { label: 'Maceta', cats: ['basico', 'metal', 'madera'] },
  pantalla: { label: 'Pantalla', cats: ['tela', 'metal', 'basico'] },
  griferia: { label: 'Grifería', cats: ['metal'] },
}

// ---------------- Patas por estilo ----------------
function legs(g: THREE.Object3D, w: number, d: number, h: number, style: string, mat: THREE.Material, inset = 0.04) {
  const xs = [-w / 2 + inset, w / 2 - inset], zs = [-d / 2 + inset, d / 2 - inset]
  if (h <= 0.001) return
  if (style === 'industrial') {
    for (const x of xs) {
      rod(g, new THREE.Vector3(x, 0, zs[0]), new THREE.Vector3(x, h, zs[0]), 0.012, mat, 4)
      rod(g, new THREE.Vector3(x, 0, zs[1]), new THREE.Vector3(x, h, zs[1]), 0.012, mat, 4)
      rod(g, new THREE.Vector3(x, 0.012, zs[0]), new THREE.Vector3(x, 0.012, zs[1]), 0.012, mat, 4)
    }
    return
  }
  for (const x of xs) for (const z of zs) {
    if (style === 'nordico') {
      const a = new THREE.Vector3(x + Math.sign(x) * 0.03, 0, z + Math.sign(z) * 0.03)
      const b = new THREE.Vector3(x, h, z)
      const L = a.distanceTo(b)
      const me = mesh(new THREE.CylinderGeometry(0.022, 0.013, L, 12), mat)
      me.position.copy(a).add(b).multiplyScalar(0.5)
      me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
      g.add(me)
    } else if (style === 'vintage' || style === 'clasico') {
      lathe(g, [[0.018, 0], [0.022, h * 0.1], [0.016, h * 0.2], [0.026, h * 0.35], [0.018, h * 0.55], [0.022, h * 0.85], [0.03, h * 0.9], [0.03, h]], mat, x, 0, z, 16)
    } else if (style === 'rustico') {
      box(g, 0.07, h, 0.07, mat, x, 0, z)
    } else {
      box(g, 0.025, h, 0.025, mat, x, 0, z)
    }
  }
}

function legsDefault(style: string): Surface {
  return style === 'nordico' ? S('roble-blanco') : style === 'vintage' || style === 'clasico' ? S('nogal') : style === 'rustico' ? S('madera-cocina') : S('negro-mate')
}
function woodDefault(style: string): Surface {
  return style === 'nordico' ? S('roble-blanco') : style === 'vintage' || style === 'clasico' ? S('nogal') : style === 'rustico' ? S('madera-cocina') : style === 'industrial' ? S('roble') : S('laca', '#f2f1ee')
}
function handle(g: THREE.Object3D, x: number, y: number, z: number, style: string, mat: THREE.Material, vertical = false, len = 0.12) {
  if (style === 'vintage' || style === 'clasico') {
    sphere(g, 0.014, mat, x, y, z + 0.012, 1, 1, 1, 10)
  } else if (style === 'moderno') {
    box(g, vertical ? 0.012 : len, vertical ? len : 0.012, 0.012, mat, x, y - (vertical ? len / 2 : 0.006), z + 0.012)
  } else {
    const a = new THREE.Vector3(vertical ? x : x - len / 2, vertical ? y - len / 2 : y, z + 0.025)
    const b = new THREE.Vector3(vertical ? x : x + len / 2, vertical ? y + len / 2 : y, z + 0.025)
    rod(g, a, b, 0.006, mat, 8)
  }
}

// ---------------- Sala ----------------
function sofaCore(g: THREE.Object3D, w: number, d: number, h: number, style: string, fab: THREE.Material, leg: THREE.Material, seats?: number) {
  const legH = style === 'moderno' ? 0.06 : style === 'vintage' ? 0.1 : 0.14
  const armW = style === 'vintage' ? 0.2 : style === 'nordico' ? 0.11 : 0.16
  const armH = style === 'vintage' ? Math.min(h * 0.85, 0.72) : 0.62
  const seatH = 0.44
  const baseH = seatH - 0.14 - legH
  const r = style === 'moderno' ? 0.03 : 0.05
  const inner = w - armW * 2
  // base
  rbox(g, w, baseH, d, 0.02, fab, 0, legH, 0)
  // respaldo
  const backT = style === 'vintage' ? 0.22 : 0.18
  rbox(g, w - (style === 'vintage' ? 0 : armW * 2 - 0.02), h - legH, backT, r, fab, 0, legH, -d / 2 + backT / 2)
  // brazos
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 - armW / 2)
    rbox(g, armW, armH - legH, d, r, fab, x, legH, 0)
    if (style === 'vintage') {
      const c = mesh(new THREE.CylinderGeometry(armW * 0.62, armW * 0.62, d, 20), fab)
      c.rotation.x = Math.PI / 2
      c.position.set(x + sx * 0.02, armH - 0.02, 0)
      g.add(c)
    }
  }
  // cojines de asiento
  const n = seats ?? Math.max(1, Math.round(inner / 0.75))
  const cw = inner / n
  for (let i = 0; i < n; i++) {
    const x = -inner / 2 + cw * (i + 0.5)
    rbox(g, cw - 0.012, 0.15, d - backT - 0.02, 0.05, fab, x, legH + baseH, backT / 2 + 0.005)
    if (style !== 'vintage') rbox(g, cw - 0.03, Math.max(0.2, h - seatH - 0.06), 0.16, 0.06, fab, x, seatH + 0.0, -d / 2 + backT + 0.06)
  }
  if (style === 'vintage') {
    // botones capitoné
    const dark = fab
    for (let row = 0; row < 2; row++) for (let i = 0; i < Math.round(w / 0.18); i++) {
      sphere(g, 0.012, dark, -w / 2 + 0.25 + i * 0.18 + (row % 2) * 0.09, seatH + 0.12 + row * 0.13, -d / 2 + backT + 0.002, 1, 1, 0.5, 8)
    }
  }
  legs(g, w, d, legH, style === 'moderno' ? 'moderno' : style, leg, 0.06)
}

const sofa: CatalogItem = {
  id: 'sofa', name: 'Sofá', cat: 'sala', styles: ['moderno', 'nordico', 'vintage', 'industrial'], w: 2.1, d: 0.92, h: 0.84, minW: 1.2, maxW: 3.5,
  slots: { tela: SL.tela, patas: SL.patas },
  defaults: (s) => ({ tela: s === 'vintage' ? S('terciopelo', '#2f4f46') : s === 'industrial' ? S('cuero-marron') : s === 'nordico' ? S('lino', '#bdb6a6') : S('boucle'), patas: legsDefault(s) }),
  price: pr(650, 600, 12000),
  build: (c) => { const g = group(); sofaCore(g, c.w, c.d, c.h, c.style, c.m('tela'), c.m('patas')); return g },
}

const sofaL: CatalogItem = {
  id: 'sofa-l', name: 'Sofá esquinero (L)', cat: 'sala', styles: ['moderno', 'nordico'], w: 2.8, d: 1.7, h: 0.84, minW: 2, maxW: 4,
  slots: { tela: SL.tela, patas: SL.patas },
  defaults: (s) => ({ tela: s === 'nordico' ? S('lino', '#9aa3a0') : S('tela-lisa', '#7d8186'), patas: legsDefault(s) }),
  price: pr(1100, 1000, 20000),
  build: (c) => {
    const g = group()
    const d0 = 0.95
    const main = group(g, 0, 0, -c.d / 2 + d0 / 2)
    sofaCore(main, c.w, d0, c.h, c.style, c.m('tela'), c.m('patas'))
    // chaise longue a la izquierda
    const cw = 0.9, cd = c.d - d0 + 0.02
    const legH = c.style === 'moderno' ? 0.06 : 0.14
    rbox(g, cw, 0.3 - legH + 0.0, cd, 0.02, c.m('tela'), -c.w / 2 + cw / 2, legH, c.d / 2 - cd / 2)
    rbox(g, cw - 0.16, 0.15, cd + 0.01, 0.05, c.m('tela'), -c.w / 2 + cw / 2 + 0.08, 0.3, c.d / 2 - cd / 2 - 0.01)
    rbox(g, 0.16, 0.62 - legH, cd, 0.03, c.m('tela'), -c.w / 2 + 0.08, legH, c.d / 2 - cd / 2)
    legs(g, cw, cd, legH, c.style, c.m('patas'), 0.06)
    g.children[g.children.length - 1]
    return g
  },
}

const sillon: CatalogItem = {
  id: 'sillon', name: 'Sillón', cat: 'sala', styles: ['moderno', 'nordico', 'vintage', 'industrial'], w: 0.85, d: 0.85, h: 0.82,
  slots: { tela: SL.tela, patas: SL.patas },
  defaults: (s) => ({ tela: s === 'vintage' ? S('terciopelo', '#7a3b2e') : s === 'industrial' ? S('cuero-marron') : s === 'nordico' ? S('boucle') : S('tela-lisa', '#5e6b73'), patas: legsDefault(s) }),
  price: pr(320, 300, 6500),
  build: (c) => { const g = group(); sofaCore(g, c.w, c.d, c.h, c.style, c.m('tela'), c.m('patas'), 1); return g },
}

function tableBuild(c: BuildCtx, topT = 0.035, round = false) {
  const g = group()
  const top = c.m('cubierta'), leg = c.m('patas')
  const legH = c.h - topT
  if (round) {
    cyl(g, c.w / 2, c.w / 2, topT, top, 0, legH, 0, 48)
    if (c.style === 'nordico' || c.style === 'rustico') {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        const r = c.w * 0.3
        rod(g, new THREE.Vector3(Math.cos(a) * (r + 0.05), 0, Math.sin(a) * (r + 0.05)), new THREE.Vector3(Math.cos(a) * r, legH, Math.sin(a) * r), 0.02, leg, 12)
      }
    } else {
      // pedestal tipo tulipán
      lathe(g, [[c.w * 0.26, 0], [c.w * 0.25, 0.02], [0.04, 0.12], [0.035, legH - 0.1], [0.12, legH]], leg, 0, 0, 0, 32)
    }
    return g
  }
  box(g, c.w, topT, c.d, top, 0, legH, 0)
  if (c.style === 'industrial') {
    for (const sx of [-1, 1]) {
      const x = sx * (c.w / 2 - 0.08)
      rod(g, new THREE.Vector3(x, 0, -c.d / 2 + 0.05), new THREE.Vector3(x, legH, c.d / 2 - 0.05), 0.014, leg, 4)
      rod(g, new THREE.Vector3(x, 0, c.d / 2 - 0.05), new THREE.Vector3(x, legH, -c.d / 2 + 0.05), 0.014, leg, 4)
      box(g, 0.03, 0.03, c.d - 0.1, leg, x, legH - 0.03, 0)
      box(g, 0.03, 0.03, c.d - 0.1, leg, x, 0, 0)
    }
  } else {
    legs(g, c.w, c.d, legH, c.style, leg, c.style === 'rustico' ? 0.08 : 0.06)
    if (c.style === 'vintage' || c.style === 'clasico' || c.style === 'rustico') {
      box(g, c.w - 0.14, 0.08, 0.02, top, 0, legH - 0.08, c.d / 2 - 0.07)
      box(g, c.w - 0.14, 0.08, 0.02, top, 0, legH - 0.08, -c.d / 2 + 0.07)
    }
  }
  return g
}

const mesaCentro: CatalogItem = {
  id: 'mesa-centro', name: 'Mesa de centro', cat: 'sala', styles: ['moderno', 'nordico', 'vintage', 'industrial', 'redonda'], w: 1.1, d: 0.6, h: 0.42,
  slots: { cubierta: SL.cubierta, patas: SL.patas },
  defaults: (s) => ({ cubierta: s === 'moderno' ? S('encimera-marmol') : woodDefault(s === 'redonda' ? 'nordico' : s), patas: legsDefault(s === 'redonda' ? 'moderno' : s) }),
  price: pr(180, 170, 3500),
  build: (c) => {
    if (c.style === 'redonda') return tableBuild({ ...c, style: 'moderno' }, 0.03, true)
    const g = tableBuild(c, c.style === 'moderno' ? 0.05 : 0.035)
    if (c.style === 'vintage' || c.style === 'nordico') box(g, c.w - 0.12, 0.02, c.d - 0.12, c.m('cubierta'), 0, 0.1, 0)
    return g
  },
}

const muebleTv: CatalogItem = {
  id: 'mueble-tv', name: 'Mueble de TV', cat: 'sala', styles: ['moderno', 'nordico', 'vintage', 'industrial'], w: 1.8, d: 0.42, h: 0.5,
  slots: { madera: SL.madera, patas: SL.patas, tiradores: SL.tiradores },
  defaults: (s) => ({ madera: woodDefault(s), patas: legsDefault(s), tiradores: s === 'vintage' ? S('dorado') : S('negro-mate') }),
  price: pr(280, 260, 5000),
  build: (c) => {
    const g = group()
    const legH = c.style === 'moderno' ? 0.0 : 0.16
    const H = c.h - legH
    box(g, c.w, H, c.d, c.m('madera'), 0, legH, 0)
    const n = Math.max(2, Math.round(c.w / 0.45))
    const dw = c.w / n
    for (let i = 0; i < n; i++) {
      const x = -c.w / 2 + dw * (i + 0.5)
      if (c.style === 'industrial' && i % 2 === 1) {
        box(g, dw - 0.03, H - 0.05, 0.01, F('negro-mate'), x, legH + 0.025, c.d / 2 - 0.02)
        continue
      }
      box(g, dw - 0.006, H - 0.01, 0.018, c.m('madera'), x, legH + 0.005, c.d / 2)
      if (c.style === 'nordico') {
        // listones verticales
        for (let k = 0; k < 6; k++) box(g, 0.012, H - 0.04, 0.01, c.m('madera'), x - dw / 2 + (k + 0.75) * (dw / 6.5), legH + 0.02, c.d / 2 + 0.012)
      } else handle(g, x, legH + H - 0.06, c.d / 2, c.style, c.m('tiradores'))
    }
    if (legH > 0) legs(g, c.w, c.d, legH, c.style, c.m('patas'), 0.05)
    return g
  },
}

const tv: CatalogItem = {
  id: 'tv', name: 'Televisor', cat: 'sala', styles: ['pared', 'moderno'], w: 1.45, d: 0.06, h: 0.84, elev: 0.6, keepRatio: true,
  slots: {}, defaults: () => ({}), price: pr(550, 550, 8000),
  build: (c) => {
    const g = group()
    const legH = c.style === 'moderno' ? 0.08 : 0
    box(g, c.w, c.h - legH, 0.03, F('negro-mate'), 0, legH, 0)
    const sc = mesh(boxGeo(c.w - 0.02, c.h - legH - 0.02, 0.002), F('pantalla'))
    sc.position.set(0, legH + (c.h - legH) / 2, 0.016)
    g.add(sc)
    if (legH > 0) for (const sx of [-1, 1]) box(g, 0.04, legH, 0.25, F('negro-mate'), sx * c.w * 0.35, 0, 0)
    return g
  },
}

const alfombra: CatalogItem = {
  id: 'alfombra', name: 'Alfombra', cat: 'sala', styles: ['rect', 'redonda'], w: 2.4, d: 1.7, h: 0.015,
  slots: { tela: SL.tela }, defaults: () => ({ tela: S('lino', '#d8cdb8') }), price: pr(150, 140, 3000),
  build: (c) => {
    const g = group()
    if (c.style === 'redonda') {
      const me = mesh(new THREE.CylinderGeometry(c.w / 2, c.w / 2, c.h, 48), c.m('tela'))
      me.scale.z = c.d / c.w
      me.position.y = c.h / 2
      me.castShadow = false
      g.add(me)
    } else {
      const me = rbox(g, c.w, c.h, c.d, 0.005, c.m('tela'))
      me.castShadow = false
    }
    return g
  },
}

const estanteria: CatalogItem = {
  id: 'estanteria', name: 'Estantería / librero', cat: 'sala', styles: ['moderno', 'nordico', 'industrial', 'clasico'], w: 1.0, d: 0.35, h: 1.9,
  slots: { madera: SL.madera, estructura: SL.estructura },
  defaults: (s) => ({ madera: woodDefault(s), estructura: s === 'industrial' ? S('negro-mate') : woodDefault(s) }),
  price: pr(220, 200, 4000),
  build: (c) => {
    const g = group()
    const r = rng(c.seed)
    const shelves = Math.max(3, Math.round(c.h / 0.38))
    const t = 0.022
    const side = c.style === 'industrial' ? null : c.m('estructura')
    if (side) {
      for (const sx of [-1, 1]) box(g, t, c.h, c.d, side, sx * (c.w / 2 - t / 2), 0, 0)
      box(g, c.w, c.h, 0.008, side, 0, 0, -c.d / 2 + 0.004)
    } else {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.025, c.h, 0.025, c.m('estructura'), sx * (c.w / 2 - 0.0125), 0, sz * (c.d / 2 - 0.0125))
    }
    const bookColors = ['#7a2f2f', '#2f4a6b', '#d8c9a8', '#3c5e43', '#c27a3a', '#222', '#e8e2d4', '#5b3f5e']
    for (let i = 0; i <= shelves; i++) {
      const y = (i / shelves) * (c.h - t)
      box(g, c.w - (side ? t * 2 : 0), t, c.d - 0.01, c.m('madera'), 0, y, 0.005)
      if (i < shelves && r() > 0.15) {
        let x = -c.w / 2 + 0.05
        const end = c.w / 2 - 0.05 - r() * c.w * 0.4
        while (x < end) {
          const bw = 0.02 + r() * 0.03, bh = 0.18 + r() * 0.12
          const col = bookColors[Math.floor(r() * bookColors.length)]
          box(g, bw, Math.min(bh, c.h / shelves - 0.05), c.d * 0.7, getMaterial({ material: 'color', color: col }), x + bw / 2, y + t, 0)
          x += bw + 0.003
        }
        if (r() > 0.5) sphere(g, 0.06, F('porcelana'), c.w / 2 - 0.15, y + t + 0.06, 0, 1, 1, 1, 12)
      }
    }
    return g
  },
}

// ---------------- Comedor ----------------
const mesaComedor: CatalogItem = {
  id: 'mesa-comedor', name: 'Mesa de comedor', cat: 'comedor', styles: ['moderno', 'nordico', 'vintage', 'industrial', 'rustico'], w: 1.8, d: 0.9, h: 0.76,
  slots: { cubierta: SL.cubierta, patas: SL.patas },
  defaults: (s) => ({ cubierta: s === 'moderno' ? S('encimera-cuarzo') : woodDefault(s), patas: legsDefault(s) }),
  price: pr(480, 450, 9000),
  build: (c) => tableBuild(c, c.style === 'rustico' ? 0.06 : 0.035),
}
const mesaRedonda: CatalogItem = {
  id: 'mesa-redonda', name: 'Mesa redonda', cat: 'comedor', styles: ['moderno', 'nordico'], w: 1.1, d: 1.1, h: 0.76, keepRatio: true,
  slots: { cubierta: SL.cubierta, patas: SL.patas },
  defaults: (s) => ({ cubierta: s === 'moderno' ? S('encimera-marmol') : S('roble-blanco'), patas: s === 'moderno' ? S('laca', '#f4f4f2') : S('roble-blanco') }),
  price: pr(380, 360, 7000),
  build: (c) => tableBuild(c, 0.03, true),
}

function chairBuild(c: BuildCtx) {
  const g = group()
  const seatH = 0.46
  const fab = c.m('tela'), leg = c.m('patas')
  if (c.style === 'industrial') {
    const m = c.m('patas')
    box(g, c.w, 0.02, c.d - 0.04, m, 0, seatH - 0.02, 0)
    rbox(g, c.w * 0.9, c.h - seatH, 0.02, 0.01, m, 0, seatH, -c.d / 2 + 0.03)
    legs(g, c.w, c.d - 0.04, seatH - 0.02, 'moderno', m, 0.03)
    return g
  }
  if (c.style === 'moderno') {
    rbox(g, c.w, 0.06, c.d - 0.05, 0.025, fab, 0, seatH - 0.06, 0.01)
    const back = rbox(g, c.w, c.h - seatH + 0.02, 0.05, 0.025, fab, 0, seatH - 0.02, -c.d / 2 + 0.05)
    back.rotation.x = -0.12
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      rod(g, new THREE.Vector3(sx * (c.w / 2 - 0.02), 0, sz * (c.d / 2 - 0.03)), new THREE.Vector3(sx * (c.w / 2 - 0.06), seatH - 0.06, sz * (c.d / 2 - 0.1)), 0.012, leg, 8)
    }
    return g
  }
  // nordico / vintage / rustico: asiento + respaldo de madera
  const wood = c.m('patas')
  rbox(g, c.w, 0.05, c.d - 0.04, 0.015, c.style === 'vintage' ? fab : wood, 0, seatH - 0.05, 0.01)
  legs(g, c.w, c.d - 0.04, seatH - 0.05, c.style, wood, 0.035)
  for (const sx of [-1, 1]) box(g, 0.03, c.h - seatH + 0.05, 0.03, wood, sx * (c.w / 2 - 0.035), seatH - 0.05, -c.d / 2 + 0.035)
  if (c.style === 'nordico') {
    const curve = rbox(g, c.w - 0.04, 0.08, 0.03, 0.012, wood, 0, c.h - 0.1, -c.d / 2 + 0.035)
    curve.rotation.x = -0.05
  } else if (c.style === 'vintage') {
    rbox(g, c.w - 0.06, c.h - seatH - 0.08, 0.04, 0.015, fab, 0, seatH + 0.06, -c.d / 2 + 0.035)
  } else {
    for (let i = 0; i < 3; i++) box(g, c.w - 0.06, 0.05, 0.025, wood, 0, seatH + 0.12 + i * 0.13, -c.d / 2 + 0.035)
  }
  return g
}
const silla: CatalogItem = {
  id: 'silla', name: 'Silla de comedor', cat: 'comedor', styles: ['moderno', 'nordico', 'vintage', 'industrial', 'rustico'], w: 0.46, d: 0.52, h: 0.85,
  slots: { tela: SL.tela, patas: SL.patas },
  defaults: (s) => ({ tela: s === 'vintage' ? S('terciopelo', '#6b4f2a') : S('boucle'), patas: s === 'industrial' ? S('metal-color', '#2d4a3e') : legsDefault(s) }),
  price: pr(75, 70, 1500),
  build: chairBuild,
}

const bancoAlto: CatalogItem = {
  id: 'banco-alto', name: 'Banco alto de barra', cat: 'cocina', styles: ['moderno', 'nordico', 'industrial'], w: 0.42, d: 0.42, h: 0.75,
  slots: { tela: SL.tela, patas: SL.patas },
  defaults: (s) => ({ tela: s === 'industrial' ? S('roble') : S('cuero-negro'), patas: legsDefault(s) }),
  price: pr(70, 65, 1300),
  build: (c) => {
    const g = group()
    cyl(g, c.w / 2, c.w / 2 - 0.02, 0.05, c.m('tela'), 0, c.h - 0.05, 0, 28)
    legs(g, c.w * 0.8, c.d * 0.8, c.h - 0.05, c.style, c.m('patas'), 0.03)
    torus(g, c.w * 0.36, 0.008, c.m('patas'), 0, 0.28, 0).rotation.x = Math.PI / 2
    return g
  },
}

// ---------------- Dormitorio ----------------
const cama: CatalogItem = {
  id: 'cama', name: 'Cama', cat: 'dormitorio', styles: ['moderno', 'nordico', 'vintage', 'industrial', 'rustico'], w: 1.6, d: 2.05, h: 1.1, minW: 0.9, maxW: 2.2,
  slots: { estructura: SL.estructura, tela: { label: 'Cabecero tapizado', cats: ['tela'] }, sabana: SL.sabana },
  defaults: (s) => ({
    estructura: s === 'industrial' || s === 'vintage' ? S('metal-color', s === 'vintage' ? '#e9e4d8' : '#222222') : woodDefault(s),
    tela: S('terciopelo', '#b9a58f'),
    sabana: S('lino', s === 'nordico' ? '#e8e3d9' : s === 'rustico' ? '#a87552' : '#d9dde1'),
  }),
  price: pr(520, 480, 10000),
  build: (c) => {
    const g = group()
    const fr = c.m('estructura')
    const frameH = c.style === 'moderno' ? 0.3 : 0.32
    const legH = c.style === 'moderno' ? 0.0 : 0.12
    const isMetal = c.style === 'industrial' || c.style === 'vintage'
    if (!isMetal) box(g, c.w, frameH - legH, c.d - 0.05, c.style === 'moderno' ? c.m('tela') : fr, 0, legH, 0.025)
    else box(g, c.w - 0.04, 0.04, c.d - 0.08, fr, 0, frameH - 0.08, 0.03)
    if (legH > 0) legs(g, c.w, c.d - 0.05, legH, isMetal ? 'moderno' : c.style, fr, 0.05)
    // colchón y ropa
    rbox(g, c.w - 0.06, 0.24, c.d - 0.1, 0.06, F('porcelana'), 0, frameH - 0.04, 0.04)
    const duvet = rbox(g, c.w - 0.0, 0.08, (c.d - 0.1) * 0.72, 0.04, c.m('sabana'), 0, frameH + 0.16, 0.04 + (c.d - 0.1) * 0.14)
    duvet.scale.x = 1.02
    // almohadas
    const nP = c.w > 1.2 ? 2 : 1
    for (let i = 0; i < nP; i++) {
      const x = nP === 1 ? 0 : (i - 0.5) * (c.w / 2)
      rbox(g, Math.min(0.7, c.w / nP - 0.1), 0.14, 0.42, 0.06, F('porcelana'), x, frameH + 0.18, -c.d / 2 + 0.32)
    }
    // cabecero
    const hb = c.h
    if (c.style === 'moderno') rbox(g, c.w + 0.1, hb, 0.1, 0.03, c.m('tela'), 0, 0, -c.d / 2 + 0.05)
    else if (c.style === 'nordico') {
      box(g, c.w + 0.04, hb * 0.55, 0.04, fr, 0, hb * 0.38, -c.d / 2 + 0.02)
      for (const sx of [-1, 1]) box(g, 0.05, hb * 0.93, 0.05, fr, sx * (c.w / 2), 0, -c.d / 2 + 0.025)
    } else if (c.style === 'rustico') {
      box(g, c.w + 0.12, hb, 0.08, fr, 0, 0, -c.d / 2 + 0.04)
    } else {
      // hierro: barrotes
      for (const sx of [-1, 1]) cyl(g, 0.022, 0.022, hb, fr, sx * (c.w / 2), 0, -c.d / 2 + 0.03, 12)
      rod(g, new THREE.Vector3(-c.w / 2, hb - 0.03, -c.d / 2 + 0.03), new THREE.Vector3(c.w / 2, hb - 0.03, -c.d / 2 + 0.03), 0.018, fr)
      rod(g, new THREE.Vector3(-c.w / 2, frameH + 0.15, -c.d / 2 + 0.03), new THREE.Vector3(c.w / 2, frameH + 0.15, -c.d / 2 + 0.03), 0.012, fr)
      const n = Math.round(c.w / 0.12)
      for (let i = 1; i < n; i++) {
        const x = -c.w / 2 + (i / n) * c.w
        rod(g, new THREE.Vector3(x, frameH + 0.15, -c.d / 2 + 0.03), new THREE.Vector3(x, hb - 0.03, -c.d / 2 + 0.03), 0.007, fr, 6)
      }
      if (c.style === 'vintage') for (const sx of [-1, 1]) sphere(g, 0.035, F('dorado'), sx * (c.w / 2), hb + 0.02, -c.d / 2 + 0.03)
      for (const sx of [-1, 1]) cyl(g, 0.02, 0.02, 0.55, fr, sx * (c.w / 2), 0, c.d / 2 - 0.03, 12)
      rod(g, new THREE.Vector3(-c.w / 2, 0.5, c.d / 2 - 0.03), new THREE.Vector3(c.w / 2, 0.5, c.d / 2 - 0.03), 0.015, fr)
    }
    return g
  },
}

function drawerUnit(c: BuildCtx, rows: number, cols = 1) {
  const g = group()
  const legH = c.style === 'moderno' ? 0.0 : c.style === 'industrial' ? 0.1 : 0.12
  const H = c.h - legH
  box(g, c.w, H, c.d - 0.02, c.m('madera'), 0, legH, -0.01)
  const dh = (H - 0.03) / rows, dw = c.w / cols
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const y = legH + 0.015 + r * dh
    const x = -c.w / 2 + dw * (k + 0.5)
    box(g, dw - 0.008, dh - 0.008, 0.02, c.m('madera'), x, y + 0.004, c.d / 2 - 0.01)
    if (c.style === 'clasico' || c.style === 'vintage') box(g, dw - 0.06, dh - 0.06, 0.008, c.m('madera'), x, y + 0.03, c.d / 2 + 0.004)
    handle(g, x, y + dh / 2, c.d / 2, c.style, c.m('tiradores'), false, Math.min(0.14, dw * 0.4))
  }
  if (legH > 0) legs(g, c.w, c.d, legH, c.style, c.m('patas'), 0.04)
  return g
}
const velador: CatalogItem = {
  id: 'velador', name: 'Velador / mesa de noche', cat: 'dormitorio', styles: ['moderno', 'nordico', 'vintage', 'industrial'], w: 0.5, d: 0.4, h: 0.55,
  slots: { madera: SL.madera, patas: SL.patas, tiradores: SL.tiradores },
  defaults: (s) => ({ madera: woodDefault(s), patas: legsDefault(s), tiradores: s === 'vintage' ? S('dorado') : S('negro-mate') }),
  price: pr(110, 100, 2200),
  build: (c) => {
    const g = drawerUnit(c, 2)
    // lámpara de mesa
    cyl(g, 0.06, 0.07, 0.02, F('porcelana'), c.w * 0.15, c.h, -0.02)
    cyl(g, 0.012, 0.012, 0.25, F('dorado'), c.w * 0.15, c.h + 0.02, -0.02)
    cyl(g, 0.08, 0.11, 0.16, getMaterial({ material: 'lino', color: '#f3ead7' }), c.w * 0.15, c.h + 0.22, -0.02)
    return g
  },
}
const comoda: CatalogItem = {
  id: 'comoda', name: 'Cómoda', cat: 'dormitorio', styles: ['moderno', 'nordico', 'vintage', 'clasico'], w: 1.2, d: 0.48, h: 0.85,
  slots: { madera: SL.madera, patas: SL.patas, tiradores: SL.tiradores },
  defaults: (s) => ({ madera: woodDefault(s), patas: legsDefault(s), tiradores: s === 'vintage' || s === 'clasico' ? S('dorado') : S('negro-mate') }),
  price: pr(290, 270, 5500),
  build: (c) => drawerUnit(c, 4, c.w > 1 ? 2 : 1),
}
const closet: CatalogItem = {
  id: 'closet', name: 'Clóset / armario', cat: 'dormitorio', styles: ['moderno', 'nordico', 'clasico', 'industrial'], w: 2.0, d: 0.6, h: 2.3, minW: 0.6, maxW: 4,
  slots: { frentes: SL.frentes, tiradores: SL.tiradores },
  defaults: (s) => ({ frentes: s === 'nordico' ? S('roble-blanco') : s === 'clasico' ? S('laca', '#efece4') : s === 'industrial' ? S('nogal') : S('laca', '#f2f1ee'), tiradores: s === 'clasico' ? S('dorado') : S('negro-mate') }),
  price: pr(750, 700, 14000),
  build: (c) => {
    const g = group()
    box(g, c.w, c.h, c.d - 0.02, c.m('frentes'), 0, 0, -0.01)
    const n = Math.max(1, Math.round(c.w / 0.5))
    const dw = c.w / n
    for (let i = 0; i < n; i++) {
      const x = -c.w / 2 + dw * (i + 0.5)
      box(g, dw - 0.006, c.h - 0.08, 0.02, c.m('frentes'), x, 0.06, c.d / 2 - 0.01)
      if (c.style === 'clasico') {
        box(g, dw - 0.12, c.h * 0.42, 0.01, c.m('frentes'), x, c.h * 0.5, c.d / 2 + 0.005)
        box(g, dw - 0.12, c.h * 0.32, 0.01, c.m('frentes'), x, 0.15, c.d / 2 + 0.005)
      }
      if (c.style === 'industrial') {
        box(g, dw - 0.006, 0.02, 0.012, F('negro-mate'), x, c.h * 0.33, c.d / 2 + 0.006)
        box(g, dw - 0.006, 0.02, 0.012, F('negro-mate'), x, c.h * 0.66, c.d / 2 + 0.006)
      }
      const hx = x + (i % 2 === 0 ? dw / 2 - 0.05 : -dw / 2 + 0.05)
      handle(g, hx, 1.1, c.d / 2, c.style === 'nordico' ? 'vintage' : c.style, c.m('tiradores'), true, 0.3)
    }
    if (c.style === 'clasico') box(g, c.w + 0.06, 0.06, c.d + 0.04, c.m('frentes'), 0, c.h - 0.06, 0)
    return g
  },
}
const escritorio: CatalogItem = {
  id: 'escritorio', name: 'Escritorio', cat: 'oficina', styles: ['moderno', 'nordico', 'industrial', 'vintage'], w: 1.3, d: 0.65, h: 0.75,
  slots: { cubierta: SL.cubierta, patas: SL.patas },
  defaults: (s) => ({ cubierta: woodDefault(s), patas: legsDefault(s) }),
  price: pr(220, 200, 4200),
  build: (c) => {
    const g = tableBuild(c, 0.03)
    box(g, 0.4, 0.12, c.d - 0.08, c.m('cubierta'), c.w / 2 - 0.25, c.h - 0.15, 0)
    // laptop y lámpara
    box(g, 0.34, 0.015, 0.24, F('acero'), -0.1, c.h, 0.05)
    const sc = box(g, 0.34, 0.22, 0.01, F('acero'), -0.1, c.h + 0.01, -0.07)
    sc.rotation.x = -0.25
    return g
  },
}
const sillaOficina: CatalogItem = {
  id: 'silla-oficina', name: 'Silla de oficina', cat: 'oficina', styles: ['moderno'], w: 0.62, d: 0.62, h: 1.05,
  slots: { tela: SL.tela }, defaults: () => ({ tela: S('tela-lisa', '#2e3136') }), price: pr(160, 150, 3000),
  build: (c) => {
    const g = group()
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      rod(g, new THREE.Vector3(0, 0.07, 0), new THREE.Vector3(Math.cos(a) * 0.28, 0.05, Math.sin(a) * 0.28), 0.015, F('negro-mate'), 6)
      sphere(g, 0.028, F('caucho'), Math.cos(a) * 0.28, 0.028, Math.sin(a) * 0.28, 1, 1, 1, 8)
    }
    cyl(g, 0.025, 0.025, 0.36, F('cromo'), 0, 0.07, 0)
    rbox(g, 0.5, 0.08, 0.48, 0.035, c.m('tela'), 0, 0.43, 0.02)
    const b = rbox(g, 0.46, 0.55, 0.06, 0.04, c.m('tela'), 0, 0.5, -0.24)
    b.rotation.x = -0.1
    return g
  },
}

// ---------------- Cocina ----------------
function baseCabinet(g: THREE.Object3D, c: BuildCtx, w: number, x0: number, doors = true, top = true) {
  const kick = 0.1
  const H = c.h - 0.03
  box(g, w, kick, c.d - 0.08, F('negro-mate'), x0, 0, -0.04)
  box(g, w, H - kick, c.d - 0.03, c.m('frentes'), x0, kick, -0.015)
  if (top) box(g, w + 0.004, 0.03, c.d + 0.02, c.m('encimera'), x0, H, 0.01)
  if (!doors) return
  const n = Math.max(1, Math.round(w / 0.5))
  const dw = w / n
  for (let i = 0; i < n; i++) {
    const x = x0 - w / 2 + dw * (i + 0.5)
    box(g, dw - 0.004, H - kick - 0.006, 0.018, c.m('frentes'), x, kick + 0.003, c.d / 2 - 0.02)
    if (c.style === 'clasico' || c.style === 'rustico') {
      const fh = H - kick - 0.12
      for (const sx of [-1, 1]) box(g, 0.05, fh + 0.06, 0.008, c.m('frentes'), x + sx * (dw / 2 - 0.03), kick + 0.03, c.d / 2 - 0.006)
      for (const y of [kick + 0.03, H - 0.06]) box(g, dw - 0.01, 0.05, 0.008, c.m('frentes'), x, y, c.d / 2 - 0.006)
    }
    if (c.style !== 'moderno') handle(g, x + (i % 2 ? -1 : 1) * (dw / 2 - 0.05), H - 0.08, c.d / 2 - 0.01, c.style === 'clasico' ? 'vintage' : 'industrial', c.m('tiradores'), true, 0.12)
    else box(g, dw - 0.01, 0.012, 0.004, F('negro-mate'), x, H - 0.02, c.d / 2 - 0.009)
  }
}
const kitchenSlots = { frentes: SL.frentes, encimera: SL.encimera, tiradores: SL.tiradores }
const kitchenDefaults = (s: string) => ({
  frentes: s === 'clasico' ? S('laca', '#a9b49a') : s === 'rustico' ? S('madera-cocina') : s === 'nordico' ? S('roble-blanco') : S('laca', '#f3f2ef'),
  encimera: s === 'rustico' ? S('roble') : s === 'clasico' ? S('encimera-marmol') : S('encimera-cuarzo'),
  tiradores: s === 'clasico' ? S('dorado') : S('negro-mate'),
})
const gabineteBajo: CatalogItem = {
  id: 'gabinete-bajo', name: 'Mueble bajo de cocina', cat: 'cocina', styles: ['moderno', 'nordico', 'clasico', 'rustico'], w: 1.2, d: 0.6, h: 0.9, minW: 0.3, maxW: 5,
  slots: kitchenSlots, defaults: kitchenDefaults, price: pr(300, 280, 6000),
  build: (c) => { const g = group(); baseCabinet(g, c, c.w, 0); return g },
}
const gabineteAlto: CatalogItem = {
  id: 'gabinete-alto', name: 'Mueble alto de cocina', cat: 'cocina', styles: ['moderno', 'nordico', 'clasico', 'rustico'], w: 1.2, d: 0.35, h: 0.7, elev: 1.45, minW: 0.3, maxW: 5,
  slots: kitchenSlots, defaults: kitchenDefaults, price: pr(220, 200, 4500),
  build: (c) => {
    const g = group()
    box(g, c.w, c.h, c.d - 0.02, c.m('frentes'), 0, 0, -0.01)
    const n = Math.max(1, Math.round(c.w / 0.5))
    const dw = c.w / n
    for (let i = 0; i < n; i++) {
      const x = -c.w / 2 + dw * (i + 0.5)
      box(g, dw - 0.004, c.h - 0.006, 0.018, c.m('frentes'), x, 0.003, c.d / 2 - 0.01)
      if (c.style === 'clasico') box(g, dw - 0.1, c.h - 0.1, 0.008, F('vidrio'), x, 0.05, c.d / 2 + 0.001)
      if (c.style !== 'moderno') handle(g, x + (i % 2 ? -1 : 1) * (dw / 2 - 0.05), 0.08, c.d / 2, c.style === 'clasico' ? 'vintage' : 'industrial', c.m('tiradores'), true, 0.1)
    }
    return g
  },
}
const fregadero: CatalogItem = {
  id: 'fregadero', name: 'Fregadero (lavaplatos)', cat: 'cocina', styles: ['moderno', 'nordico', 'clasico', 'rustico'], w: 1.0, d: 0.6, h: 0.9,
  slots: { ...kitchenSlots, griferia: SL.griferia }, defaults: (s) => ({ ...kitchenDefaults(s), griferia: s === 'clasico' ? S('dorado') : s === 'moderno' ? S('negro-mate') : S('acero') }),
  price: pr(380, 360, 7500),
  build: (c) => {
    const g = group()
    baseCabinet(g, c, c.w, 0)
    const H = c.h
    const sw = Math.min(0.75, c.w - 0.2)
    box(g, sw, 0.006, 0.42, F('acero'), 0, H - 0.001, -0.01)
    box(g, sw - 0.04, 0.008, 0.38, F('vidrio-oscuro'), 0, H, -0.01)
    const gm = c.m('griferia')
    cyl(g, 0.02, 0.022, 0.05, gm, 0, H, -0.25)
    const p1 = new THREE.Vector3(0, H + 0.05, -0.25), p2 = new THREE.Vector3(0, H + 0.36, -0.25), p3 = new THREE.Vector3(0, H + 0.36, -0.08), p4 = new THREE.Vector3(0, H + 0.26, -0.08)
    rod(g, p1, p2, 0.014, gm); rod(g, p2, p3, 0.014, gm); rod(g, p3, p4, 0.012, gm)
    return g
  },
}
const cocinaEstufa: CatalogItem = {
  id: 'cocina', name: 'Cocina / estufa con horno', cat: 'cocina', styles: ['induccion', 'gas', 'retro'], w: 0.76, d: 0.65, h: 0.92,
  slots: { cuerpo: SL.cuerpo }, defaults: (s) => ({ cuerpo: s === 'retro' ? S('metal-color', '#e9dfc6') : S('acero') }), price: pr(650, 620, 12000),
  build: (c) => {
    const g = group()
    const body = c.m('cuerpo')
    rbox(g, c.w, c.h - 0.02, c.d - 0.02, c.style === 'retro' ? 0.03 : 0.005, body, 0, 0, 0)
    // puerta del horno
    box(g, c.w - 0.08, 0.42, 0.02, c.style === 'retro' ? body : F('vidrio-oscuro'), 0, 0.12, c.d / 2 - 0.005)
    box(g, c.w - 0.22, 0.22, 0.012, F('vidrio-oscuro'), 0, 0.22, c.d / 2 + 0.008)
    rod(g, new THREE.Vector3(-c.w / 2 + 0.1, 0.58, c.d / 2 + 0.03), new THREE.Vector3(c.w / 2 - 0.1, 0.58, c.d / 2 + 0.03), 0.01, F('cromo'))
    // perillas
    for (let i = 0; i < 5; i++) {
      const k = cyl(g, 0.018, 0.018, 0.025, c.style === 'retro' ? F('cromo') : F('negro-mate'), -c.w / 2 + 0.12 + i * ((c.w - 0.24) / 4), 0, c.d / 2)
      k.rotation.x = Math.PI / 2
      k.position.y = c.h - 0.12
    }
    // tablero
    const topY = c.h - 0.02
    if (c.style === 'induccion') {
      box(g, c.w - 0.02, 0.008, c.d - 0.06, F('vidrio-oscuro'), 0, topY, 0)
      for (const [x, z, r] of [[-0.18, -0.15, 0.1], [0.18, -0.15, 0.08], [-0.18, 0.13, 0.08], [0.18, 0.13, 0.1]]) {
        const t = torus(g, r, 0.003, F('acero'), x * c.w / 0.76, topY + 0.009, z)
        t.rotation.x = Math.PI / 2
      }
    } else {
      box(g, c.w - 0.02, 0.01, c.d - 0.06, F('negro-mate'), 0, topY, 0)
      for (const [x, z] of [[-0.18, -0.15], [0.18, -0.15], [-0.18, 0.13], [0.18, 0.13]]) {
        cyl(g, 0.045, 0.05, 0.02, F('negro-mate'), x * c.w / 0.76, topY + 0.01, z)
        const t = torus(g, 0.11, 0.006, F('negro-mate'), x * c.w / 0.76, topY + 0.04, z)
        t.rotation.x = Math.PI / 2
      }
      if (c.style === 'retro') box(g, c.w, 0.12, 0.03, body, 0, topY, -c.d / 2 + 0.015)
    }
    return g
  },
}
const campana: CatalogItem = {
  id: 'campana', name: 'Campana extractora', cat: 'cocina', styles: ['moderno', 'industrial'], w: 0.9, d: 0.5, h: 0.9, elev: 1.55,
  slots: { cuerpo: SL.cuerpo }, defaults: (s) => ({ cuerpo: s === 'industrial' ? S('negro-mate') : S('acero') }), price: pr(260, 250, 5000),
  build: (c) => {
    const g = group()
    const m = c.m('cuerpo')
    extrude(g, [[-c.d / 2, 0], [c.d / 2, 0], [c.d / 2, 0.06], [-c.d / 2 + 0.2, 0.3], [-c.d / 2, 0.3]], c.w, m).rotation.y = -Math.PI / 2
    box(g, 0.3, c.h - 0.3, 0.25, m, 0, 0.3, -c.d / 2 + 0.125)
    return g
  },
}
const refri: CatalogItem = {
  id: 'refri', name: 'Refrigeradora', cat: 'cocina', styles: ['inox', 'blanco', 'retro'], w: 0.7, d: 0.7, h: 1.75,
  slots: { cuerpo: SL.cuerpo }, defaults: (s) => ({ cuerpo: s === 'retro' ? S('metal-color', '#9ccfc4') : s === 'blanco' ? S('laca', '#f4f4f2') : S('acero') }), price: pr(780, 760, 11000),
  build: (c) => {
    const g = group()
    const m = c.m('cuerpo')
    const r = c.style === 'retro' ? 0.08 : 0.01
    rbox(g, c.w, c.h - 0.04, c.d - 0.06, r, m, 0, 0.04, -0.03)
    const split = c.style === 'retro' ? 0.72 : 0.68
    rbox(g, c.w, c.h * split - 0.05, 0.06, r * 0.7, m, 0, 0.04, c.d / 2 - 0.03)
    rbox(g, c.w, c.h * (1 - split) - 0.005, 0.06, r * 0.7, m, 0, 0.04 + c.h * split - 0.04, c.d / 2 - 0.03)
    const hm = c.style === 'retro' ? F('cromo') : F('acero')
    handle(g, -c.w / 2 + 0.06, c.h * split + 0.15, c.d / 2, 'industrial', hm, true, 0.22)
    handle(g, -c.w / 2 + 0.06, c.h * split - 0.25, c.d / 2, 'industrial', hm, true, 0.35)
    if (c.style === 'retro') box(g, 0.09, 0.03, 0.006, F('cromo'), 0, c.h - 0.15, c.d / 2 + 0.005)
    return g
  },
}
const refriAmericana: CatalogItem = {
  id: 'refri-americana', name: 'Refrigeradora americana (side by side)', cat: 'cocina', styles: ['inox', 'negro'], w: 0.92, d: 0.75, h: 1.78,
  slots: { cuerpo: SL.cuerpo }, defaults: (s) => ({ cuerpo: s === 'negro' ? S('metal-color', '#262729') : S('acero') }), price: pr(1700, 1650, 22000),
  build: (c) => {
    const g = group()
    const m = c.m('cuerpo')
    box(g, c.w, c.h - 0.04, c.d - 0.07, m, 0, 0.04, -0.035)
    const lw = c.w * 0.45, rw = c.w * 0.55
    box(g, lw - 0.004, c.h - 0.05, 0.07, m, -c.w / 2 + lw / 2, 0.045, c.d / 2 - 0.035)
    box(g, rw - 0.004, c.h - 0.05, 0.07, m, c.w / 2 - rw / 2, 0.045, c.d / 2 - 0.035)
    // dispensador
    box(g, 0.2, 0.3, 0.02, F('vidrio-oscuro'), -c.w / 2 + lw / 2, 1.0, c.d / 2 - 0.005)
    for (const x of [-0.04, 0.04]) rod(g, new THREE.Vector3(x, 0.55, c.d / 2 + 0.03), new THREE.Vector3(x, 1.55, c.d / 2 + 0.03), 0.012, F('acero'))
    return g
  },
}
const microondas: CatalogItem = {
  id: 'microondas', name: 'Microondas', cat: 'cocina', styles: ['inox', 'negro'], w: 0.5, d: 0.38, h: 0.3, elev: 0.9,
  slots: { cuerpo: SL.cuerpo }, defaults: (s) => ({ cuerpo: s === 'negro' ? S('metal-color', '#222') : S('acero') }), price: pr(140, 135, 1800),
  build: (c) => {
    const g = group()
    rbox(g, c.w, c.h, c.d, 0.01, c.m('cuerpo'), 0, 0, 0)
    box(g, c.w * 0.68, c.h - 0.06, 0.008, F('vidrio-oscuro'), -c.w * 0.12, 0.03, c.d / 2)
    box(g, c.w * 0.2, c.h - 0.06, 0.008, F('negro-mate'), c.w * 0.36, 0.03, c.d / 2)
    return g
  },
}
const lavavajillas: CatalogItem = {
  id: 'lavavajillas', name: 'Lavavajillas', cat: 'cocina', styles: ['inox'], w: 0.6, d: 0.6, h: 0.87,
  slots: { cuerpo: SL.cuerpo }, defaults: () => ({ cuerpo: S('acero') }), price: pr(650, 640, 7000),
  build: (c) => {
    const g = group()
    box(g, c.w, c.h, c.d - 0.02, c.m('cuerpo'), 0, 0, -0.01)
    box(g, c.w - 0.004, c.h - 0.12, 0.02, c.m('cuerpo'), 0, 0.1, c.d / 2 - 0.01)
    rod(g, new THREE.Vector3(-c.w / 2 + 0.08, c.h - 0.06, c.d / 2 + 0.025), new THREE.Vector3(c.w / 2 - 0.08, c.h - 0.06, c.d / 2 + 0.025), 0.01, F('acero'))
    return g
  },
}
const isla: CatalogItem = {
  id: 'isla', name: 'Isla de cocina', cat: 'cocina', styles: ['moderno', 'nordico', 'clasico', 'rustico'], w: 2.0, d: 1.0, h: 0.92,
  slots: kitchenSlots, defaults: kitchenDefaults, price: pr(900, 850, 18000),
  build: (c) => {
    const g = group()
    const cab = group(g, 0, 0, -0.15)
    baseCabinet(cab, { ...c, d: c.d - 0.3 }, c.w, 0, true, false)
    box(g, c.w + 0.04, 0.04, c.d, c.m('encimera'), 0, c.h - 0.04, 0)
    return g
  },
}

// ---------------- Baño ----------------
const inodoro: CatalogItem = {
  id: 'inodoro', name: 'Inodoro', cat: 'bano', styles: ['moderno', 'clasico', 'vintage'], w: 0.38, d: 0.68, h: 0.78,
  slots: {}, defaults: () => ({}), price: pr(180, 170, 4000),
  build: (c) => {
    const g = group()
    const P = F('porcelana')
    const bowl = lathe(g, [[0.1, 0], [0.12, 0.05], [0.13, 0.25], [0.19, 0.38], [0.18, 0.4], [0.0, 0.4]], P, 0, 0, 0.06, 32)
    bowl.scale.set(c.w / 0.38, 1, 1.25)
    const seat = torus(g, 0.15, 0.022, P, 0, 0.41, 0.07)
    seat.rotation.x = Math.PI / 2
    seat.scale.set(c.w / 0.38, 1.25, 1)
    if (c.style === 'vintage') {
      box(g, 0.42, 0.24, 0.18, getMaterial({ material: 'nogal' }), 0, 1.75, -c.d / 2 + 0.09)
      rod(g, new THREE.Vector3(0, 0.4, -c.d / 2 + 0.06), new THREE.Vector3(0, 1.75, -c.d / 2 + 0.06), 0.018, F('dorado'))
      rod(g, new THREE.Vector3(0.15, 1.75, -c.d / 2 + 0.15), new THREE.Vector3(0.15, 1.35, -c.d / 2 + 0.15), 0.003, F('dorado'), 4)
      rbox(g, 0.36, 0.05, 0.42, 0.02, getMaterial({ material: 'nogal' }), 0, 0.41, 0.06)
    } else if (c.style === 'clasico') {
      rbox(g, c.w + 0.02, 0.38, 0.18, 0.03, P, 0, 0.38, -c.d / 2 + 0.09)
      rbox(g, c.w + 0.05, 0.03, 0.2, 0.01, P, 0, 0.76, -c.d / 2 + 0.09)
    } else {
      rbox(g, c.w, 0.36, 0.15, 0.05, P, 0, 0.4, -c.d / 2 + 0.075)
      cyl(g, 0.02, 0.02, 0.01, F('cromo'), 0, 0.76, -c.d / 2 + 0.075)
    }
    return g
  },
}
const lavamanos: CatalogItem = {
  id: 'lavamanos', name: 'Lavamanos', cat: 'bano', styles: ['moderno', 'nordico', 'vintage'], w: 0.8, d: 0.48, h: 0.86,
  slots: { madera: SL.madera, griferia: SL.griferia },
  defaults: (s) => ({ madera: s === 'nordico' ? S('roble') : S('laca', '#4c5a52'), griferia: s === 'vintage' ? S('dorado') : s === 'moderno' ? S('negro-mate') : S('cromo') }),
  price: pr(320, 300, 6000),
  build: (c) => {
    const g = group()
    const P = F('porcelana'), gm = c.m('griferia')
    if (c.style === 'vintage') {
      lathe(g, [[0.12, 0], [0.1, 0.05], [0.07, 0.15], [0.065, 0.6], [0.12, 0.7], [0.0, 0.7]], P, 0, 0, -0.05)
      rbox(g, Math.min(c.w, 0.65), 0.18, c.d, 0.06, P, 0, c.h - 0.18, 0)
      for (const sx of [-1, 1]) {
        cyl(g, 0.012, 0.012, 0.12, gm, sx * 0.1, c.h, -c.d / 2 + 0.08)
        sphere(g, 0.025, gm, sx * 0.1, c.h + 0.13, -c.d / 2 + 0.08)
      }
      rod(g, new THREE.Vector3(0, c.h, -c.d / 2 + 0.07), new THREE.Vector3(0, c.h + 0.15, -c.d / 2 + 0.12), 0.012, gm)
      return g
    }
    // mueble flotante + lavabo sobre encimera
    const cabH = 0.45
    box(g, c.w, cabH, c.d, c.m('madera'), 0, c.h - cabH - 0.0, 0)
    box(g, c.w - 0.01, cabH * 0.42, 0.01, c.m('madera'), 0, c.h - cabH + 0.02, c.d / 2 + 0.003)
    box(g, c.w - 0.01, cabH * 0.42, 0.01, c.m('madera'), 0, c.h - cabH * 0.5 + 0.01, c.d / 2 + 0.003)
    if (c.style === 'nordico') legs(g, c.w, c.d, c.h - cabH, 'nordico', c.m('madera'), 0.04)
    box(g, c.w + 0.01, 0.02, c.d + 0.01, c.style === 'nordico' ? F('porcelana') : getMaterial({ material: 'encimera-marmol' }), 0, c.h - 0.02, 0)
    lathe(g, [[0.12, 0], [0.18, 0.05], [0.2, 0.14], [0.19, 0.14], [0.17, 0.06], [0.0, 0.05]], P, 0, c.h, 0.03)
    cyl(g, 0.016, 0.018, 0.3, gm, 0, c.h, -c.d / 2 + 0.06)
    rod(g, new THREE.Vector3(0, c.h + 0.29, -c.d / 2 + 0.06), new THREE.Vector3(0, c.h + 0.29, -c.d / 2 + 0.2), 0.012, gm)
    return g
  },
}
const ducha: CatalogItem = {
  id: 'ducha', name: 'Ducha con mampara', cat: 'bano', styles: ['moderno', 'negro', 'vintage'], w: 0.9, d: 0.9, h: 2.0,
  slots: { griferia: SL.griferia }, defaults: (s) => ({ griferia: s === 'negro' ? S('negro-mate') : s === 'vintage' ? S('dorado') : S('cromo') }), price: pr(420, 400, 9000),
  build: (c) => {
    const g = group()
    const gm = c.m('griferia')
    box(g, c.w, 0.04, c.d, F('porcelana'), 0, 0, 0)
    cyl(g, 0.03, 0.03, 0.005, F('acero'), 0, 0.04, 0)
    if (c.style === 'vintage') {
      rod(g, new THREE.Vector3(c.w / 2, c.h, -c.d / 2), new THREE.Vector3(c.w / 2, c.h, c.d / 2), 0.01, gm)
      rod(g, new THREE.Vector3(-c.w / 2, c.h, c.d / 2), new THREE.Vector3(c.w / 2, c.h, c.d / 2), 0.01, gm)
      const cur = box(g, 0.01, c.h - 0.3, c.d * 0.5, getMaterial({ material: 'lino', color: '#f5f1e6' }), c.w / 2, 0.25, -c.d * 0.2)
      cur.castShadow = false
    } else {
      const glass = F('vidrio')
      box(g, 0.01, c.h - 0.05, c.d, glass, c.w / 2 - 0.005, 0.04, 0)
      box(g, c.w * 0.6, c.h - 0.05, 0.01, glass, c.w * 0.2, 0.04, c.d / 2 - 0.005)
      if (c.style === 'negro') {
        rod(g, new THREE.Vector3(c.w / 2, c.h, -c.d / 2), new THREE.Vector3(c.w / 2, c.h, c.d / 2), 0.012, gm, 4)
        rod(g, new THREE.Vector3(-c.w * 0.1, c.h, c.d / 2), new THREE.Vector3(c.w / 2, c.h, c.d / 2), 0.012, gm, 4)
        rod(g, new THREE.Vector3(c.w / 2, 0.04, c.d / 2), new THREE.Vector3(c.w / 2, c.h, c.d / 2), 0.012, gm, 4)
      }
    }
    rod(g, new THREE.Vector3(-c.w / 2 + 0.03, 1.0, -c.d / 2 + 0.03), new THREE.Vector3(-c.w / 2 + 0.03, 2.05, -c.d / 2 + 0.03), 0.012, gm)
    rod(g, new THREE.Vector3(-c.w / 2 + 0.03, 2.05, -c.d / 2 + 0.03), new THREE.Vector3(-c.w / 2 + 0.25, 2.05, -c.d / 2 + 0.25), 0.012, gm)
    cyl(g, 0.11, 0.11, 0.015, gm, -c.w / 2 + 0.25, 2.02, -c.d / 2 + 0.25)
    cyl(g, 0.03, 0.03, 0.05, gm, -c.w / 2 + 0.03, 1.05, -c.d / 2 + 0.03).rotation.z = Math.PI / 2
    return g
  },
}
const banera: CatalogItem = {
  id: 'banera', name: 'Bañera / tina', cat: 'bano', styles: ['empotrada', 'exenta', 'vintage'], w: 1.7, d: 0.75, h: 0.58,
  slots: { cuerpo: { label: 'Exterior', cats: ['basico', 'metal', 'azulejo', 'madera'] }, griferia: SL.griferia },
  defaults: (s) => ({ cuerpo: s === 'vintage' ? S('metal-color', '#2f4a5a') : s === 'empotrada' ? S('azulejo-metro') : S('porcelana'), griferia: s === 'vintage' ? S('dorado') : S('cromo') }),
  price: pr(650, 620, 14000),
  build: (c) => {
    const g = group()
    const P = F('porcelana'), gm = c.m('griferia')
    if (c.style === 'empotrada') {
      box(g, c.w, c.h, c.d, c.m('cuerpo'), 0, 0, 0)
      rbox(g, c.w - 0.12, 0.02, c.d - 0.12, 0.08, getMaterial({ material: 'agua' }), 0, c.h - 0.12, 0)
      rbox(g, c.w - 0.1, 0.004, c.d - 0.1, 0.08, P, 0, c.h - 0.003, 0)
    } else {
      const rimH = c.h + (c.style === 'vintage' ? 0.1 : 0)
      const base = c.style === 'vintage' ? 0.14 : 0.0
      const outer = lathe(g, [[0.36, 0], [0.42, 0.04], [0.48, (rimH - base) * 0.6], [0.5, rimH - base], [0.46, rimH - base], [0.44, (rimH - base) * 0.6], [0.36, 0.08], [0, 0.08]], c.m('cuerpo'), 0, base, 0, 48)
      outer.scale.set(c.w / 1.0, 1, c.d / 1.0)
      const inner = lathe(g, [[0.0, 0.08], [0.35, 0.09], [0.43, (rimH - base) * 0.6], [0.455, rimH - base - 0.002]], P, 0, base + 0.002, 0, 48)
      inner.scale.set(c.w / 1.0, 1, c.d / 1.0)
      inner.material = P
      if (c.style === 'vintage') {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          lathe(g, [[0.03, 0], [0.05, 0.02], [0.03, 0.08], [0.04, 0.16], [0, 0.16]], gm, sx * c.w * 0.32, 0, sz * c.d * 0.28, 12)
        }
      }
      rod(g, new THREE.Vector3(-c.w / 2 - 0.05, 0, 0), new THREE.Vector3(-c.w / 2 - 0.05, rimH + 0.25, 0), 0.016, gm)
      rod(g, new THREE.Vector3(-c.w / 2 - 0.05, rimH + 0.25, 0), new THREE.Vector3(-c.w / 2 + 0.1, rimH + 0.25, 0), 0.014, gm)
    }
    return g
  },
}
const espejo: CatalogItem = {
  id: 'espejo', name: 'Espejo', cat: 'bano', styles: ['rect', 'redondo', 'vintage'], w: 0.7, d: 0.03, h: 0.9, elev: 1.1,
  slots: { marco: SL.marco }, defaults: (s) => ({ marco: s === 'vintage' ? S('dorado') : S('negro-mate') }), price: pr(90, 85, 1500),
  build: (c) => {
    const g = group()
    const M = F('espejo')
    if (c.style === 'redondo' || c.style === 'vintage') {
      const r = Math.min(c.w, c.h) / 2
      const disc = mesh(new THREE.CircleGeometry(r - 0.02, 48), M)
      disc.position.set(0, c.h / 2, 0.012)
      g.add(disc)
      const fr = torus(g, r - 0.01, c.style === 'vintage' ? 0.03 : 0.012, c.m('marco'), 0, c.h / 2, 0.01)
      fr.scale.y = c.h / c.w
      disc.scale.y = c.h / c.w
    } else {
      box(g, c.w, c.h, 0.02, c.m('marco'), 0, 0, 0)
      const s = mesh(boxGeo(c.w - 0.04, c.h - 0.04, 0.004), M)
      s.position.set(0, c.h / 2, 0.011)
      g.add(s)
    }
    return g
  },
}

// ---------------- Lavandería ----------------
function washer(c: BuildCtx) {
  const g = group()
  rbox(g, c.w, c.h, c.d, 0.015, c.m('cuerpo'), 0, 0, 0)
  const ring = torus(g, 0.19, 0.03, F('cromo'), 0, c.h * 0.45, c.d / 2 + 0.005)
  const glass = mesh(new THREE.CircleGeometry(0.18, 32), F('vidrio-oscuro'))
  glass.position.set(0, c.h * 0.45, c.d / 2 + 0.01)
  g.add(glass)
  ring.castShadow = false
  box(g, c.w - 0.04, 0.1, 0.006, F('vidrio-oscuro'), 0, c.h - 0.13, c.d / 2)
  return g
}
const lavadora: CatalogItem = {
  id: 'lavadora', name: 'Lavadora', cat: 'lavanderia', styles: ['blanco', 'negro'], w: 0.6, d: 0.6, h: 0.85,
  slots: { cuerpo: SL.cuerpo }, defaults: (s) => ({ cuerpo: s === 'negro' ? S('metal-color', '#2b2d30') : S('laca', '#f6f6f4') }), price: pr(550, 540, 7000),
  build: washer,
}
const secadora: CatalogItem = { ...lavadora, id: 'secadora', name: 'Secadora', price: pr(500, 490, 7000) }
const lavadero: CatalogItem = {
  id: 'lavadero', name: 'Lavadero de piedra / granito', cat: 'lavanderia', styles: ['clasico'], w: 1.0, d: 0.6, h: 0.9,
  slots: { cubierta: SL.cubierta }, defaults: () => ({ cubierta: S('encimera-granito') }), price: pr(180, 160, 4000),
  build: (c) => {
    const g = group()
    const m = c.m('cubierta')
    box(g, c.w, 0.12, c.d, m, 0, c.h - 0.12, 0)
    box(g, c.w * 0.45, 0.005, c.d - 0.12, F('vidrio-oscuro'), c.w * 0.22, c.h, 0)
    for (let i = 0; i < 8; i++) box(g, c.w * 0.4, 0.01, 0.025, m, -c.w * 0.25, c.h, -c.d / 2 + 0.08 + i * 0.055)
    for (const sx of [-1, 1]) box(g, 0.12, c.h - 0.12, c.d - 0.05, getMaterial({ material: 'pintura', color: '#d8d4cc' }), sx * (c.w / 2 - 0.06), 0, 0)
    rod(g, new THREE.Vector3(c.w * 0.22, c.h, -c.d / 2 + 0.03), new THREE.Vector3(c.w * 0.22, c.h + 0.3, -c.d / 2 + 0.03), 0.012, F('cromo'))
    return g
  },
}

// ---------------- Decoración e iluminación ----------------
const planta: CatalogItem = {
  id: 'planta', name: 'Planta en maceta', cat: 'deco', styles: ['monstera', 'ficus', 'helecho', 'cactus', 'suculenta'], w: 0.6, d: 0.6, h: 1.2,
  slots: { maceta: SL.maceta, hojas: SL.hojas }, defaults: (s) => ({ maceta: S('color', s === 'cactus' ? '#b9694b' : '#e9e4da'), hojas: S('hojas', s === 'cactus' ? '#5d7d4a' : s === 'helecho' ? '#5f8f3e' : '#3f6b2f') }),
  price: pr(35, 30, 600),
  build: (c) => {
    const g = group()
    const r = rng(c.seed)
    const potR = Math.min(c.w, c.d) * 0.28
    const potH = Math.min(0.4, c.h * 0.3)
    lathe(g, [[potR * 0.75, 0], [potR, potH * 0.95], [potR * 1.05, potH], [potR * 0.95, potH], [0, potH * 0.9]], c.m('maceta'), 0, 0, 0, 24)
    const L = c.m('hojas')
    const top = c.h - potH
    if (c.style === 'cactus') {
      cyl(g, 0.07, 0.08, top * 0.9, L, 0, potH, 0, 12)
      sphere(g, 0.07, L, 0, potH + top * 0.9, 0, 1, 1, 1, 12)
      for (const sx of [-1, 1]) {
        cyl(g, 0.045, 0.05, top * 0.3, L, sx * 0.12, potH + top * 0.35, 0, 10)
        rod(g, new THREE.Vector3(0, potH + top * 0.35, 0), new THREE.Vector3(sx * 0.12, potH + top * 0.35, 0), 0.04, L)
      }
      return g
    }
    if (c.style === 'suculenta') {
      for (let i = 0; i < 14; i++) {
        const a = r() * Math.PI * 2, rr = r() * potR * 0.8
        const lf = sphere(g, 0.05, L, Math.cos(a) * rr, potH + 0.03, Math.sin(a) * rr, 0.5, 1.2, 0.5, 8)
        lf.rotation.set(r() - 0.5, 0, r() - 0.5)
      }
      return g
    }
    const n = c.style === 'helecho' ? 26 : c.style === 'ficus' ? 40 : 11
    if (c.style === 'ficus') cyl(g, 0.02, 0.03, top * 0.6, F('nogal'), 0, potH, 0, 8)
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2
      const t = c.style === 'ficus' ? 0.45 + r() * 0.55 : 0.3 + r() * 0.7
      const spread = c.style === 'ficus' ? c.w * 0.32 * (1 - Math.abs(t - 0.75)) : c.w * 0.4 * t
      const x = Math.cos(a) * spread, z = Math.sin(a) * spread
      const y = potH + top * t
      if (c.style !== 'ficus') rod(g, new THREE.Vector3(0, potH, 0), new THREE.Vector3(x * 0.9, y - 0.02, z * 0.9), 0.006, L, 4)
      const size = c.style === 'monstera' ? 0.14 + r() * 0.06 : c.style === 'helecho' ? 0.1 : 0.06
      const lf = sphere(g, size, L, x, y, z, c.style === 'helecho' ? 0.35 : 1, 0.12, c.style === 'helecho' ? 1.6 : 0.85, 10)
      lf.rotation.set((r() - 0.5) * 0.8, a, (r() - 0.5) * 0.8)
    }
    return g
  },
}
const cuadro: CatalogItem = {
  id: 'cuadro', name: 'Cuadro', cat: 'deco', styles: ['moderno', 'clasico'], w: 0.8, d: 0.03, h: 0.6, elev: 1.3,
  slots: { marco: SL.marco, color: { label: 'Arte (color)', cats: ['basico'] } },
  defaults: (s) => ({ marco: s === 'clasico' ? S('dorado') : S('negro-mate'), color: S('color', '#c9875f') }), price: pr(60, 55, 900),
  build: (c) => {
    const g = group()
    box(g, c.w, c.h, 0.03, c.m('marco'), 0, 0, 0)
    box(g, c.w - 0.08, c.h - 0.08, 0.004, F('porcelana'), 0, 0.04, 0.015)
    const r = rng(c.seed)
    for (let i = 0; i < 3; i++) {
      const s = 0.1 + r() * 0.15
      const me = mesh(new THREE.CircleGeometry(s * Math.min(c.w, c.h), 32), i === 0 ? c.m('color') : getMaterial({ material: 'color', color: ['#2f4a5a', '#d9b26a', '#7c8059'][i % 3] }))
      me.position.set((r() - 0.5) * c.w * 0.5, c.h / 2 + (r() - 0.5) * c.h * 0.4, 0.018 + i * 0.001)
      g.add(me)
    }
    return g
  },
}
const lamparaPie: CatalogItem = {
  id: 'lampara-pie', name: 'Lámpara de pie', cat: 'iluminacion', styles: ['moderno', 'nordico', 'industrial'], w: 0.4, d: 0.4, h: 1.6,
  slots: { pantalla: SL.pantalla, estructura: SL.estructura }, defaults: (s) => ({ pantalla: s === 'industrial' ? S('negro-mate') : S('lino', '#f1e8d6'), estructura: s === 'nordico' ? S('roble-blanco') : s === 'industrial' ? S('negro-mate') : S('dorado') }),
  price: pr(90, 85, 1600),
  build: (c) => {
    const g = group()
    const st = c.m('estructura')
    if (c.style === 'nordico') {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2
        rod(g, new THREE.Vector3(Math.cos(a) * c.w * 0.4, 0, Math.sin(a) * c.w * 0.4), new THREE.Vector3(0, c.h * 0.7, 0), 0.012, st)
      }
    } else {
      cyl(g, c.w * 0.4, c.w * 0.42, 0.02, st, 0, 0, 0)
      cyl(g, 0.01, 0.01, c.h * 0.8, st, 0, 0.02, 0)
    }
    const shadeH = 0.3
    if (c.style === 'industrial') {
      const sh = lathe(g, [[0.03, 0], [0.16, -0.18], [0.17, -0.2]], c.m('pantalla'), 0, c.h, 0)
      sh.material = c.m('pantalla')
      sphere(g, 0.04, F('luz'), 0, c.h - 0.12, 0)
    } else {
      const sh = mesh(new THREE.CylinderGeometry(0.15, 0.2, shadeH, 32, 1, true), c.m('pantalla'))
      sh.position.set(0, c.h - shadeH / 2, 0)
      ;(sh.material as THREE.Material).side = THREE.DoubleSide
      g.add(sh)
      sphere(g, 0.04, F('luz'), 0, c.h - shadeH / 2, 0)
    }
    return g
  },
}
const lamparaColgante: CatalogItem = {
  id: 'lampara-colgante', name: 'Lámpara colgante', cat: 'iluminacion', styles: ['moderno', 'industrial', 'nordico'], w: 0.4, d: 0.4, h: 0.6, elev: 1.95,
  slots: { pantalla: SL.pantalla }, defaults: (s) => ({ pantalla: s === 'nordico' ? S('roble-blanco') : s === 'industrial' ? S('negro-mate') : S('dorado') }), price: pr(70, 65, 1300),
  build: (c) => {
    const g = group()
    rod(g, new THREE.Vector3(0, c.h, 0), new THREE.Vector3(0, 0.2, 0), 0.004, F('negro-mate'), 4)
    if (c.style === 'moderno') {
      const s = sphere(g, c.w / 2, c.m('pantalla'), 0, c.w / 2 - 0.02, 0, 1, 1, 1, 24)
      s.scale.y = 0.5
      sphere(g, 0.04, F('luz'), 0, 0.03, 0)
    } else {
      lathe(g, [[0.03, 0.22], [0.06, 0.16], [c.w / 2, 0.0], [c.w / 2 - 0.01, 0.0]], c.m('pantalla'), 0, 0, 0)
      sphere(g, 0.04, F('luz'), 0, 0.05, 0)
    }
    return g
  },
}
const ventiladorTecho: CatalogItem = {
  id: 'ventilador', name: 'Ventilador de techo', cat: 'clima', styles: ['moderno', 'rustico'], w: 1.3, d: 1.3, h: 0.35, elev: 2.25, keepRatio: true,
  slots: { madera: { label: 'Aspas', cats: ['madera'] } }, defaults: (s) => ({ madera: s === 'rustico' ? S('nogal') : S('laca', '#f4f4f2') }), price: pr(90, 85, 2000),
  build: (c) => {
    const g = group()
    rod(g, new THREE.Vector3(0, c.h, 0), new THREE.Vector3(0, 0.12, 0), 0.012, F('acero'))
    cyl(g, 0.09, 0.1, 0.12, F('acero'), 0, 0.02, 0)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      const bl = box(g, c.w / 2 - 0.08, 0.01, 0.13, c.m('madera'), 0, 0.08, 0)
      bl.geometry.translate((c.w / 2 - 0.08) / 2 + 0.06, 0, 0)
      bl.position.set(0, 0.08, 0)
      bl.rotation.y = a
    }
    return g
  },
}
const aireSplit: CatalogItem = {
  id: 'aire', name: 'Aire acondicionado split', cat: 'clima', styles: ['split'], w: 0.9, d: 0.22, h: 0.3, elev: 2.15,
  slots: {}, defaults: () => ({}), price: pr(550, 550, 15000),
  build: (c) => {
    const g = group()
    rbox(g, c.w, c.h, c.d, 0.04, F('porcelana'), 0, 0, 0)
    box(g, c.w - 0.08, 0.02, 0.06, getMaterial({ material: 'color', color: '#cfd2d4' }), 0, 0.04, c.d / 2 - 0.02)
    return g
  },
}

// ---------------- Exterior ----------------
function treeBuild(c: BuildCtx) {
  const g = group()
  const r = rng(c.seed)
  const trunkM = getMaterial({ material: 'nogal' })
  const L = c.m('hojas')
  if (c.style === 'palmera') {
    let p = new THREE.Vector3(0, 0, 0)
    const lean = (r() - 0.5) * 0.4
    const segs = 8
    for (let i = 0; i < segs; i++) {
      const q = new THREE.Vector3(Math.sin(lean) * c.h * ((i + 1) / segs) ** 2 * 0.4, (c.h * 0.85 * (i + 1)) / segs, 0)
      rod(g, p, q, 0.13 - i * 0.008, trunkM, 10)
      p = q
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r()
      const fr = group(g, p.x, p.y, p.z)
      fr.rotation.y = a
      for (let k = 0; k < 6; k++) {
        const t = k / 6
        const lf = sphere(fr, 0.32, L, 0.35 + t * c.w * 0.4, -t * t * 0.9 + 0.1, 0, 1.4, 0.06, 0.38 - t * 0.2, 8)
        lf.rotation.z = -t * 0.9
      }
    }
    return g
  }
  if (c.style === 'pino') {
    cyl(g, 0.08, 0.14, c.h * 0.3, trunkM, 0, 0, 0, 10)
    for (let i = 0; i < 4; i++) {
      const t = i / 4
      const cone = mesh(new THREE.ConeGeometry(c.w / 2 * (1 - t * 0.6), c.h * 0.35, 14), L)
      cone.position.y = c.h * (0.3 + t * 0.55) + c.h * 0.1
      g.add(cone)
    }
    return g
  }
  // frondoso / guayacán / jacarandá
  const trunkH = c.h * 0.42
  cyl(g, 0.09, 0.15, trunkH, trunkM, 0, 0, 0, 10)
  for (let i = 0; i < 3; i++) {
    const a = r() * Math.PI * 2
    rod(g, new THREE.Vector3(0, trunkH * 0.85, 0), new THREE.Vector3(Math.cos(a) * c.w * 0.22, trunkH + c.h * 0.15, Math.sin(a) * c.w * 0.22), 0.05, trunkM, 8)
  }
  const n = 14
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, rr = r() * c.w * 0.3
    const s = c.w * (0.18 + r() * 0.12)
    const sp = sphere(g, s, L, Math.cos(a) * rr, trunkH + c.h * 0.2 + r() * c.h * 0.3, Math.sin(a) * rr, 1, 0.8, 1, 12)
    const pos = sp.geometry.getAttribute('position') as THREE.BufferAttribute
    for (let k = 0; k < pos.count; k++) {
      const f = 1 + (r() - 0.5) * 0.25
      pos.setXYZ(k, pos.getX(k) * f, pos.getY(k) * f, pos.getZ(k) * f)
    }
    sp.geometry.computeVertexNormals()
  }
  return g
}
const arbol: CatalogItem = {
  id: 'arbol', name: 'Árbol', cat: 'exterior', styles: ['frondoso', 'guayacan', 'jacaranda', 'palmera', 'pino'], w: 3.5, d: 3.5, h: 5.5,
  slots: { hojas: SL.hojas },
  defaults: (s) => ({ hojas: S('hojas', s === 'guayacan' ? '#e9c21b' : s === 'jacaranda' ? '#8e6cc4' : s === 'palmera' ? '#5b8a32' : s === 'pino' ? '#2f5530' : '#4a7a32') }),
  price: pr(40, 35, 1200),
  build: treeBuild,
}
const arbusto: CatalogItem = {
  id: 'arbusto', name: 'Arbusto / seto', cat: 'exterior', styles: ['redondo', 'rect'], w: 1.0, d: 1.0, h: 0.9,
  slots: { hojas: SL.hojas }, defaults: () => ({ hojas: S('hojas', '#406b2c') }), price: pr(15, 12, 400),
  build: (c) => {
    const g = group()
    const r = rng(c.seed)
    if (c.style === 'rect') {
      rbox(g, c.w, c.h, c.d, 0.12, c.m('hojas'), 0, 0, 0)
      return g
    }
    for (let i = 0; i < 7; i++) {
      const a = r() * Math.PI * 2, rr = r() * c.w * 0.2
      sphere(g, c.w * 0.32, c.m('hojas'), Math.cos(a) * rr, c.h * 0.4 + r() * c.h * 0.2, Math.sin(a) * rr, 1, c.h / c.w, 1, 12)
    }
    return g
  },
}
const reposera: CatalogItem = {
  id: 'reposera', name: 'Reposera / tumbona', cat: 'exterior', styles: ['moderno', 'rustico'], w: 0.7, d: 1.95, h: 0.75,
  slots: { tela: SL.tela, estructura: SL.estructura }, defaults: (s) => ({ tela: S('lino', '#f1ede4'), estructura: s === 'rustico' ? S('roble') : S('metal-color', '#e8e8e8') }), price: pr(160, 150, 3000),
  build: (c) => {
    const g = group()
    box(g, c.w, 0.06, c.d * 0.68, c.m('estructura'), 0, 0.25, c.d * 0.16)
    legs(g, c.w, c.d * 0.68, 0.25, c.style === 'rustico' ? 'rustico' : 'moderno', c.m('estructura'), 0.04)
    rbox(g, c.w - 0.05, 0.08, c.d * 0.66, 0.03, c.m('tela'), 0, 0.31, c.d * 0.16)
    const back = group(g, 0, 0.32, -c.d * 0.18)
    back.rotation.x = 0.85
    rbox(back, c.w - 0.05, 0.08, c.d * 0.34, 0.03, c.m('tela'), 0, 0, -c.d * 0.17)
    return g
  },
}
const parrilla: CatalogItem = {
  id: 'parrilla', name: 'Parrilla / BBQ', cat: 'exterior', styles: ['gas', 'clasico'], w: 1.3, d: 0.6, h: 1.15,
  slots: { cuerpo: SL.cuerpo }, defaults: (s) => ({ cuerpo: s === 'clasico' ? S('ladrillo-visto') : S('acero') }), price: pr(450, 430, 8000),
  build: (c) => {
    const g = group()
    const m = c.m('cuerpo')
    if (c.style === 'clasico') {
      box(g, c.w, 0.9, c.d, m, 0, 0, 0)
      box(g, c.w * 0.7, 0.02, c.d - 0.1, F('negro-mate'), 0, 0.9, 0)
      box(g, c.w, c.h - 0.9, 0.15, m, 0, 0.9, -c.d / 2 + 0.075)
      box(g, c.w * 0.4, 1.0, 0.4, m, 0, c.h, -c.d / 2 + 0.2)
      return g
    }
    box(g, c.w * 0.6, 0.82, c.d, m, 0, 0.1, 0)
    for (const sx of [-1, 1]) box(g, c.w * 0.2, 0.03, c.d, m, sx * c.w * 0.4, 0.9, 0)
    const lid = extrude(g, [[-c.d / 2, 0], [c.d / 2, 0], [c.d / 2, 0.15], [0, 0.28], [-c.d / 2, 0.15]], c.w * 0.6, m, 0.01)
    lid.rotation.y = Math.PI / 2
    lid.position.y = 0.92
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, 0.05, 0.05, 0.03, F('caucho'), sx * c.w * 0.25, 0, sz * c.d * 0.4).rotation.x = Math.PI / 2
    return g
  },
}
const juegoTerraza: CatalogItem = {
  id: 'juego-terraza', name: 'Juego de terraza con sombrilla', cat: 'exterior', styles: ['moderno', 'rustico'], w: 2.2, d: 2.2, h: 2.4, keepRatio: true,
  slots: { estructura: SL.estructura, pantalla: { label: 'Sombrilla', cats: ['tela'] } },
  defaults: (s) => ({ estructura: s === 'rustico' ? S('madera-cocina') : S('metal-color', '#e8e8e6'), pantalla: S('lino', '#f1ede4') }), price: pr(500, 480, 9000),
  build: (c) => {
    const g = group()
    const t = tableBuild({ ...c, w: 0.9, d: 0.9, h: 0.74, style: c.style === 'rustico' ? 'rustico' : 'moderno', m: (k) => (k === 'cubierta' || k === 'patas' ? c.m('estructura') : c.m(k)) }, 0.03, true)
    g.add(t)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2
      const ch = chairBuild({ ...c, w: 0.48, d: 0.52, h: 0.85, style: c.style === 'rustico' ? 'rustico' : 'industrial', m: () => c.m('estructura') })
      ch.position.set(Math.sin(a) * 0.75, 0, Math.cos(a) * 0.75)
      ch.rotation.y = a + Math.PI
      g.add(ch)
    }
    cyl(g, 0.02, 0.02, c.h - 0.2, F('acero'), 0, 0.2, 0)
    const um = mesh(new THREE.ConeGeometry(c.w / 2, 0.45, 8, 1, true), c.m('pantalla'))
    um.position.y = c.h - 0.2
    ;(um.material as THREE.Material).side = THREE.DoubleSide
    g.add(um)
    return g
  },
}
const hamaca: CatalogItem = {
  id: 'hamaca', name: 'Hamaca', cat: 'exterior', styles: ['clasico'], w: 3.2, d: 1.0, h: 1.6,
  slots: { tela: SL.tela, estructura: SL.estructura }, defaults: () => ({ tela: S('lino', '#d97a4a'), estructura: S('madera-cocina') }), price: pr(90, 80, 1500),
  build: (c) => {
    const g = group()
    for (const sx of [-1, 1]) box(g, 0.1, c.h, 0.1, c.m('estructura'), sx * (c.w / 2 - 0.05), 0, 0)
    // tela con caída (catenaria simple)
    const geo = new THREE.PlaneGeometry(c.w * 0.62, c.d * 0.8, 24, 8)
    const pos = geo.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / (c.w * 0.31), z = pos.getY(i) / (c.d * 0.4)
      pos.setXYZ(i, pos.getX(i), (1 - x * x) * -0.55 + z * z * 0.12, pos.getY(i))
    }
    geo.computeVertexNormals()
    const me = mesh(geo, c.m('tela'))
    ;(me.material as THREE.Material).side = THREE.DoubleSide
    me.position.y = c.h - 0.35
    g.add(me)
    for (const sx of [-1, 1]) rod(g, new THREE.Vector3(sx * (c.w / 2 - 0.1), c.h - 0.1, 0), new THREE.Vector3(sx * c.w * 0.31, c.h - 0.35, 0), 0.01, getMaterial({ material: 'lino', color: '#cbb89a' }))
    return g
  },
}
const macetero: CatalogItem = { ...planta, id: 'macetero-ext', name: 'Macetero grande exterior', cat: 'exterior', w: 0.9, d: 0.9, h: 1.6, styles: ['ficus', 'monstera', 'helecho'] }

// ---------------- Vehículos ----------------
const CAR_PROFILES: Record<string, { L: number; H: number; body: [number, number][]; win: [number, number][]; arches: [number, number] }> = {
  sedan: { L: 4.6, H: 1.45, body: [[0.02, 0.3], [0.0, 0.62], [0.12, 0.72], [1.15, 0.82], [1.95, 1.38], [3.05, 1.4], [3.85, 0.98], [4.55, 0.92], [4.6, 0.62], [4.58, 0.3]], win: [[1.28, 0.86], [1.98, 1.33], [3.0, 1.35], [3.7, 0.98]], arches: [1.05, 3.65] },
  hatchback: { L: 4.1, H: 1.5, body: [[0.02, 0.3], [0.0, 0.62], [0.12, 0.74], [0.95, 0.86], [1.65, 1.45], [3.55, 1.45], [4.05, 1.05], [4.1, 0.62], [4.08, 0.3]], win: [[1.08, 0.9], [1.68, 1.4], [3.5, 1.4], [3.9, 1.05]], arches: [0.85, 3.3] },
  suv: { L: 4.7, H: 1.75, body: [[0.02, 0.4], [0.0, 0.85], [0.1, 0.95], [0.95, 1.05], [1.7, 1.7], [4.5, 1.72], [4.68, 1.1], [4.7, 0.4]], win: [[1.08, 1.1], [1.75, 1.65], [4.45, 1.66], [4.58, 1.12]], arches: [1.0, 3.8] },
  pickup: { L: 5.3, H: 1.82, body: [[0.02, 0.45], [0.0, 0.92], [0.1, 1.02], [1.0, 1.1], [1.75, 1.78], [3.1, 1.8], [3.2, 1.12], [5.25, 1.1], [5.3, 0.45]], win: [[1.12, 1.14], [1.8, 1.73], [3.05, 1.74], [3.12, 1.16]], arches: [1.1, 4.3] },
}
const auto: CatalogItem = {
  id: 'auto', name: 'Auto', cat: 'vehiculos', styles: ['sedan', 'hatchback', 'suv', 'pickup'], w: 4.6, d: 1.82, h: 1.45,
  slots: { cuerpo: { label: 'Color', cats: ['basico'] } }, defaults: () => ({ cuerpo: S('carroceria', '#8b1e24') }), price: pr(0, 0, 0),
  build: (c) => {
    const g = group()
    const P = CAR_PROFILES[c.style] ?? CAR_PROFILES.sedan
    const sx = c.w / P.L, sy = c.h / P.H
    const tx = (x: number) => x * sx - c.w / 2
    // perfil con pasos de rueda
    const wr = 0.36 * Math.min(sx, sy) * (c.style === 'suv' || c.style === 'pickup' ? 1.12 : 1)
    const shape = new THREE.Shape()
    const pts = P.body.map(([x, y]) => [tx(x), y * sy] as [number, number])
    shape.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1])
    const yb = pts[pts.length - 1][1]
    const archs = [...P.arches].sort((a, b) => b - a)
    for (const ax of archs) {
      const cx = tx(ax)
      shape.lineTo(cx + wr + 0.06, yb)
      shape.absarc(cx, wr, wr + 0.06, Math.asin(Math.min(1, (yb - wr) / (wr + 0.06))), Math.PI - Math.asin(Math.min(1, (yb - wr) / (wr + 0.06))), false)
    }
    shape.lineTo(pts[0][0], pts[0][1])
    const geo = new THREE.ExtrudeGeometry(shape, { depth: c.d - 0.16, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 20 })
    geo.translate(0, 0, -(c.d - 0.16) / 2)
    const body = mesh(geo, c.m('cuerpo'))
    g.add(body)
    const win = extrude(g, P.win.map(([x, y]) => [tx(x), y * sy] as [number, number]), c.d - 0.02, F('vidrio-oscuro'), 0.0)
    win.position.y = 0.0
    // ruedas
    for (const ax of P.arches) for (const sz of [-1, 1]) {
      const wh = group(g, tx(ax), wr, sz * (c.d / 2 - 0.12))
      const tire = mesh(new THREE.CylinderGeometry(wr, wr, 0.22, 24), F('caucho'))
      tire.rotation.x = Math.PI / 2
      wh.add(tire)
      const rim = mesh(new THREE.CylinderGeometry(wr * 0.6, wr * 0.6, 0.225, 16), F('acero'))
      rim.rotation.x = Math.PI / 2
      wh.add(rim)
    }
    // luces
    const front = tx(P.body[1][0]) , back = tx(P.body[P.body.length - 2][0])
    for (const sz of [-1, 1]) {
      box(g, 0.04, 0.08, 0.3, F('luz'), front - 0.0, P.body[1][1] * sy - 0.12, sz * (c.d / 2 - 0.25))
      box(g, 0.04, 0.08, 0.3, getMaterial({ material: 'color', color: '#a01010' }), back + 0.02, P.body[P.body.length - 2][1] * sy - 0.12, sz * (c.d / 2 - 0.25))
    }
    return g
  },
}

export const CATALOG: CatalogItem[] = [
  sofa, sofaL, sillon, mesaCentro, muebleTv, tv, alfombra, estanteria,
  mesaComedor, mesaRedonda, silla,
  cama, velador, comoda, closet,
  gabineteBajo, gabineteAlto, fregadero, cocinaEstufa, campana, refri, refriAmericana, microondas, lavavajillas, isla, bancoAlto,
  inodoro, lavamanos, ducha, banera, espejo,
  lavadora, secadora, lavadero,
  escritorio, sillaOficina,
  planta, cuadro,
  lamparaPie, lamparaColgante,
  ventiladorTecho, aireSplit,
  arbol, arbusto, macetero, reposera, parrilla, juegoTerraza, hamaca,
  auto,
]
export const CATALOG_BY_ID: Record<string, CatalogItem> = Object.fromEntries(CATALOG.map((c) => [c.id, c]))
