import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { useStore, useLevel } from '../model/store'
import type { Item, Level, Opening, Vec2, Zone, Surface } from '../model/types'
import { add, computeWallOutlines, dist, dot, mul, norm, perpL, pointInPolygon, polygonArea, polygonCentroid, projectOnSegment, rot, sub, v, fmtM2 } from '../model/geometry'
import { addRectWalls, addWall, cleanup, deleteNode, deleteWall, findNodeNear, findWallNear, newOpening, newZone, OPENING_TYPES, openingCenter, ZONE_TYPES, newId, ensureNode } from '../model/ops'
import { MAT_BY_ID } from '../catalog/materials'
import { CATALOG_BY_ID } from '../catalog/furniture'
import { onThumb, topView } from '../three/thumbs'

export const viewState = { center: { x: 5, y: 8 } }

const GRID = 0.05
const snapG = (x: number) => Math.round(x / GRID) * GRID

// Muebles que se "pegan" a la pared cuando los acercas
const WALL_SNAP = new Set(['sofa', 'sofa-l', 'mueble-tv', 'tv', 'estanteria', 'cama', 'velador', 'comoda', 'closet', 'gabinete-bajo', 'gabinete-alto', 'fregadero', 'cocina', 'campana', 'refri', 'refri-americana', 'lavavajillas', 'inodoro', 'lavamanos', 'banera', 'espejo', 'lavadora', 'secadora', 'lavadero', 'escritorio', 'cuadro', 'aire', 'parrilla', 'microondas'])

type Drag =
  | { t: 'pan'; sx: number; sy: number; ox: number; oy: number }
  | { t: 'node'; id: string; moved: boolean }
  | { t: 'wall'; id: string; a0: Vec2; b0: Vec2; p0: Vec2; n: Vec2; moved: boolean }
  | { t: 'room'; id: string; starts: Record<string, Vec2>; p0: Vec2; moved: boolean }
  | { t: 'item'; id: string; off: Vec2; moved: boolean }
  | { t: 'itemResize'; id: string; hx: number; hy: number; start: Item; moved: boolean }
  | { t: 'itemRot'; id: string; moved: boolean }
  | { t: 'rect'; target: 'lot' | string; hx: number; hy: number; start: { x: number; y: number; w: number; d: number }; moved: boolean }
  | { t: 'rectMove'; target: 'lot' | string; off: Vec2; moved: boolean }
  | { t: 'opening'; id: string; moved: boolean }
  | { t: 'openingEnd'; id: string; side: number; moved: boolean }
  | { t: 'draw'; p0: Vec2 }
  | { t: 'measure'; p0: Vec2 }

interface Handle { p: Vec2; kind: 'corner' | 'side' | 'rot' | 'node' | 'wallmid' | 'opEnd'; hx?: number; hy?: number; id?: string; side?: number }

