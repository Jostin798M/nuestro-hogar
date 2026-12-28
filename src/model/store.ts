import { create } from 'zustand'
import type { Item, Level, OpeningKind, Project, RoomType, Selection, Tool } from './types'
import { newId, syncRooms } from './ops'
import { templateHouse } from './templates'
import { CATALOG_BY_ID } from '../catalog/furniture'
import type { Quality } from '../three/materials'

export type ViewMode = '2d' | '3d' | 'split'
export type WallView = 'completas' | 'bajas'

interface State {
  project: Project
  levelIdx: number
  selection: Selection
  tool: Tool
  past: Project[]
  future: Project[]
  view: ViewMode
  wallView: WallView
  quality: Quality
  hour: number
  month: number
  catalogOpen: boolean
  toast: string | null

  /** Cambia el proyecto. history=true guarda un punto para deshacer. */
  mutate: (fn: (p: Project) => void, history?: boolean) => void
  /** Cambia el nivel activo; structural=true recalcula habitaciones */
  mutateLevel: (fn: (l: Level) => void, opts?: { history?: boolean; structural?: boolean; hint?: { rect: [number, number, number, number]; type: RoomType } }) => void
  checkpoint: () => void
  undo: () => void
  redo: () => void
  select: (s: Selection) => void
  setTool: (t: Tool) => void
  setView: (v: ViewMode) => void
  set: (p: Partial<State>) => void
  addItem: (type: string, at: { x: number; y: number }, style?: string) => void
  loadProject: (p: Project) => void
  showToast: (msg: string) => void
}

const KEY = 'nuestro-hogar:proyecto'
const PREFS = 'nuestro-hogar:prefs'

function loadSaved(): Project | null {
  try {
    const s = localStorage.getItem(KEY)
    if (!s) return null
    const p = JSON.parse(s) as Project
    if (p.version !== 1 || !Array.isArray(p.levels)) return null
    return p
  } catch {
    return null
  }
}
function loadPrefs(): Partial<State> {
  try {
    return JSON.parse(localStorage.getItem(PREFS) || '{}')
  } catch {
    return {}
  }
}

const MAX_HISTORY = 80

export const useStore = create<State>((set, get) => ({
  project: loadSaved() ?? templateHouse(),
  levelIdx: 0,
  selection: null,
  tool: { kind: 'select' },
  past: [],
  future: [],
  view: window.innerWidth < 800 ? '3d' : 'split',
  wallView: 'completas',
  quality: 'alto',
  hour: 15,
  month: 6,
  catalogOpen: false,
  toast: null,
  ...loadPrefs(),

  mutate: (fn, history = true) => {
    const cur = get().project
    const next = structuredClone(cur)
    fn(next)
    if (history) set({ past: [...get().past.slice(-MAX_HISTORY), cur], future: [] })
    set({ project: next })
  },
  mutateLevel: (fn, opts = {}) => {
    const { history = true, structural = false, hint } = opts
    get().mutate((p) => {
      const lvl = p.levels[get().levelIdx]
      const before = structural ? structuredClone(lvl) : undefined
      fn(lvl)
      if (structural) syncRooms(lvl, hint ?? null, before)
    }, history)
  },
  checkpoint: () => set({ past: [...get().past.slice(-MAX_HISTORY), get().project], future: [] }),
  undo: () => {
    const { past, project, future } = get()
    if (!past.length) return
    set({ project: past[past.length - 1], past: past.slice(0, -1), future: [project, ...future], selection: null })
  },
  redo: () => {
    const { past, project, future } = get()
    if (!future.length) return
    set({ project: future[0], future: future.slice(1), past: [...past, project], selection: null })
  },
  select: (s) => set({ selection: s }),
  setTool: (t) => set({ tool: t }),
  setView: (v) => set({ view: v }),
  set: (p) => set(p as State),
  addItem: (type, at, style) => {
    const c = CATALOG_BY_ID[type]
    if (!c) return
    const st = style ?? c.styles[0]
    const it: Item = {
      id: newId(), type, style: st, x: at.x, y: at.y, rot: 0, w: c.w, d: c.d, h: c.h, elev: c.elev ?? 0,
      mats: c.defaults(st),
    }
    get().mutateLevel((l) => { l.items[it.id] = it })
    set({ selection: { kind: 'item', id: it.id }, tool: { kind: 'select' } })
  },
  loadProject: (p) => set({ project: p, past: [...get().past, get().project], future: [], selection: null, levelIdx: 0 }),
  showToast: (msg) => {
    set({ toast: msg })
    setTimeout(() => { if (get().toast === msg) set({ toast: null }) }, 2600)
  },
}))

// Autoguardado
let t: ReturnType<typeof setTimeout> | undefined
useStore.subscribe((s, prev) => {
  if (s.project !== prev.project) {
    clearTimeout(t)
    t = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(s.project)) } catch { /* sin espacio */ }
    }, 400)
  }
  if (s.quality !== prev.quality || s.wallView !== prev.wallView || s.view !== prev.view) {
    try { localStorage.setItem(PREFS, JSON.stringify({ quality: s.quality, wallView: s.wallView, view: s.view })) } catch { /* */ }
  }
})

export const useLevel = () => useStore((s) => s.project.levels[s.levelIdx])

export type { OpeningKind }
