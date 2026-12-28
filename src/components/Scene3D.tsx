import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber'
import { Environment, OrbitControls } from '@react-three/drei'
import { EffectComposer, N8AO, SMAA } from '@react-three/postprocessing'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStore, useLevel } from '../model/store'
import type { Item, Level, Opening, Project, Room, Selection, Zone } from '../model/types'
import { computeWallOutlines, norm, sub } from '../model/geometry'
import { buildWallGeometry } from '../three/buildWalls'
import { buildOpening } from '../three/openings'
import { getMaterial, setMaterialQuality, type Quality } from '../three/materials'
import { CATALOG_BY_ID } from '../catalog/furniture'
import { disposeObject } from '../three/prims'
import { sunDirection } from '../three/sun'
import Grass from '../three/Grass'

const CAP_MAT = new THREE.MeshStandardMaterial({ color: '#6b6966', roughness: 0.9 })
const SEL_MAT = new THREE.MeshBasicMaterial({ color: '#ff7a2f', transparent: true, opacity: 0.18, depthWrite: false, depthTest: false })

function onSelect(sel: Selection) {
  return (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4) return
    e.stopPropagation()
    useStore.getState().select(sel)
    useStore.getState().setTool({ kind: 'select' })
  }
}

// ---------- Paredes ----------
function Walls({ level }: { level: Level }) {
  const wallView = useStore((s) => s.wallView)
  const sel = useStore((s) => s.selection)
  const wkey = JSON.stringify([level.walls, level.nodes, level.openings, level.height, wallView])
  const data = useMemo(() => {
    const outlines = computeWallOutlines(level)
    const deg: Record<string, number> = {}
    for (const w of Object.values(level.walls)) { deg[w.a] = (deg[w.a] || 0) + 1; deg[w.b] = (deg[w.b] || 0) + 1 }
    return Object.values(level.walls).map((w) => {
      const o = outlines[w.id]
      if (!o) return null
      const ops = Object.values(level.openings).filter((op) => op.wall === w.id)
      const geo = buildWallGeometry(level, w, o, ops, wallView === 'bajas' ? 1.1 : undefined, deg[w.a] === 1, deg[w.b] === 1)
      return { w, geo }
    }).filter(Boolean) as { w: Level['walls'][string]; geo: THREE.BufferGeometry }[]
  }, [wkey])
  useEffect(() => () => data.forEach((d) => d.geo.dispose()), [data])
  return (
    <group>
      {data.map(({ w, geo }) => (
        <mesh key={w.id} geometry={geo} castShadow receiveShadow onClick={onSelect({ kind: 'wall', id: w.id })}
          material={[getMaterial(w.left), getMaterial(w.right), CAP_MAT]} />
      ))}
      {sel?.kind === 'wall' && data.find((d) => d.w.id === sel.id) && (
        <mesh geometry={data.find((d) => d.w.id === sel.id)!.geo} material={SEL_MAT} renderOrder={10} />
      )}
    </group>
  )
}

// ---------- Pisos ----------
function polyShape(pts: { x: number; y: number }[]) {
  return new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.y)))
}
function Floor({ level, room, selected }: { level: Level; room: Room; selected: boolean }) {
  const pts = room.nodes.map((id) => level.nodes[id]).filter(Boolean)
  const fkey = JSON.stringify(pts.map((p) => [p.x, p.y]))
  const geo = useMemo(() => new THREE.ShapeGeometry(polyShape(pts)), [fkey])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <group>
      <mesh geometry={geo} rotation-x={-Math.PI / 2} position-y={0.012} receiveShadow material={getMaterial(room.floor)} onClick={onSelect({ kind: 'room', id: room.id })} />
      {selected && <mesh geometry={geo} rotation-x={-Math.PI / 2} position-y={0.02} material={SEL_MAT} renderOrder={10} />}
    </group>
  )
}