export default function Editor2D() {
  const svgRef = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ w: 800, h: 600 })
  const [view, setView] = useState({ s: 32, ox: 60, oy: 60 })
  const project = useStore((s) => s.project)
  const level = useLevel()
  const selection = useStore((s) => s.selection)
  const tool = useStore((s) => s.tool)
  const { mutate, mutateLevel, checkpoint, select } = useStore.getState()
  const [hover, setHover] = useState<Vec2 | null>(null)
  const [chain, setChain] = useState<Vec2[]>([])
  const [typed, setTyped] = useState('')
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({})
  const [rectDraft, setRectDraft] = useState<{ a: Vec2; b: Vec2 } | null>(null)
  const [measure, setMeasure] = useState<{ a: Vec2; b: Vec2 } | null>(null)
  const drag = useRef<Drag | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ d: number; cx: number; cy: number; view: typeof view } | null>(null)
  const [, force] = useState(0)

  useEffect(() => onThumb(() => force((x) => x + 1)), [])

  // tamaño
  useEffect(() => {
    const el = svgRef.current!.parentElement!
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // encuadre inicial

  const fitView = useCallback(() => {
    const lot = useStore.getState().project.lot
    const s = Math.min((size.w - 80) / lot.w, (size.h - 80) / lot.d)
    setView({ s, ox: size.w / 2 - (lot.x + lot.w / 2) * s, oy: size.h / 2 - (lot.y + lot.d / 2) * s })
  }, [size])

  // encuadre automático mientras el usuario no haya movido la vista
  const touched = useRef(false)
  useEffect(() => {
    if (size.w < 50 || touched.current) return
    fitView()
  }, [size, fitView])

  useEffect(() => {
    viewState.center = { x: (size.w / 2 - view.ox) / view.s, y: (size.h / 2 - view.oy) / view.s }
  }, [view, size])

  const toWorld = (cx: number, cy: number): Vec2 => {
    const r = svgRef.current!.getBoundingClientRect()
    return { x: (cx - r.left - view.ox) / view.s, y: (cy - r.top - view.oy) / view.s }
  }
  const tol = (px: number) => px / view.s

  const outlines = useMemo(() => computeWallOutlines(level), [level])

  // ---------- snapping ----------
  function snapPoint(raw: Vec2, from?: Vec2, free = false): { p: Vec2; g: { x?: number; y?: number } } {
    if (free) return { p: raw, g: {} }
    const nid = findNodeNear(level, raw, tol(12))
    if (nid) return { p: { x: level.nodes[nid].x, y: level.nodes[nid].y }, g: {} }
    let p = { ...raw }
    const g: { x?: number; y?: number } = {}
    if (from) {
      const d = sub(p, from)
      const L = Math.hypot(d.x, d.y)
      const ang = Math.atan2(d.y, d.x)
      const step = Math.PI / 4
      const sa = Math.round(ang / step) * step
      if (Math.abs(ang - sa) < (7 * Math.PI) / 180) {
        const Ls = snapG(L)
        p = add(from, v(Math.cos(sa) * Ls, Math.sin(sa) * Ls))
        p = { x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 }
      } else p = { x: snapG(p.x), y: snapG(p.y) }
    } else p = { x: snapG(p.x), y: snapG(p.y) }
    // alinear con otros nodos
    for (const n of Object.values(level.nodes)) {
      if (g.x === undefined && Math.abs(n.x - p.x) < tol(8)) { p.x = n.x; g.x = n.x }
      if (g.y === undefined && Math.abs(n.y - p.y) < tol(8)) { p.y = n.y; g.y = n.y }
    }
    const wn = findWallNear(level, p, tol(8))
    if (wn && !from) p = wn.point
    return { p, g }
  }

  // ---------- handles de la selección ----------
  const handles: Handle[] = useMemo(() => {
    const H: Handle[] = []
    if (!selection) return H
    if (selection.kind === 'item') {
      const it = level.items[selection.id]
      if (!it) return H
      for (const hx of [-1, 0, 1]) for (const hy of [-1, 0, 1]) {
        if (hx === 0 && hy === 0) continue
        H.push({ p: add(v(it.x, it.y), rot(v((hx * it.w) / 2, (hy * it.d) / 2), it.rot)), kind: hx && hy ? 'corner' : 'side', hx, hy })
      }
      H.push({ p: add(v(it.x, it.y), rot(v(0, -it.d / 2 - Math.max(0.35, tol(26))), it.rot)), kind: 'rot' })
    } else if (selection.kind === 'zone' || selection.kind === 'lot') {
      const r = selection.kind === 'lot' ? project.lot : project.zones[selection.id]
      if (!r) return H
      for (const hx of [-1, 0, 1]) for (const hy of [-1, 0, 1]) {
        if (hx === 0 && hy === 0) continue
        H.push({ p: v(r.x + ((hx + 1) / 2) * r.w, r.y + ((hy + 1) / 2) * r.d), kind: hx && hy ? 'corner' : 'side', hx, hy })
      }
    } else if (selection.kind === 'wall') {
      const w = level.walls[selection.id]
      if (!w) return H
      const a = level.nodes[w.a], b = level.nodes[w.b]
      H.push({ p: a, kind: 'node', id: w.a }, { p: b, kind: 'node', id: w.b })
      H.push({ p: mul(add(a, b), 0.5), kind: 'wallmid', id: w.id })
    } else if (selection.kind === 'room') {
      const r = level.rooms[selection.id]
      if (!r) return H
      for (const id of r.nodes) H.push({ p: level.nodes[id], kind: 'node', id })
      const n = r.nodes.length
      for (let i = 0; i < n; i++) {
        const p = level.nodes[r.nodes[i]], q = level.nodes[r.nodes[(i + 1) % n]]
        const w = Object.values(level.walls).find((w) => (w.a === r.nodes[i] && w.b === r.nodes[(i + 1) % n]) || (w.b === r.nodes[i] && w.a === r.nodes[(i + 1) % n]))
        if (w) H.push({ p: mul(add(p, q), 0.5), kind: 'wallmid', id: w.id })
      }
    } else if (selection.kind === 'node') {
      const n = level.nodes[selection.id]
      if (n) H.push({ p: n, kind: 'node', id: n.id })
    } else if (selection.kind === 'opening') {
      const o = level.openings[selection.id]
      const w = o && level.walls[o.wall]
      if (!w) return H
      const c = openingCenter(level, o)!
      const d = norm(sub(level.nodes[w.b], level.nodes[w.a]))
      H.push({ p: add(c, mul(d, -o.width / 2)), kind: 'opEnd', side: -1, id: o.id }, { p: add(c, mul(d, o.width / 2)), kind: 'opEnd', side: 1, id: o.id })
    }
    return H
  }, [selection, level, project.lot, project.zones, view.s])

  // ---------- hit testing ----------
  function hitOpening(p: Vec2) {
    for (const o of Object.values(level.openings)) {
      const w = level.walls[o.wall]
      if (!w) continue
      const c = openingCenter(level, o)!
      const d = norm(sub(level.nodes[w.b], level.nodes[w.a]))
      const rel = sub(p, c)
      if (Math.abs(dot(rel, d)) < o.width / 2 && Math.abs(dot(rel, perpL(d))) < w.thickness / 2 + tol(4)) return o
    }
    return null
  }
  function hitItem(p: Vec2) {
    const items = Object.values(level.items).sort((a, b) => b.elev - a.elev || (a.type === 'alfombra' ? 1 : 0) - (b.type === 'alfombra' ? 1 : 0))
    for (const it of items) {
      const l = rot(sub(p, v(it.x, it.y)), -it.rot)
      if (Math.abs(l.x) <= it.w / 2 && Math.abs(l.y) <= it.d / 2) return it
    }
    return null
  }
  function hitWall(p: Vec2) {
    for (const w of Object.values(level.walls)) {
      const a = level.nodes[w.a], b = level.nodes[w.b]
      const pr = projectOnSegment(p, a, b)
      if (pr.dist < w.thickness / 2 + tol(3) && pr.t > 0 && pr.t < 1) return w
    }
    return null
  }
  function hitZone(p: Vec2) {
    for (const z of Object.values(project.zones)) if (p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.d) return z
    return null
  }
  function hitRoom(p: Vec2) {
    for (const r of Object.values(level.rooms)) {
      const pts = r.nodes.map((id) => level.nodes[id])
      if (pointInPolygon(p, pts)) return r
    }
    return null
  }

  // ---------- eventos ----------
  function onPointerDown(e: React.PointerEvent) {
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, view }
      touched.current = true
      drag.current = null
      setRectDraft(null)
      return
    }
    const p = toWorld(e.clientX, e.clientY)
    if (e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey && tool.kind === 'select')) {
      if (e.button === 2 && tool.kind === 'wall') { setChain([]); return }
      drag.current = { t: 'pan', sx: e.clientX, sy: e.clientY, ox: view.ox, oy: view.oy }
      touched.current = true
      return
    }
    // --- herramientas ---
    if (tool.kind === 'wall') {
      const from = chain[chain.length - 1]
      const sp = snapPoint(p, from, e.shiftKey).p
      if (from) {
        if (dist(from, sp) < 0.05) return
        mutateLevel((l) => addWall(l, from, sp), { structural: true })
        const closes = chain.length >= 2 && dist(sp, chain[0]) < 0.01
        setChain(closes ? [] : [...chain, sp])
      } else setChain([sp])
      setTyped('')
      return
    }
    if (tool.kind === 'room' || tool.kind === 'zone') {
      const sp = tool.kind === 'room' ? snapPoint(p).p : { x: snapG(p.x), y: snapG(p.y) }
      drag.current = { t: 'draw', p0: sp }
      setRectDraft({ a: sp, b: sp })
      return
    }
    if (tool.kind === 'measure') {
      const sp = snapPoint(p).p
      drag.current = { t: 'measure', p0: sp }
      setMeasure({ a: sp, b: sp })
      return
    }
    if (tool.kind === 'opening') {
      const wn = findWallNear(level, p, Math.max(0.3, tol(14)))
      if (wn) {
        const o = newOpening(level, wn.wall.id, wn.along, tool.openingKind)
        if (o) {
          mutateLevel((l) => { l.openings[o.id] = o })
          select({ kind: 'opening', id: o.id })
        }
      }
      return
    }
    // --- selección ---
    const ht = tol(9)
    const h = handles.find((h) => dist(h.p, p) < ht)
    if (h && selection) {
      if (h.kind === 'node') { drag.current = { t: 'node', id: h.id!, moved: false }; return }
      if (h.kind === 'wallmid') { startWallDrag(h.id!, p); return }
      if (h.kind === 'opEnd') { drag.current = { t: 'openingEnd', id: h.id!, side: h.side!, moved: false }; return }
      if (selection.kind === 'item') {
        const it = level.items[selection.id]
        if (h.kind === 'rot') drag.current = { t: 'itemRot', id: it.id, moved: false }
        else drag.current = { t: 'itemResize', id: it.id, hx: h.hx!, hy: h.hy!, start: { ...it }, moved: false }
        return
      }
      if (selection.kind === 'zone' || selection.kind === 'lot') {
        const target = selection.kind === 'lot' ? 'lot' : selection.id
        const r = selection.kind === 'lot' ? project.lot : project.zones[selection.id]
        drag.current = { t: 'rect', target, hx: h.hx!, hy: h.hy!, start: { x: r.x, y: r.y, w: r.w, d: r.d }, moved: false }
        return
      }
    }
    const nid = findNodeNear(level, p, tol(8))
    if (nid && (selection?.kind === 'wall' || selection?.kind === 'room' || selection?.kind === 'node')) {
      select({ kind: 'node', id: nid })
      drag.current = { t: 'node', id: nid, moved: false }
      return
    }
    const op = hitOpening(p)
    if (op) { select({ kind: 'opening', id: op.id }); drag.current = { t: 'opening', id: op.id, moved: false }; return }
    const w = hitWall(p)
    if (w) { select({ kind: 'wall', id: w.id }); startWallDrag(w.id, p); return }
    const it = hitItem(p)
    if (it) { select({ kind: 'item', id: it.id }); drag.current = { t: 'item', id: it.id, off: sub(v(it.x, it.y), p), moved: false }; return }
    if (selection?.kind === 'room') {
      const r = hitRoom(p)
      if (r && r.id === selection.id) {
        const starts: Record<string, Vec2> = {}
        for (const id of r.nodes) starts[id] = { ...level.nodes[id] }
        drag.current = { t: 'room', id: r.id, starts, p0: p, moved: false }
        return
      }
    }
    const r = hitRoom(p)
    if (r) { select({ kind: 'room', id: r.id }); return }
    const z = hitZone(p)
    if (z) { select({ kind: 'zone', id: z.id }); drag.current = { t: 'rectMove', target: z.id, off: sub(v(z.x, z.y), p), moved: false }; return }
    const lot = project.lot
    if (selection?.kind === 'lot' && p.x > lot.x && p.x < lot.x + lot.w && p.y > lot.y && p.y < lot.y + lot.d) {
      drag.current = { t: 'rectMove', target: 'lot', off: sub(v(lot.x, lot.y), p), moved: false }
      return
    }
    if (p.x > lot.x && p.x < lot.x + lot.w && p.y > lot.y && p.y < lot.y + lot.d && Math.min(p.x - lot.x, lot.x + lot.w - p.x, p.y - lot.y, lot.y + lot.d - p.y) < tol(10)) {
      select({ kind: 'lot' })
      return
    }
    select(null)
    drag.current = { t: 'pan', sx: e.clientX, sy: e.clientY, ox: view.ox, oy: view.oy }
    touched.current = true
  }

  function startWallDrag(id: string, p: Vec2) {
    const w = level.walls[id]
    const a = level.nodes[w.a], b = level.nodes[w.b]
    drag.current = { t: 'wall', id, a0: { ...a }, b0: { ...b }, p0: p, n: perpL(norm(sub(b, a))), moved: false }
  }

  function firstMove(d: { moved: boolean }) {
    if (!d.moved) { d.moved = true; checkpoint() }
  }

  function onPointerMove(e: React.PointerEvent) {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2
      const pv = pinch.current.view
      const s = Math.max(4, Math.min(400, (pv.s * d) / pinch.current.d))
      const r = svgRef.current!.getBoundingClientRect()
      const wx = (pinch.current.cx - r.left - pv.ox) / pv.s, wy = (pinch.current.cy - r.top - pv.oy) / pv.s
      setView({ s, ox: cx - r.left - wx * s, oy: cy - r.top - wy * s })
      return
    }
    const p = toWorld(e.clientX, e.clientY)
    const dr = drag.current
    if (!dr) {
      if (tool.kind === 'wall') {
        const sp = snapPoint(p, chain[chain.length - 1], e.shiftKey)
        setHover(sp.p)
        setGuides(sp.g)
      } else setHover(p)
      return
    }
    const free = e.shiftKey
    switch (dr.t) {
      case 'pan':
        setView((vw) => ({ ...vw, ox: dr.ox + e.clientX - dr.sx, oy: dr.oy + e.clientY - dr.sy }))
        break
      case 'draw':
        setRectDraft({ a: dr.p0, b: tool.kind === 'room' ? snapPoint(p).p : { x: snapG(p.x), y: snapG(p.y) } })
        break
      case 'measure':
        setMeasure({ a: dr.p0, b: snapPoint(p, dr.p0).p })
        break
      case 'node': {
        firstMove(dr)
        // snapping sin pegarse a sí mismo
        let q = free ? p : { x: snapG(p.x), y: snapG(p.y) }
        const g: { x?: number; y?: number } = {}
        if (!free) for (const n of Object.values(level.nodes)) {
          if (n.id === dr.id) continue
          if (dist(n, p) < tol(10)) { q = { x: n.x, y: n.y }; break }
          if (g.x === undefined && Math.abs(n.x - q.x) < tol(8)) { q.x = n.x; g.x = n.x }
          if (g.y === undefined && Math.abs(n.y - q.y) < tol(8)) { q.y = n.y; g.y = n.y }
        }
        setGuides(g)
        mutateLevel((l) => { l.nodes[dr.id].x = q.x; l.nodes[dr.id].y = q.y }, { history: false })
        break
      }
      case 'wall': {
        firstMove(dr)
        let off = dot(sub(p, dr.p0), dr.n)
        if (!free) off = snapG(off)
        const w = level.walls[dr.id]
        mutateLevel((l) => {
          l.nodes[w.a].x = dr.a0.x + dr.n.x * off; l.nodes[w.a].y = dr.a0.y + dr.n.y * off
          l.nodes[w.b].x = dr.b0.x + dr.n.x * off; l.nodes[w.b].y = dr.b0.y + dr.n.y * off
        }, { history: false })
        break
      }
      case 'room': {
        firstMove(dr)
        const d = sub(p, dr.p0)
        const dd = free ? d : v(snapG(d.x), snapG(d.y))
        mutateLevel((l) => { for (const id in dr.starts) { l.nodes[id].x = dr.starts[id].x + dd.x; l.nodes[id].y = dr.starts[id].y + dd.y } }, { history: false })
        break
      }
      case 'item': {
        firstMove(dr)
        const it = level.items[dr.id]
        let np = add(p, dr.off)
        if (!free) np = v(snapG(np.x), snapG(np.y))
        let r = it.rot
        if (!free && WALL_SNAP.has(it.type)) {
          const snapped = wallSnap(level, it, np)
          if (snapped) { np = snapped.p; r = snapped.rot }
        }
        mutateLevel((l) => { l.items[dr.id].x = np.x; l.items[dr.id].y = np.y; l.items[dr.id].rot = r }, { history: false })
        break
      }
      case 'itemResize': {
        firstMove(dr)
        const s = dr.start
        const c = CATALOG_BY_ID[s.type]
        const l = rot(sub(p, v(s.x, s.y)), -s.rot)
        // esquina opuesta fija
        const fx = (-dr.hx * s.w) / 2, fy = (-dr.hy * s.d) / 2
        let nw = dr.hx ? Math.max(0.1, Math.abs(l.x - fx)) : s.w
        let nd = dr.hy ? Math.max(0.05, Math.abs(l.y - fy)) : s.d
        if (!free) { if (dr.hx) nw = Math.max(0.05, snapG(nw)); if (dr.hy) nd = Math.max(0.03, snapG(nd)) }
        if (c?.minW) nw = Math.max(c.minW, nw)
        if (c?.maxW) nw = Math.min(c.maxW, nw)
        let nh = s.h
        if (c?.keepRatio && dr.hx && dr.hy) { const k = nw / s.w; nd = s.d * k; nh = s.h * k }
        else if (c?.keepRatio && dr.hx && !dr.hy) { const k = nw / s.w; nd = s.d * k; nh = s.h * k }
        const cx = dr.hx ? (fx + (dr.hx * nw) / 2) : 0
        const cy = dr.hy ? (fy + (dr.hy * nd) / 2) : 0
        const cw = add(v(s.x, s.y), rot(v(cx, cy), s.rot))
        mutateLevel((lv) => { Object.assign(lv.items[dr.id], { w: nw, d: nd, h: nh, x: cw.x, y: cw.y }) }, { history: false })
        break
      }
      case 'itemRot': {
        firstMove(dr)
        const it = level.items[dr.id]
        let a = Math.atan2(p.y - it.y, p.x - it.x) + Math.PI / 2
        if (!free) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12)
        mutateLevel((l) => { l.items[dr.id].rot = a }, { history: false })
        break
      }
      case 'rect': {
        firstMove(dr)
        const s = dr.start
        let x0 = s.x, y0 = s.y, x1 = s.x + s.w, y1 = s.y + s.d
        const q = free ? p : v(snapG(p.x), snapG(p.y))
        if (dr.hx < 0) x0 = Math.min(q.x, x1 - 0.3)
        if (dr.hx > 0) x1 = Math.max(q.x, x0 + 0.3)
        if (dr.hy < 0) y0 = Math.min(q.y, y1 - 0.3)
        if (dr.hy > 0) y1 = Math.max(q.y, y0 + 0.3)
        mutate((pr) => {
          const r = dr.target === 'lot' ? pr.lot : pr.zones[dr.target]
          Object.assign(r, { x: x0, y: y0, w: x1 - x0, d: y1 - y0 })
        }, false)
        break
      }
      case 'rectMove': {
        firstMove(dr)
        let np = add(p, dr.off)
        if (!free) np = v(snapG(np.x), snapG(np.y))
        mutate((pr) => {
          const r = dr.target === 'lot' ? pr.lot : pr.zones[dr.target]
          r.x = np.x; r.y = np.y
        }, false)
        break
      }
      case 'opening': {
        firstMove(dr)
        const o = level.openings[dr.id]
        let w = level.walls[o.wall]
        const wn = findWallNear(level, p, 0.6)
        let wallId = o.wall
        if (wn && wn.wall.id !== o.wall && wn.along > o.width / 2 && wn.along < dist(level.nodes[wn.wall.a], level.nodes[wn.wall.b]) - o.width / 2) { wallId = wn.wall.id; w = wn.wall }
        const a = level.nodes[w.a], b = level.nodes[w.b]
        const L = dist(a, b)
        let t = projectOnSegment(p, a, b).t * L
        if (!free) t = snapG(t)
        t = Math.max(o.width / 2 + 0.02, Math.min(L - o.width / 2 - 0.02, t))
        mutateLevel((l) => { l.openings[dr.id].t = t; l.openings[dr.id].wall = wallId }, { history: false })
        break
      }
      case 'openingEnd': {
        firstMove(dr)
        const o = level.openings[dr.id]
        const w = level.walls[o.wall]
        const a = level.nodes[w.a], b = level.nodes[w.b]
        const L = dist(a, b)
        const u = projectOnSegment(p, a, b).t * L
        const fixed = o.t - (dr.side * o.width) / 2
        let nw = Math.abs(u - fixed)
        if (!free) nw = snapG(nw)
        nw = Math.max(0.4, Math.min(L - 0.04, nw))
        let t = fixed + (dr.side * nw) / 2
        t = Math.max(nw / 2 + 0.02, Math.min(L - nw / 2 - 0.02, t))
        mutateLevel((l) => { l.openings[dr.id].width = nw; l.openings[dr.id].t = t }, { history: false })
        break
      }
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId)
    if (pinch.current) { if (pointers.current.size < 2) pinch.current = null; drag.current = null; return }
    const dr = drag.current
    drag.current = null
    setGuides({})
    if (!dr) return
    if (dr.t === 'draw' && rectDraft) {
      const { a, b } = rectDraft
      setRectDraft(null)
      if (Math.abs(a.x - b.x) < 0.5 || Math.abs(a.y - b.y) < 0.5) return
      if (tool.kind === 'room') {
        mutateLevel((l) => addRectWalls(l, a.x, a.y, b.x, b.y), { structural: true, hint: { rect: [a.x, a.y, b.x, b.y], type: tool.roomType } })
        const lv = useStore.getState().project.levels[useStore.getState().levelIdx]
        const c = v((a.x + b.x) / 2, (a.y + b.y) / 2)
        const r = Object.values(lv.rooms).find((r) => pointInPolygon(c, r.nodes.map((id) => lv.nodes[id])))
        if (r) select({ kind: 'room', id: r.id })
      } else if (tool.kind === 'zone') {
        const z = newZone(tool.zoneKind, Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x), Math.abs(a.y - b.y))
        mutate((p) => { p.zones[z.id] = z })
        select({ kind: 'zone', id: z.id })
      }
      return
    }
    if (dr.t === 'node' && dr.moved) {
      // fusionar con otro nodo si se soltó encima
      mutateLevel((l) => {
        const me = l.nodes[dr.id]
        const other = Object.values(l.nodes).find((n) => n.id !== dr.id && dist(n, me) < 0.02)
        if (other) {
          for (const w of Object.values(l.walls)) {
            if (w.a === dr.id) w.a = other.id
            if (w.b === dr.id) w.b = other.id
            if (w.a === w.b) delete l.walls[w.id]
          }
          const seen = new Set<string>()
          for (const w of Object.values(l.walls)) {
            const k = [w.a, w.b].sort().join()
            if (seen.has(k)) delete l.walls[w.id]
            seen.add(k)
          }
          delete l.nodes[dr.id]
        } else {
          // ¿cayó sobre una pared? → unir
          const wn = Object.values(l.walls).find((w) => w.a !== dr.id && w.b !== dr.id && projectOnSegment(me, l.nodes[w.a], l.nodes[w.b]).dist < 0.02 && projectOnSegment(me, l.nodes[w.a], l.nodes[w.b]).t > 0.01 && projectOnSegment(me, l.nodes[w.a], l.nodes[w.b]).t < 0.99)
          if (wn) {
            const id = newId()
            l.walls[id] = { ...structuredClone(wn), id, a: dr.id, b: wn.b }
            wn.b = dr.id
          }
        }
        cleanup(l)
      }, { history: false, structural: true })
    }
  }

  function onWheel(e: React.WheelEvent) {
    touched.current = true
    const r = svgRef.current!.getBoundingClientRect()
    const mx = e.clientX - r.left, my = e.clientY - r.top
    const k = Math.exp(-e.deltaY * 0.0015)
    setView((vw) => {
      const s = Math.max(4, Math.min(400, vw.s * k))
      const wx = (mx - vw.ox) / vw.s, wy = (my - vw.oy) / vw.s
      return { s, ox: mx - wx * s, oy: my - wy * s }
    })
  }

  // teclado
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const st = useStore.getState()
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? st.redo() : st.undo(); return }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); st.redo(); return }
      if (e.key === 'Escape') { setChain([]); setTyped(''); st.setTool({ kind: 'select' }); setRectDraft(null); setMeasure(null); return }
      if (st.tool.kind === 'wall' && chain.length) {
        if (/^[0-9.,]$/.test(e.key)) { setTyped((t) => t + e.key.replace(',', '.')); return }
        if (e.key === 'Backspace') { setTyped((t) => t.slice(0, -1)); return }
        if (e.key === 'Enter' && typed && hover) {
          const L = parseFloat(typed)
          const from = chain[chain.length - 1]
          const d = norm(sub(hover, from))
          if (L > 0.05 && (d.x || d.y)) {
            const to = add(from, mul(d, L))
            mutateLevel((l) => addWall(l, from, to), { structural: true })
            setChain([...chain, to])
          }
          setTyped('')
          return
        }
        if (e.key === 'Enter') { setChain([]); return }
      }
      if (e.key === 'Delete' || e.key === 'Backspace') { deleteSelection(); return }
      const sel = st.selection
      if (sel?.kind === 'item') {
        if (e.key === 'r' || e.key === 'R') st.mutateLevel((l) => { l.items[sel.id].rot += Math.PI / 2 })
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateItem(sel.id) }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [chain, typed, hover])

  useEffect(() => { if (tool.kind !== 'wall') { setChain([]); setTyped('') } }, [tool])

  // ---------- render helpers ----------
  const s = view.s
  const fs = (px: number) => px / s
  const patterns = useMemo(() => {
    const used = new Set<string>()
    for (const r of Object.values(level.rooms)) used.add(r.floor.material + '|' + (r.floor.color ?? ''))
    for (const z of Object.values(project.zones)) used.add(z.surface.material + '|' + (z.surface.color ?? ''))
    used.add(project.lot.ground.material + '|' + (project.lot.ground.color ?? ''))
    return [...used]
  }, [level.rooms, project.zones, project.lot.ground])
  const patId = (sf: Surface) => 'pat-' + (sf.material + '|' + (sf.color ?? '')).replace(/[^a-z0-9]/gi, '_')

  const bounds = { x0: -view.ox / s, y0: -view.oy / s, x1: (size.w - view.ox) / s, y1: (size.h - view.oy) / s }
  const gridStep = s > 60 ? 0.5 : s > 20 ? 1 : 5

  const lot = project.lot
  const wallTool = tool.kind === 'wall'
  const cursor = drag.current?.t === 'pan' ? 'grabbing' : tool.kind !== 'select' ? 'crosshair' : 'default'
  const openingGhost = tool.kind === 'opening' && hover ? findWallNear(level, hover, Math.max(0.3, tol(14))) : null

  return (
    <div className="editor2d">
      <svg ref={svgRef} width={size.w} height={size.h} style={{ cursor, touchAction: 'none' }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        onWheel={onWheel} onContextMenu={(e) => e.preventDefault()}
        onDoubleClick={() => setChain([])}>
        <defs>
          <pattern id="grid" width={gridStep} height={gridStep} patternUnits="userSpaceOnUse">
            <path d={`M ${gridStep} 0 L 0 0 0 ${gridStep}`} fill="none" stroke="var(--grid)" strokeWidth={fs(1)} />
          </pattern>
          {patterns.map((k) => {
            const [mat, color] = k.split('|')
            const def = MAT_BY_ID[mat]
            const id = patId({ material: mat, color: color || undefined })
            const sz = def?.size ?? 1
            const tint = color && def?.tintable ? color : def?.tint
            return (
              <pattern key={k} id={id} width={sz} height={sz} patternUnits="userSpaceOnUse">
                {def?.tex ? <image href={`/textures/${def.tex}_diff.webp`} width={sz} height={sz} preserveAspectRatio="none" /> : <rect width={sz} height={sz} fill={tint ?? '#ccc'} />}
                {def?.tex && tint && <rect width={sz} height={sz} fill={tint} style={{ mixBlendMode: 'multiply' }} />}
              </pattern>
            )
          })}
        </defs>
        <g transform={`translate(${view.ox},${view.oy}) scale(${s})`}>
          <rect x={bounds.x0} y={bounds.y0} width={bounds.x1 - bounds.x0} height={bounds.y1 - bounds.y0} fill="var(--plan-bg)" />
          {/* terreno */}
          <rect x={lot.x} y={lot.y} width={lot.w} height={lot.d} fill={`url(#${patId(lot.ground)})`} opacity={0.55} />
          <rect x={bounds.x0} y={bounds.y0} width={bounds.x1 - bounds.x0} height={bounds.y1 - bounds.y0} fill="url(#grid)" />
          <rect x={lot.x} y={lot.y} width={lot.w} height={lot.d} fill="none" stroke={selection?.kind === 'lot' ? 'var(--accent)' : 'var(--lot)'} strokeWidth={fs(2)} strokeDasharray={`${fs(8)} ${fs(5)}`} />
          <text x={lot.x + lot.w / 2} y={lot.y - fs(8)} fontSize={fs(11)} textAnchor="middle" className="dim">Terreno {lot.w.toFixed(1)} × {lot.d.toFixed(1)} m ({(lot.w * lot.d).toFixed(0)} m²)</text>
          {/* zonas */}
          {Object.values(project.zones).map((z) => <ZoneShape key={z.id} z={z} fill={`url(#${patId(z.surface)})`} sel={selection?.kind === 'zone' && selection.id === z.id} fs={fs} />)}
          {/* pisos */}
          {Object.values(level.rooms).map((r) => {
            const pts = r.nodes.map((id) => level.nodes[id]).filter(Boolean)
            const selR = selection?.kind === 'room' && selection.id === r.id
            return <polygon key={r.id} points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill={`url(#${patId(r.floor)})`} stroke={selR ? 'var(--accent)' : 'none'} strokeWidth={fs(3)} />
          })}
          {/* muebles */}
          {Object.values(level.items).sort((a, b) => (a.type === 'alfombra' ? -1 : 0) - (b.type === 'alfombra' ? -1 : 0) || a.elev - b.elev).map((it) => (
            <ItemShape key={it.id} it={it} sel={selection?.kind === 'item' && selection.id === it.id} fs={fs} />
          ))}
          {/* paredes */}
          {Object.values(level.walls).map((w) => {
            const o = outlines[w.id]
            if (!o) return null
            const selW = selection?.kind === 'wall' && selection.id === w.id
            return <polygon key={w.id} points={[o.aL, o.bL, o.bR, o.aR].map((p) => `${p.x},${p.y}`).join(' ')} fill={selW ? 'var(--accent)' : 'var(--wall)'} stroke={selW ? 'var(--accent)' : 'var(--wall)'} strokeWidth={fs(0.5)} />
          })}
          {/* aberturas */}
          {Object.values(level.openings).map((o) => <OpeningShape key={o.id} level={level} o={o} sel={selection?.kind === 'opening' && selection.id === o.id} fs={fs} />)}
          {/* cotas de paredes */}
          {s > 14 && Object.values(level.walls).map((w) => <WallDim key={w.id} level={level} w={w} fs={fs} />)}
          {/* etiquetas de habitaciones */}
          {Object.values(level.rooms).map((r) => {
            const pts = r.nodes.map((id) => level.nodes[id]).filter(Boolean)
            const c = polygonCentroid(pts)
            const A = Math.abs(polygonArea(pts))
            const xs = pts.map((p) => p.x)
            const wpx = (Math.max(...xs) - Math.min(...xs)) * s
            const f = Math.min(13, (wpx - 10) / (r.name.length * 0.62))
            if (f < 6.5) return null
            return (
              <g key={r.id} pointerEvents="none">
                <text x={c.x} y={c.y} fontSize={fs(f)} textAnchor="middle" className="room-label">{r.name}</text>
                {f > 8 && <text x={c.x} y={c.y + fs(f + 2)} fontSize={fs(f * 0.85)} textAnchor="middle" className="room-area">{fmtM2(A)}</text>}
              </g>
            )
          })}
          {/* guías */}
          {guides.x !== undefined && <line x1={guides.x} x2={guides.x} y1={bounds.y0} y2={bounds.y1} stroke="var(--accent2)" strokeWidth={fs(1)} strokeDasharray={`${fs(4)} ${fs(4)}`} />}
          {guides.y !== undefined && <line y1={guides.y} y2={guides.y} x1={bounds.x0} x2={bounds.x1} stroke="var(--accent2)" strokeWidth={fs(1)} strokeDasharray={`${fs(4)} ${fs(4)}`} />}
          {/* previsualización de pared */}
          {wallTool && chain.length > 0 && hover && (() => {
            const from = chain[chain.length - 1]
            const L = typed ? parseFloat(typed) || 0 : dist(from, hover)
            const to = typed ? add(from, mul(norm(sub(hover, from)), L)) : hover
            return (
              <g pointerEvents="none">
                <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--accent)" strokeWidth={0.15} strokeOpacity={0.6} strokeLinecap="square" />
                <Label p={add(mul(add(from, to), 0.5), v(0, -fs(14)))} fs={fs} text={typed ? `${typed} m ⏎` : `${L.toFixed(2)} m`} />
              </g>
            )
          })()}
          {wallTool && hover && <circle cx={hover.x} cy={hover.y} r={fs(5)} fill="var(--accent)" pointerEvents="none" />}
          {chain.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={fs(4)} fill="var(--accent)" pointerEvents="none" />)}
          {/* rectángulo en dibujo */}
          {rectDraft && (() => {
            const x = Math.min(rectDraft.a.x, rectDraft.b.x), y = Math.min(rectDraft.a.y, rectDraft.b.y)
            const w = Math.abs(rectDraft.a.x - rectDraft.b.x), h = Math.abs(rectDraft.a.y - rectDraft.b.y)
            return (
              <g pointerEvents="none">
                <rect x={x} y={y} width={w} height={h} fill="var(--accent)" fillOpacity={0.15} stroke="var(--accent)" strokeWidth={tool.kind === 'room' ? 0.15 : fs(2)} />
                <Label p={v(x + w / 2, y - fs(12))} fs={fs} text={`${w.toFixed(2)} m`} />
                <Label p={v(x - fs(30), y + h / 2)} fs={fs} text={`${h.toFixed(2)} m`} />
                <Label p={v(x + w / 2, y + h / 2)} fs={fs} text={fmtM2(w * h)} />
              </g>
            )
          })()}
          {measure && (
            <g pointerEvents="none">
              <line x1={measure.a.x} y1={measure.a.y} x2={measure.b.x} y2={measure.b.y} stroke="var(--accent2)" strokeWidth={fs(2)} />
              <Label p={mul(add(measure.a, measure.b), 0.5)} fs={fs} text={`${dist(measure.a, measure.b).toFixed(2)} m`} />
            </g>
          )}
          {openingGhost && tool.kind === 'opening' && (() => {
            const w = openingGhost.wall
            const a = level.nodes[w.a], b = level.nodes[w.b]
            const d = norm(sub(b, a))
            const W = OPENING_TYPES[tool.openingKind].width
            const p0 = add(openingGhost.point, mul(d, -W / 2)), p1 = add(openingGhost.point, mul(d, W / 2))
            return <line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="var(--accent)" strokeWidth={w.thickness + 0.06} strokeOpacity={0.6} pointerEvents="none" />
          })()}
          {/* manijas */}
          {handles.map((h, i) => (
            <g key={i} pointerEvents="none">
              {h.kind === 'rot' ? (
                <>
                  <circle cx={h.p.x} cy={h.p.y} r={fs(8)} fill="var(--panel)" stroke="var(--accent)" strokeWidth={fs(2)} />
                  <text x={h.p.x} y={h.p.y + fs(4)} fontSize={fs(11)} textAnchor="middle" fill="var(--accent)">⟳</text>
                </>
              ) : h.kind === 'node' ? (
                <circle cx={h.p.x} cy={h.p.y} r={fs(7)} fill="var(--panel)" stroke="var(--accent)" strokeWidth={fs(2.5)} />
              ) : h.kind === 'wallmid' ? (
                <rect x={h.p.x - fs(7)} y={h.p.y - fs(7)} width={fs(14)} height={fs(14)} rx={fs(3)} fill="var(--accent)" stroke="var(--panel)" strokeWidth={fs(2)} />
              ) : (
                <rect x={h.p.x - fs(5.5)} y={h.p.y - fs(5.5)} width={fs(11)} height={fs(11)} fill="var(--panel)" stroke="var(--accent)" strokeWidth={fs(2)} />
              )}
            </g>
          ))}
          {/* brújula */}
        </g>
        <Compass north={project.north} />
      </svg>
      <div className="editor2d-hud">
        <button onClick={fitView} title="Encuadrar">⤢</button>
        <button onClick={() => setView((vw) => zoomAt(vw, size, 1.25))}>＋</button>
        <button onClick={() => setView((vw) => zoomAt(vw, size, 0.8))}>－</button>
      </div>
      {tool.kind !== 'select' && <ToolHint />}
    </div>
  )

}

