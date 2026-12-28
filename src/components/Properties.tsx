import { useEffect, useState } from 'react'
import { useStore, useLevel } from '../model/store'
import { CATALOG_BY_ID, STYLE_LABEL } from '../catalog/furniture'
import { REGION_INFO, type MatCat } from '../catalog/materials'
import { deleteWall, OPENING_TYPES, ROOM_TYPES, ZONE_TYPES, roomWallSides } from '../model/ops'
import { dist, norm, sub, polygonArea, fmtM2 } from '../model/geometry'
import type { OpeningKind, Region, RoomType, Surface, ZoneKind } from '../model/types'
import MaterialPicker from './MaterialPicker'
import { catalogThumb, onThumb } from '../three/thumbs'
import { computeBudget, money } from '../model/budget'
import { deleteSelection, duplicateItem } from './Editor2D'

const WALL_CATS: MatCat[] = ['pintura', 'pared', 'azulejo', 'madera']
const FLOOR_CATS: MatCat[] = ['piso-madera', 'piso-ceramica', 'piso-piedra', 'exterior']
const ZONE_CATS: MatCat[] = ['cesped', 'exterior', 'piso-piedra', 'piso-ceramica']

export function Num({ label, value, onCommit, unit = 'm', step = 0.05, min, max, digits = 2 }: { label: string; value: number; onCommit: (v: number) => void; unit?: string; step?: number; min?: number; max?: number; digits?: number }) {
  const [txt, setTxt] = useState(value.toFixed(digits))
  useEffect(() => setTxt(value.toFixed(digits)), [value, digits])
  const commit = () => {
    let v = parseFloat(txt.replace(',', '.'))
    if (isNaN(v)) { setTxt(value.toFixed(digits)); return }
    if (min !== undefined) v = Math.max(min, v)
    if (max !== undefined) v = Math.min(max, v)
    if (Math.abs(v - value) > 1e-6) onCommit(v)
    else setTxt(value.toFixed(digits))
  }
  return (
    <label className="num">
      <span>{label}</span>
      <div className="num-box">
        <button onClick={() => onCommit(Math.max(min ?? -1e9, +(value - step).toFixed(4)))}>−</button>
        <input value={txt} inputMode="decimal" onChange={(e) => setTxt(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
        <em>{unit}</em>
        <button onClick={() => onCommit(Math.min(max ?? 1e9, +(value + step).toFixed(4)))}>+</button>
      </div>
    </label>
  )
}

function Chips<T extends string>({ options, value, onChange, label }: { options: T[]; value: T; onChange: (v: T) => void; label?: (v: T) => string }) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o} className={'chip' + (o === value ? ' on' : '')} onClick={() => onChange(o)}>{label ? label(o) : o}</button>
      ))}
    </div>
  )
}