// ---------- Aberturas ----------
function OpeningMesh({ level, op, selected }: { level: Level; op: Opening; selected: boolean }) {
  const w = level.walls[op.wall]
  const okey = JSON.stringify([op.kind, op.style, op.width, op.height, op.sill, op.flip, op.hingeRight, op.frame, w?.thickness])
  const obj = useMemo(() => (w ? buildOpening(op, w.thickness) : null), [okey])
  useEffect(() => () => { if (obj) disposeObject(obj) }, [obj])
  if (!w || !obj) return null
  const a = level.nodes[w.a], b = level.nodes[w.b]
  const d = norm(sub(b, a))
  const p = { x: a.x + d.x * op.t, y: a.y + d.y * op.t }
  return (
    <group position={[p.x, 0, p.y]} rotation-y={-Math.atan2(d.y, d.x)} onClick={onSelect({ kind: 'opening', id: op.id })}>
      <primitive object={obj} />
      {selected && (
        <mesh position={[0, op.sill + op.height / 2, 0]} material={SEL_MAT} renderOrder={10}>
          <boxGeometry args={[op.width + 0.04, op.height + 0.04, w.thickness + 0.06]} />
        </mesh>
      )}
    </group>
  )
}

// ---------- Muebles ----------
function ItemMesh({ item, selected }: { item: Item; selected: boolean }) {
  const c = CATALOG_BY_ID[item.type]
  const quality = useStore((s) => s.quality)
  const key = JSON.stringify([item.type, item.style, item.w, item.d, item.h, item.mats, quality])
  const obj = useMemo(() => {
    if (!c) return null
    try {
      return c.build({ w: item.w, d: item.d, h: item.h, style: item.style, seed: item.id, m: (slot) => getMaterial(item.mats[slot] ?? c.defaults(item.style)[slot]) })
    } catch (e) {
      console.error('Error construyendo', item.type, e)
      return null
    }
  }, [key])
  useEffect(() => () => { if (obj) disposeObject(obj) }, [obj])
  if (!obj) return null
  return (
    <group position={[item.x, item.elev, item.y]} rotation-y={-item.rot} onClick={onSelect({ kind: 'item', id: item.id })}>
      <primitive object={obj} />
      {selected && (
        <mesh position={[0, item.h / 2, 0]} material={SEL_MAT} renderOrder={10}>
          <boxGeometry args={[item.w + 0.04, item.h + 0.04, item.d + 0.04]} />
        </mesh>
      )}
    </group>
  )
}

// ---------- Terreno, zonas y piscinas ----------
function Ground({ project }: { project: Project }) {
  const { lot, zones } = project
  const pools = Object.values(zones).filter((z) => z.kind === 'piscina')
  const geos = useMemo(() => {
    const L = 400
    const outer = new THREE.Shape([new THREE.Vector2(-L, -L), new THREE.Vector2(L, -L), new THREE.Vector2(L, L), new THREE.Vector2(-L, L)])
    const lotPts = [{ x: lot.x, y: lot.y }, { x: lot.x + lot.w, y: lot.y }, { x: lot.x + lot.w, y: lot.y + lot.d }, { x: lot.x, y: lot.y + lot.d }]
    outer.holes.push(new THREE.Path(lotPts.map((p) => new THREE.Vector2(p.x, -p.y))))
    const lotShape = polyShape(lotPts)
    for (const z of pools) {
      lotShape.holes.push(new THREE.Path([z.x, z.x + z.w, z.x + z.w, z.x].map((x, i) => new THREE.Vector2(x, -(i < 2 ? z.y : z.y + z.d)))))
    }
    return { outer: new THREE.ShapeGeometry(outer), lot: new THREE.ShapeGeometry(lotShape) }
  }, [lot.x, lot.y, lot.w, lot.d, JSON.stringify(pools.map((p) => [p.x, p.y, p.w, p.d]))])
  useEffect(() => () => { geos.outer.dispose(); geos.lot.dispose() }, [geos])
  return (
    <group>
      <mesh geometry={geos.outer} rotation-x={-Math.PI / 2} position-y={-0.01} receiveShadow material={getMaterial({ material: 'cesped-natural' })} />
      <mesh geometry={geos.lot} rotation-x={-Math.PI / 2} position-y={0} receiveShadow material={getMaterial(lot.ground)} onClick={onSelect({ kind: 'lot' })} />
    </group>
  )
}