export function deleteSelection() {
  const st = useStore.getState()
  const sel = st.selection
  if (!sel) return
  if (sel.kind === 'item') st.mutateLevel((l) => { delete l.items[sel.id] })
  else if (sel.kind === 'opening') st.mutateLevel((l) => { delete l.openings[sel.id] })
  else if (sel.kind === 'zone') st.mutate((p) => { delete p.zones[sel.id] })
  else if (sel.kind === 'wall') st.mutateLevel((l) => deleteWall(l, sel.id), { structural: true })
  else if (sel.kind === 'node') st.mutateLevel((l) => deleteNode(l, sel.id), { structural: true })
  else if (sel.kind === 'room') {
    st.mutateLevel((l) => {
      const r = l.rooms[sel.id]
      const others = Object.values(l.rooms).filter((o) => o.id !== r.id)
      const n = r.nodes.length
      const ids: string[] = []
      for (let i = 0; i < n; i++) {
        const a = r.nodes[i], b = r.nodes[(i + 1) % n]
        const shared = others.some((o) => o.nodes.some((x, k) => (x === a && o.nodes[(k + 1) % o.nodes.length] === b) || (x === b && o.nodes[(k + 1) % o.nodes.length] === a)))
        if (shared) continue
        const w = Object.values(l.walls).find((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a))
        if (w) ids.push(w.id)
      }
      for (const id of ids) {
        delete l.walls[id]
        for (const o of Object.values(l.openings)) if (o.wall === id) delete l.openings[o.id]
      }
      cleanup(l)
    }, { structural: true })
  } else return
  st.select(null)
}