export default function Properties() {
  const sel = useStore((s) => s.selection)
  const level = useLevel()
  const project = useStore((s) => s.project)
  const { mutate, mutateLevel, select } = useStore.getState()
  const [, force] = useState(0)
  useEffect(() => onThumb(() => force((x) => x + 1)), [])

  if (!sel) return <ProjectPanel />

  if (sel.kind === 'item') {
    const it = level.items[sel.id]
    if (!it) return null
    const c = CATALOG_BY_ID[it.type]
    const up = (f: (i: typeof it) => void) => mutateLevel((l) => f(l.items[sel.id]))
    const thumb = catalogThumb(it.type, it.style)
    return (
      <div className="props">
        <div className="props-title">
          {thumb && <img src={thumb} alt="" className="props-thumb" />}
          <div>
            <h3>{c?.name}</h3>
            <small>{STYLE_LABEL[it.style] ?? it.style} · {money(c?.price[project.region] ?? 0, project.region)}</small>
          </div>
        </div>
        {c && c.styles.length > 1 && (
          <>
            <div className="sub-title">Estilo</div>
            <Chips options={c.styles} value={it.style} label={(s) => STYLE_LABEL[s] ?? s} onChange={(s) => up((i) => { i.style = s; i.mats = { ...c.defaults(s) } })} />
          </>
        )}
        <div className="sub-title">Medidas</div>
        <div className="grid2">
          <Num label="Ancho" value={it.w} min={0.05} onCommit={(v) => up((i) => { i.w = v })} />
          <Num label="Fondo" value={it.d} min={0.02} onCommit={(v) => up((i) => { i.d = v })} />
          <Num label="Alto" value={it.h} min={0.01} onCommit={(v) => up((i) => { i.h = v })} />
          <Num label="Elevación" value={it.elev} min={0} onCommit={(v) => up((i) => { i.elev = v })} />
        </div>
        <div className="row">
          <Num label="Rotación" value={((it.rot * 180) / Math.PI) % 360} unit="°" step={15} digits={0} onCommit={(v) => up((i) => { i.rot = (v * Math.PI) / 180 })} />
          <button className="btn" onClick={() => up((i) => { i.rot -= Math.PI / 2 })}>⟲ 90°</button>
          <button className="btn" onClick={() => up((i) => { i.rot += Math.PI / 2 })}>⟳ 90°</button>
        </div>
        {c && Object.keys(c.slots).length > 0 && <div className="sub-title">Materiales y colores</div>}
        {c && Object.entries(c.slots).map(([slot, def]) => (
          <MaterialPicker key={slot + it.id} label={def.label} value={it.mats[slot] ?? c.defaults(it.style)[slot]} cats={def.cats as MatCat[]} onChange={(s) => up((i) => { i.mats[slot] = s })} />
        ))}
        <div className="row actions">
          <button className="btn" onClick={() => duplicateItem(it.id)}>⧉ Duplicar</button>
          <button className="btn danger" onClick={() => { mutateLevel((l) => { delete l.items[sel.id] }); select(null) }}>🗑 Eliminar</button>
        </div>
        <p className="hint">Arrastra las esquinas en el plano para cambiar el tamaño. Tecla R = girar 90°. Se pega solo a la pared más cercana (Shift para moverlo libre).</p>
      </div>
    )
  }

  if (sel.kind === 'wall') {
    const w = level.walls[sel.id]
    if (!w) return null
    const a = level.nodes[w.a], b = level.nodes[w.b]
    const L = dist(a, b)
    const up = (f: (x: typeof w) => void, structural = false) => mutateLevel((l) => f(l.walls[sel.id]), { structural })
    return (
      <div className="props">
        <h3>🧱 Pared</h3>
        <div className="grid2">
          <Num label="Largo" value={L} min={0.1} onCommit={(v) => mutateLevel((l) => {
            const d = norm(sub(b, a))
            l.nodes[w.b].x = a.x + d.x * v; l.nodes[w.b].y = a.y + d.y * v
          })} />
          <Num label="Espesor" value={w.thickness} min={0.05} max={0.6} step={0.01} onCommit={(v) => up((x) => { x.thickness = v })} />
          <Num label="Altura" value={w.height ?? level.height} min={0.3} max={12} onCommit={(v) => up((x) => { x.height = v })} />
        </div>
        <p className="hint">Tip: una pared baja (0.9–1.2 m) sirve como muro, baranda o cerramiento del jardín.</p>
        <MaterialPicker label="Cara 1" value={w.left} cats={WALL_CATS} onChange={(s) => up((x) => { x.left = s })} />
        <MaterialPicker label="Cara 2" value={w.right} cats={WALL_CATS} onChange={(s) => up((x) => { x.right = s })} />
        <button className="btn" onClick={() => up((x) => { x.right = structuredClone(x.left) })}>Igualar cara 2 a cara 1</button>
        <div className="row actions">
          <button className="btn danger" onClick={() => { mutateLevel((l) => deleteWall(l, sel.id), { structural: true }); select(null) }}>🗑 Eliminar pared</button>
        </div>
        <p className="hint">Arrastra la pared en el plano para moverla (las paredes unidas se estiran). Arrastra los círculos de los extremos para mover esquinas.</p>
      </div>
    )
  }

  if (sel.kind === 'room') {
    const r = level.rooms[sel.id]
    if (!r) return null
    const A = Math.abs(polygonArea(r.nodes.map((id) => level.nodes[id])))
    const sides = roomWallSides(level, r)
    const paint = sides[0] ? sides[0].wall[sides[0].side] : { material: 'pintura' }
    const up = (f: (x: typeof r) => void) => mutateLevel((l) => f(l.rooms[sel.id]))
    return (
      <div className="props">
        <h3>{ROOM_TYPES[r.type].icon} {r.name}</h3>
        <small>{fmtM2(A)} · {(A * level.height).toFixed(1)} m³</small>
        <label className="field"><span>Nombre</span><input value={r.name} onChange={(e) => up((x) => { x.name = e.target.value })} /></label>
        <div className="sub-title">Tipo de ambiente</div>
        <Chips options={Object.keys(ROOM_TYPES) as RoomType[]} value={r.type} label={(t) => ROOM_TYPES[t].icon + ' ' + ROOM_TYPES[t].label} onChange={(t) => up((x) => { x.type = t })} />
        <MaterialPicker label="Piso" value={r.floor} cats={FLOOR_CATS} defaultOpen onChange={(s) => up((x) => { x.floor = s })} />
        <MaterialPicker label="Paredes de este ambiente (por dentro)" value={paint} cats={WALL_CATS} onChange={(s) => mutateLevel((l) => {
          for (const sd of roomWallSides(l, l.rooms[sel.id])) l.walls[sd.wall.id][sd.side] = structuredClone(s)
        })} />
        <div className="row actions">
          <button className="btn danger" onClick={() => deleteSelection()}>🗑 Eliminar ambiente</button>
        </div>
        <p className="hint">Selecciónalo y arrástralo para moverlo. Arrastra sus lados (cuadrados naranjas) o esquinas para cambiar el tamaño.</p>
      </div>
    )
  }

  if (sel.kind === 'opening') {
    const o = level.openings[sel.id]
    if (!o) return null
    const def = OPENING_TYPES[o.kind]
    const up = (f: (x: typeof o) => void) => mutateLevel((l) => f(l.openings[sel.id]))
    return (
      <div className="props">
        <h3>{def.icon} {def.label}</h3>
        <div className="sub-title">Tipo</div>
        <Chips options={Object.keys(OPENING_TYPES) as OpeningKind[]} value={o.kind} label={(k) => OPENING_TYPES[k].label} onChange={(k) => up((x) => {
          const d = OPENING_TYPES[k]
          Object.assign(x, { kind: k, style: d.styles[0], width: d.width, height: d.height, sill: d.sill })
        })} />
        <div className="sub-title">Estilo</div>
        <Chips options={def.styles} value={o.style} onChange={(s) => up((x) => { x.style = s })} label={(s) => s[0].toUpperCase() + s.slice(1)} />
        <div className="grid2">
          <Num label="Ancho" value={o.width} min={0.3} onCommit={(v) => up((x) => { x.width = v })} />
          <Num label="Alto" value={o.height} min={0.3} onCommit={(v) => up((x) => { x.height = v })} />
          <Num label="Antepecho" value={o.sill} min={0} onCommit={(v) => up((x) => { x.sill = v })} />
        </div>
        {(o.kind === 'puerta' || o.kind === 'puerta-doble') && (
          <div className="row">
            <button className="btn" onClick={() => up((x) => { x.flip = !x.flip })}>⇅ Abrir hacia el otro lado</button>
            {o.kind === 'puerta' && <button className="btn" onClick={() => up((x) => { x.hingeRight = !x.hingeRight })}>⇆ Cambiar bisagra</button>}
          </div>
        )}
        <MaterialPicker label="Marco / hoja" value={o.frame} cats={['madera', 'metal']} onChange={(s) => up((x) => { x.frame = s })} />
        <div className="row actions">
          <button className="btn danger" onClick={() => { mutateLevel((l) => { delete l.openings[sel.id] }); select(null) }}>🗑 Eliminar</button>
        </div>
        <p className="hint">Arrástrala por la pared para moverla. Arrastra sus extremos para hacerla más ancha.</p>
      </div>
    )
  }

  if (sel.kind === 'zone') {
    const z = project.zones[sel.id]
    if (!z) return null
    const up = (f: (x: typeof z) => void) => mutate((p) => f(p.zones[sel.id]))
    return (
      <div className="props">
        <h3>{ZONE_TYPES[z.kind].icon} {ZONE_TYPES[z.kind].label}</h3>
        <small>{fmtM2(z.w * z.d)}{z.kind === 'piscina' ? ` · ${(z.w * z.d * z.depth).toFixed(1)} m³ de agua (${Math.round(z.w * z.d * z.depth * 1000).toLocaleString('es-EC')} litros)` : ''}</small>
        <Chips options={Object.keys(ZONE_TYPES) as ZoneKind[]} value={z.kind} label={(k) => ZONE_TYPES[k].icon + ' ' + ZONE_TYPES[k].label} onChange={(k) => up((x) => { x.kind = k; x.surface = structuredClone(ZONE_TYPES[k].surface); x.depth = k === 'piscina' ? 1.5 : 0 })} />
        <div className="grid2">
          <Num label="Ancho" value={z.w} min={0.3} onCommit={(v) => up((x) => { x.w = v })} />
          <Num label="Largo" value={z.d} min={0.3} onCommit={(v) => up((x) => { x.d = v })} />
          {z.kind === 'piscina' && <Num label="Profundidad" value={z.depth} min={0.3} max={3} onCommit={(v) => up((x) => { x.depth = v })} />}
        </div>
        <MaterialPicker label="Superficie" value={z.surface} cats={ZONE_CATS} onChange={(s) => up((x) => { x.surface = s })} />
        <div className="row actions">
          <button className="btn danger" onClick={() => { mutate((p) => { delete p.zones[sel.id] }); select(null) }}>🗑 Eliminar</button>
        </div>
      </div>
    )
  }

  if (sel.kind === 'lot') {
    const lot = project.lot
    const up = (f: (x: typeof lot) => void) => mutate((p) => f(p.lot))
    return (
      <div className="props">
        <h3>🌳 Terreno</h3>
        <small>{(lot.w * lot.d).toFixed(0)} m²</small>
        <div className="grid2">
          <Num label="Frente" value={lot.w} min={3} onCommit={(v) => up((x) => { x.w = v })} />
          <Num label="Fondo" value={lot.d} min={3} onCommit={(v) => up((x) => { x.d = v })} />
        </div>
        <Num label="Orientación del norte" value={project.north} unit="°" step={15} digits={0} onCommit={(v) => mutate((p) => { p.north = ((v % 360) + 360) % 360 })} />
        <MaterialPicker label="Suelo del terreno" value={lot.ground} cats={ZONE_CATS} onChange={(s) => up((x) => { x.ground = s })} />
        <p className="hint">Arrastra las esquinas o lados del terreno en el plano para cambiar su tamaño.</p>
      </div>
    )
  }

  if (sel.kind === 'node') return <div className="props"><h3>Esquina</h3><p className="hint">Arrástrala para mover. Suéltala sobre otra esquina para unirlas. Supr = eliminar.</p></div>
  return null
}

