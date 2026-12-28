import { MAT_BY_ID, REGION_INFO } from '../catalog/materials'
import { CATALOG_BY_ID } from '../catalog/furniture'
import { dist, polygonArea } from './geometry'
import type { Project } from './types'

/** Presupuesto referencial (solo materiales y muebles, sin mano de obra) */
export function computeBudget(p: Project) {
  const r = p.region
  const lines = { pisos: 0, paredes: 0, exteriores: 0, muebles: 0 }
  let builtArea = 0
  const byMaterial: Record<string, { name: string; m2: number; cost: number }> = {}
  const addMat = (id: string, m2: number) => {
    const def = MAT_BY_ID[id]
    if (!def?.price) return 0
    const cost = def.price[r] * m2
    byMaterial[id] ||= { name: def.name, m2: 0, cost: 0 }
    byMaterial[id].m2 += m2
    byMaterial[id].cost += cost
    return cost
  }
  for (const l of p.levels) {
    for (const room of Object.values(l.rooms)) {
      const A = Math.abs(polygonArea(room.nodes.map((id) => l.nodes[id]).filter(Boolean)))
      builtArea += A
      lines.pisos += addMat(room.floor.material, A * 1.08) // +8% desperdicio
    }
    for (const w of Object.values(l.walls)) {
      const a = l.nodes[w.a], b = l.nodes[w.b]
      if (!a || !b) continue
      const H = w.height ?? l.height
      const ops = Object.values(l.openings).filter((o) => o.wall === w.id).reduce((s, o) => s + o.width * o.height, 0)
      const A = Math.max(0, dist(a, b) * H - ops)
      lines.paredes += addMat(w.left.material, A) + addMat(w.right.material, A)
    }
    for (const it of Object.values(l.items)) lines.muebles += CATALOG_BY_ID[it.type]?.price[r] ?? 0
  }
  for (const z of Object.values(p.zones)) {
    let A = z.w * z.d
    if (z.kind === 'piscina') A += 2 * (z.w + z.d) * z.depth
    lines.exteriores += addMat(z.surface.material, A)
  }
  const total = lines.pisos + lines.paredes + lines.exteriores + lines.muebles
  return { lines, total, builtArea, byMaterial, info: REGION_INFO[r] }
}

export function money(n: number, region: Project['region']) {
  const i = REGION_INFO[region]
  return i.currency === 'NOK'
    ? `${Math.round(n).toLocaleString('es-EC')} kr`
    : `$${Math.round(n).toLocaleString('es-EC')}`
}