export function duplicateItem(id: string) {
  const st = useStore.getState()
  const it = st.project.levels[st.levelIdx].items[id]
  if (!it) return
  const nid = newId()
  st.mutateLevel((l) => { l.items[nid] = { ...structuredClone(it), id: nid, x: it.x + 0.3, y: it.y + 0.3 } })
  st.select({ kind: 'item', id: nid })
}

function zoomAt(vw: { s: number; ox: number; oy: number }, size: { w: number; h: number }, k: number) {
  const mx = size.w / 2, my = size.h / 2
  const s = Math.max(4, Math.min(400, vw.s * k))
  const wx = (mx - vw.ox) / vw.s, wy = (my - vw.oy) / vw.s
  return { s, ox: mx - wx * s, oy: my - wy * s }
}

/** Pegar mueble a la pared más cercana */
function wallSnap(level: Level, it: Item, p: Vec2): { p: Vec2; rot: number } | null {
  let best: { p: Vec2; rot: number; d: number } | null = null
  for (const w of Object.values(level.walls)) {
    const a = level.nodes[w.a], b = level.nodes[w.b]
    const pr = projectOnSegment(p, a, b)
    if (pr.t <= 0.02 || pr.t >= 0.98) continue
    const gap = pr.dist - w.thickness / 2 - it.d / 2
    if (gap > 0.25 || gap < -it.d / 2 - 0.1) continue
    const d = norm(sub(b, a))
    let n = perpL(d)
    if (dot(sub(p, pr.point), n) < 0) n = mul(n, -1)
    const target = add(pr.point, mul(n, w.thickness / 2 + it.d / 2 + 0.003))
    const r = Math.atan2(-n.x, n.y)
    if (!best || Math.abs(gap) < best.d) best = { p: target, rot: r, d: Math.abs(gap) }
  }
  return best
}