function ZoneMesh({ z, selected }: { z: Zone; selected: boolean }) {
  const m = getMaterial(z.surface)
  const sel = onSelect({ kind: 'zone', id: z.id })
  if (z.kind === 'piscina') {
    const D = z.depth
    const coping = getMaterial({ material: 'baldosa-patio' })
    const cw = 0.3
    return (
      <group position={[z.x + z.w / 2, 0, z.y + z.d / 2]} onClick={sel}>
        {/* paredes y fondo */}
        <mesh position={[0, -D, 0]} rotation-x={-Math.PI / 2} material={m} receiveShadow><planeGeometry args={[z.w, z.d]} /></mesh>
        <mesh position={[0, -D / 2, -z.d / 2]} material={m} receiveShadow><planeGeometry args={[z.w, D]} /></mesh>
        <mesh position={[0, -D / 2, z.d / 2]} rotation-y={Math.PI} material={m} receiveShadow><planeGeometry args={[z.w, D]} /></mesh>
        <mesh position={[-z.w / 2, -D / 2, 0]} rotation-y={Math.PI / 2} material={m} receiveShadow><planeGeometry args={[z.d, D]} /></mesh>
        <mesh position={[z.w / 2, -D / 2, 0]} rotation-y={-Math.PI / 2} material={m} receiveShadow><planeGeometry args={[z.d, D]} /></mesh>
        {/* agua */}
        <mesh position={[0, -0.15, 0]} rotation-x={-Math.PI / 2} material={getMaterial({ material: 'agua' })}><planeGeometry args={[z.w, z.d]} /></mesh>
        {/* borde */}
        <mesh position={[0, 0.02, -z.d / 2 - cw / 2]} material={coping} castShadow receiveShadow><boxGeometry args={[z.w + cw * 2, 0.04, cw]} /></mesh>
        <mesh position={[0, 0.02, z.d / 2 + cw / 2]} material={coping} castShadow receiveShadow><boxGeometry args={[z.w + cw * 2, 0.04, cw]} /></mesh>
        <mesh position={[-z.w / 2 - cw / 2, 0.02, 0]} material={coping} castShadow receiveShadow><boxGeometry args={[cw, 0.04, z.d]} /></mesh>
        <mesh position={[z.w / 2 + cw / 2, 0.02, 0]} material={coping} castShadow receiveShadow><boxGeometry args={[cw, 0.04, z.d]} /></mesh>
        {selected && <mesh position={[0, 0.06, 0]} rotation-x={-Math.PI / 2} material={SEL_MAT}><planeGeometry args={[z.w, z.d]} /></mesh>}
      </group>
    )
  }
  if (z.kind === 'jardinera') {
    return (
      <group position={[z.x + z.w / 2, 0, z.y + z.d / 2]} onClick={sel}>
        <mesh position={[0, 0.15, 0]} castShadow receiveShadow material={getMaterial({ material: 'ladrillo-visto' })}><boxGeometry args={[z.w, 0.3, z.d]} /></mesh>
        <mesh position={[0, 0.301, 0]} rotation-x={-Math.PI / 2} material={m} receiveShadow><planeGeometry args={[z.w - 0.12, z.d - 0.12]} /></mesh>
        {selected && <mesh position={[0, 0.35, 0]} rotation-x={-Math.PI / 2} material={SEL_MAT}><planeGeometry args={[z.w, z.d]} /></mesh>}
      </group>
    )
  }
  return (
    <group position={[z.x + z.w / 2, 0, z.y + z.d / 2]} onClick={sel}>
      <mesh position={[0, z.kind === 'deck' ? 0.04 : 0.006, 0]} rotation-x={-Math.PI / 2} material={m} receiveShadow>
        <planeGeometry args={[z.w, z.d]} />
      </mesh>
      {z.kind === 'deck' && <mesh position={[0, 0.02, 0]} material={getMaterial({ material: 'nogal' })}><boxGeometry args={[z.w, 0.04, z.d]} /></mesh>}
      {selected && <mesh position={[0, 0.05, 0]} rotation-x={-Math.PI / 2} material={SEL_MAT}><planeGeometry args={[z.w, z.d]} /></mesh>}
    </group>
  )
}