function ProjectPanel() {
  const project = useStore((s) => s.project)
  const level = useLevel()
  const { mutate } = useStore.getState()
  const b = computeBudget(project)
  const rooms = Object.values(level.rooms)
  return (
    <div className="props">
      <h3>🏡 {project.name}</h3>
      <label className="field"><span>Nombre del proyecto</span><input value={project.name} onChange={(e) => mutate((p) => { p.name = e.target.value })} /></label>
      <div className="sub-title">¿Dónde la construirían?</div>
      <Chips options={['gye', 'cue', 'nor'] as Region[]} value={project.region} label={(r) => REGION_INFO[r].name} onChange={(r) => mutate((p) => { p.region = r })} />
      <Num label="Altura de piso a techo" value={level.height} min={2.2} max={6} onCommit={(v) => mutate((p) => { p.levels.forEach((l) => { if (l.id === level.id) l.height = v }) })} />
      <div className="stats">
        <div><b>{fmtM2(b.builtArea)}</b><span>construidos</span></div>
        <div><b>{rooms.length}</b><span>ambientes</span></div>
        <div><b>{Object.keys(level.items).length}</b><span>objetos</span></div>
      </div>
      <div className="sub-title">Presupuesto estimado ({b.info.currency})</div>
      <table className="budget">
        <tbody>
          <tr><td>Pisos (+8% desperdicio)</td><td>{money(b.lines.pisos, project.region)}</td></tr>
          <tr><td>Pintura y revestimientos</td><td>{money(b.lines.paredes, project.region)}</td></tr>
          <tr><td>Exteriores y piscina</td><td>{money(b.lines.exteriores, project.region)}</td></tr>
          <tr><td>Muebles y electrodomésticos</td><td>{money(b.lines.muebles, project.region)}</td></tr>
          <tr className="total"><td>Total</td><td>{money(b.total, project.region)}</td></tr>
        </tbody>
      </table>
      <p className="hint">Valores referenciales solo de materiales y muebles (sin mano de obra ni estructura). Sirven para comparar opciones.</p>
      <div className="sub-title">Ambientes</div>
      <ul className="room-list">
        {rooms.map((r) => (
          <li key={r.id} onClick={() => useStore.getState().select({ kind: 'room', id: r.id })}>
            {ROOM_TYPES[r.type].icon} {r.name} <span>{fmtM2(Math.abs(polygonArea(r.nodes.map((id) => level.nodes[id]))))}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export type { Surface }