function Label({ p, text, fs }: { p: Vec2; text: string; fs: (n: number) => number }) {
  const w = fs(text.length * 6.6 + 10)
  return (
    <g>
      <rect x={p.x - w / 2} y={p.y - fs(9)} width={w} height={fs(17)} rx={fs(4)} fill="var(--label-bg)" />
      <text x={p.x} y={p.y + fs(3.5)} fontSize={fs(11)} textAnchor="middle" fill="var(--label-fg)" fontWeight={600}>{text}</text>
    </g>
  )
}

function WallDim({ level, w, fs }: { level: Level; w: Level['walls'][string]; fs: (n: number) => number }) {
  const a = level.nodes[w.a], b = level.nodes[w.b]
  const L = dist(a, b)
  if (L / fs(1) < 46) return null
  const d = norm(sub(b, a))
  const n = perpL(d)
  const m = add(mul(add(a, b), 0.5), mul(n, w.thickness / 2 + fs(9)))
  let ang = (Math.atan2(d.y, d.x) * 180) / Math.PI
  if (ang > 90 || ang < -90) ang += 180
  return (
    <text x={m.x} y={m.y} fontSize={fs(10)} textAnchor="middle" dominantBaseline="middle" transform={`rotate(${ang} ${m.x} ${m.y})`} className="dim" pointerEvents="none">
      {L.toFixed(2)}
    </text>
  )
}