// ---------- Luz solar ----------
function Sun({ project, quality }: { project: Project; quality: Quality }) {
  const hour = useStore((s) => s.hour)
  const month = useStore((s) => s.month)
  const light = useRef<THREE.DirectionalLight>(null)
  const { scene } = useThree()
  const { dir, elevation } = sunDirection(project.region, month, hour, project.north)
  const lot = project.lot
  const cx = lot.x + lot.w / 2, cz = lot.y + lot.d / 2
  const R = Math.max(lot.w, lot.d) * 0.75 + 4
  const day = Math.max(0, Math.min(1, elevation / 12))
  const mapSize = quality === 'ultra' ? 4096 : quality === 'alto' ? 2048 : 1024
  useEffect(() => {
    const l = light.current
    if (!l) return
    l.target.position.set(cx, 0, cz)
    scene.add(l.target)
    l.target.updateMatrixWorld()
    const c = l.shadow.camera
    c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = 160
    c.updateProjectionMatrix()
    l.shadow.needsUpdate = true
    return () => { scene.remove(l.target) }
  }, [cx, cz, scene, mapSize, R])
  const warm = new THREE.Color('#ffb070').lerp(new THREE.Color('#fff4e2'), Math.min(1, elevation / 35))
  return (
    <>
      <directionalLight
        key={mapSize}
        ref={light}
        position={[cx + dir[0] * 60, Math.max(0.5, dir[1] * 60), cz + dir[2] * 60]}
        intensity={elevation > 0 ? 3.4 * day : 0}
        color={warm}
        castShadow={quality !== 'bajo' && elevation > 0}
        shadow-mapSize={[mapSize, mapSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <hemisphereLight args={['#dfe9f5', '#5d6b48', 0.08 + 0.12 * day]} />
    </>
  )
}

function DebugHook() {
  const three = useThree()
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __three: unknown }).__three = three }, [three])
  return null
}

function QualitySync({ quality }: { quality: Quality }) {
  const { gl } = useThree()
  useEffect(() => { setMaterialQuality(quality, gl.capabilities.getMaxAnisotropy()) }, [quality, gl])
  return null
}

function SceneContent() {
  const project = useStore((s) => s.project)
  const level = useLevel()
  const sel = useStore((s) => s.selection)
  const quality = useStore((s) => s.quality)
  const hour = useStore((s) => s.hour)
  const night = hour < 6.2 || hour > 18.6
  const lot = project.lot
  return (
    <>
      <QualitySync quality={quality} />
      <DebugHook />
      <Environment files={night ? '/hdri/night.hdr' : '/hdri/day.hdr'} background environmentIntensity={night ? 0.15 : 0.5} backgroundIntensity={night ? 0.3 : 1} />
      <Sun project={project} quality={quality} />
      <Ground project={project} />
      {(quality === 'alto' || quality === 'ultra') && <Grass project={project} density={quality === 'ultra' ? 150 : 65} />}
      {Object.values(project.zones).map((z) => <ZoneMesh key={z.id} z={z} selected={sel?.kind === 'zone' && sel.id === z.id} />)}
      <group position-y={level.elevation}>
        <Walls level={level} />
        {Object.values(level.rooms).map((r) => <Floor key={r.id} level={level} room={r} selected={sel?.kind === 'room' && sel.id === r.id} />)}
        {Object.values(level.openings).map((o) => <OpeningMesh key={o.id} level={level} op={o} selected={sel?.kind === 'opening' && sel.id === o.id} />)}
        {Object.values(level.items).map((it) => <ItemMesh key={it.id} item={it} selected={sel?.kind === 'item' && sel.id === it.id} />)}
      </group>
      <OrbitControls makeDefault target={[lot.x + lot.w / 2, 0, lot.y + lot.d / 3]} maxPolarAngle={Math.PI / 2 - 0.03} minDistance={1.5} maxDistance={120} enableDamping />
      {(quality === 'alto' || quality === 'ultra') && !location.search.includes('nofx') && (
        <EffectComposer multisampling={0} enableNormalPass={false}>
          <N8AO aoRadius={0.6} intensity={quality === 'ultra' ? 2.2 : 1.6} distanceFalloff={0.6} halfRes={quality !== 'ultra'} quality={quality === 'ultra' ? 'high' : 'medium'} />
          <SMAA />
        </EffectComposer>
      )}
    </>
  )
}

export default function Scene3D() {
  const quality = useStore((s) => s.quality)
  const lot = useStore((s) => s.project.lot)
  const dpr: [number, number] = quality === 'bajo' ? [0.75, 1] : quality === 'medio' ? [1, 1.25] : quality === 'alto' ? [1, 1.5] : [1, 2]
  return (
    <Canvas
      key={quality === 'bajo' ? 'b' : 's'}
      shadows={quality !== 'bajo' ? 'soft' : false}
      dpr={dpr}
      camera={{ position: [lot.x + lot.w / 2 + 14, 16, lot.y + lot.d + 10], fov: 45, near: 0.1, far: 900 }}
      gl={{ antialias: quality !== 'alto' && quality !== 'ultra', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0, preserveDrawingBuffer: true }}
      onPointerMissed={(e) => { if (e.type === 'click') useStore.getState().select(null) }}
    >
      <SceneContent />
    </Canvas>
  )
}