function ZoneShape({ z, fill, sel, fs }: { z: Zone; fill: string; sel: boolean; fs: (n: number) => number }) {
  return (
    <g>
      {z.kind === 'piscina' && <rect x={z.x - 0.3} y={z.y - 0.3} width={z.w + 0.6} height={z.d + 0.6} fill="#d8d2c4" />}
      <rect x={z.x} y={z.y} width={z.w} height={z.d} fill={z.kind === 'piscina' ? '#5fc0e8' : fill} stroke={sel ? 'var(--accent)' : 'rgba(0,0,0,.25)'} strokeWidth={fs(sel ? 3 : 1)} />
      {z.kind === 'piscina' && <rect x={z.x} y={z.y} width={z.w} height={z.d} fill={fill} opacity={0.35} />}
      <text x={z.x + z.w / 2} y={z.y + z.d / 2} fontSize={fs(11)} textAnchor="middle" className="room-area" pointerEvents="none">{ZONE_TYPES[z.kind].label} · {(z.w * z.d).toFixed(1)} m²</text>
    </g>
  )
}

function ItemShape({ it, sel, fs }: { it: Item; sel: boolean; fs: (n: number) => number }) {
  const img = topView(it)
  const deg = (it.rot * 180) / Math.PI
  const hanging = it.elev > 1.5
  return (
    <g transform={`translate(${it.x} ${it.y}) rotate(${deg})`} opacity={hanging ? 0.75 : 1}>
      {img ? (
        <image href={img} x={-it.w / 2} y={-it.d / 2} width={it.w} height={it.d} preserveAspectRatio="none" />
      ) : (
        <rect x={-it.w / 2} y={-it.d / 2} width={it.w} height={it.d} fill="var(--item)" stroke="var(--item-stroke)" strokeWidth={fs(1)} />
      )}
      {sel && <rect x={-it.w / 2} y={-it.d / 2} width={it.w} height={it.d} fill="none" stroke="var(--accent)" strokeWidth={fs(2)} strokeDasharray={`${fs(5)} ${fs(3)}`} />}
    </g>
  )
}

function OpeningShape({ level, o, sel, fs }: { level: Level; o: Opening; sel: boolean; fs: (n: number) => number }) {
  const w = level.walls[o.wall]
  if (!w) return null
  const a = level.nodes[w.a], b = level.nodes[w.b]
  const d = norm(sub(b, a))
  const c = add(a, mul(d, o.t))
  const ang = (Math.atan2(d.y, d.x) * 180) / Math.PI
  const T = w.thickness
  const W = o.width
  const stroke = sel ? 'var(--accent)' : 'var(--opening)'
  const sw = fs(1.5)
  const side = o.flip ? -1 : 1 // hacia dónde abre (lado derecho = +y local)
  let symbol: JSX.Element | null = null
  if (o.kind === 'puerta' || o.kind === 'puerta-doble') {
    const leaves = o.kind === 'puerta-doble' ? [[-W / 2, W / 2, 1], [W / 2, W / 2, -1]] : [[o.hingeRight ? W / 2 : -W / 2, W, o.hingeRight ? -1 : 1]]
    symbol = (
      <>
        {leaves.map(([hx, lw, dir], i) => {
          const y0 = (side * T) / 2
          const tipX = hx, tipY = y0 + side * lw
          const endX = hx + dir * lw
          return (
            <g key={i}>
              <line x1={hx} y1={y0} x2={tipX} y2={tipY} stroke={stroke} strokeWidth={fs(2.5)} />
              <path d={`M ${tipX} ${tipY} A ${lw} ${lw} 0 0 ${(dir > 0) === (side > 0) ? 0 : 1} ${endX} ${y0}`} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={`${fs(3)} ${fs(2)}`} />
            </g>
          )
        })}
      </>
    )
  } else if (o.kind === 'ventana' || o.kind === 'ventanal') {
    symbol = (
      <>
        <line x1={-W / 2} x2={W / 2} y1={-T / 6} y2={-T / 6} stroke={stroke} strokeWidth={sw} />
        <line x1={-W / 2} x2={W / 2} y1={T / 6} y2={T / 6} stroke={stroke} strokeWidth={sw} />
      </>
    )
  } else if (o.kind === 'corrediza') {
    symbol = (
      <>
        <line x1={-W / 2} x2={W * 0.05} y1={-T / 6} y2={-T / 6} stroke={stroke} strokeWidth={fs(2.5)} />
        <line x1={-W * 0.05} x2={W / 2} y1={T / 6} y2={T / 6} stroke={stroke} strokeWidth={fs(2.5)} />
      </>
    )
  } else if (o.kind === 'garaje') {
    symbol = <line x1={-W / 2} x2={W / 2} y1={0} y2={0} stroke={stroke} strokeWidth={sw} strokeDasharray={`${fs(6)} ${fs(4)}`} />
  }
  return (
    <g transform={`translate(${c.x} ${c.y}) rotate(${ang})`}>
      <rect x={-W / 2} y={-T / 2 - 0.005} width={W} height={T + 0.01} fill={o.kind === 'arco' ? 'var(--plan-floor-gap)' : 'var(--opening-bg)'} stroke={stroke} strokeWidth={sel ? fs(2) : fs(0.8)} />
      {symbol}
    </g>
  )
}

function Compass({ north }: { north: number }) {
  return (
    <g transform={`translate(34 34) rotate(${north})`} pointerEvents="none" className="compass">
      <circle r={20} fill="var(--panel)" stroke="var(--border)" />
      <path d="M 0 -15 L 6 4 L 0 0 L -6 4 Z" fill="var(--accent)" />
      <text y={14} fontSize={9} textAnchor="middle" fill="var(--fg)">N</text>
    </g>
  )
}

function ToolHint() {
  const tool = useStore((s) => s.tool)
  const msg =
    tool.kind === 'wall' ? 'Clic para ir marcando las esquinas de la pared · escribe un número + Enter para una medida exacta · doble clic o Esc para terminar · Shift = libre'
      : tool.kind === 'room' ? 'Arrastra para dibujar la habitación (como un rectángulo). Las paredes y el piso se crean solos.'
        : tool.kind === 'zone' ? 'Arrastra para dibujar la zona exterior'
          : tool.kind === 'opening' ? 'Haz clic sobre una pared para colocarla'
            : tool.kind === 'measure' ? 'Arrastra para medir una distancia'
              : ''
  return <div className="tool-hint">{msg}</div>
}

// evitar advertencia de import no usado
void ensureNode
