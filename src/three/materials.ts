import * as THREE from 'three'
import { FINISH_ROUGH, MAT_BY_ID } from '../catalog/materials'
import type { Surface } from '../model/types'

export type Quality = 'bajo' | 'medio' | 'alto' | 'ultra'

const loader = new THREE.TextureLoader()
const baseTex: Record<string, THREE.Texture> = {}
const sizedTex: Record<string, THREE.Texture> = {}
const matCache: Record<string, THREE.Material> = {}
let pending = 0
let waiters: (() => void)[] = []
let quality: Quality = 'alto'
let anisotropy = 8
const listeners = new Set<() => void>()

export function onTextureLoaded(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function setMaterialQuality(q: Quality, maxAniso: number) {
  if (q === quality && anisotropy === maxAniso) return
  quality = q
  anisotropy = q === 'bajo' ? 1 : q === 'medio' ? Math.min(4, maxAniso) : maxAniso
  for (const k in matCache) matCache[k].dispose()
  for (const k in matCache) delete matCache[k]
  for (const k in sizedTex) sizedTex[k].anisotropy = anisotropy
}

export function whenTexturesLoaded(): Promise<void> {
  if (pending === 0) return Promise.resolve()
  return new Promise((r) => waiters.push(r))
}

function loadBase(name: string, srgb: boolean) {
  if (baseTex[name]) return baseTex[name]
  pending++
  const t = loader.load(
    `/textures/${name}.webp`,
    () => {
      pending--
      listeners.forEach((l) => l())
      if (pending === 0) { waiters.forEach((w) => w()); waiters = [] }
    },
    undefined,
    () => {
      pending--
      if (pending === 0) { waiters.forEach((w) => w()); waiters = [] }
    },
  )
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  baseTex[name] = t
  return t
}

function tex(name: string, size: number, srgb: boolean) {
  const key = `${name}@${size}`
  if (sizedTex[key]) return sizedTex[key]
  const b = loadBase(name, srgb)
  // textura que comparte la imagen con la base (sin copy(), que marcaría needsUpdate sin imagen)
  const t = new THREE.Texture()
  t.source = b.source
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = b.colorSpace
  t.repeat.set(1 / size, 1 / size)
  t.anisotropy = anisotropy
  if (!b.image) {
    const off = onTextureLoaded(() => {
      if (b.image) { t.needsUpdate = true; off() }
    })
  } else t.needsUpdate = true
  sizedTex[key] = t
  return t
}

export function surfaceKey(s: Surface) {
  return `${s.material}|${s.color ?? ''}|${s.finish ?? ''}`
}

export function getMaterial(s: Surface | undefined): THREE.Material {
  s = s ?? { material: 'color' }
  const key = surfaceKey(s) + '|' + quality
  if (matCache[key]) return matCache[key]
  const def = MAT_BY_ID[s.material] ?? MAT_BY_ID['color']
  const color = new THREE.Color(s.color && def.tintable ? s.color : def.tint ?? '#ffffff')
  let rough = def.rough ?? 0.8
  if (s.finish && def.tintable) rough = Math.min(rough, FINISH_ROUGH[s.finish])
  if (s.finish === 'brillante') rough = 0.18
  const params: THREE.MeshStandardMaterialParameters = {
    color,
    roughness: rough,
    metalness: def.metal ?? 0,
  }
  if (def.tex) {
    if (!def.colorOnly) params.map = tex(`${def.tex}_diff`, def.size, true)
    if (quality !== 'bajo') {
      params.normalMap = tex(`${def.tex}_nor`, def.size, false)
      const n = def.normal ?? 1
      params.normalScale = new THREE.Vector2(n, n)
      if (!def.rough) {
        params.roughnessMap = tex(`${def.tex}_rough`, def.size, false)
        params.roughness = 1
      }
    }
  }
  if (def.opacity !== undefined) {
    params.transparent = true
    params.opacity = def.opacity
    params.depthWrite = def.opacity > 0.6
  }
  if (def.emissive) {
    params.emissive = new THREE.Color(def.emissive)
    params.emissiveIntensity = 1.5
  }
  let m: THREE.Material
  if (s.material === 'vidrio' && (quality === 'alto' || quality === 'ultra')) {
    m = new THREE.MeshPhysicalMaterial({ ...params, envMapIntensity: 1.2, clearcoat: 0.3 })
  } else if (s.material === 'carroceria' || s.material === 'laca-brillante') {
    m = new THREE.MeshPhysicalMaterial({ ...params, clearcoat: 1, clearcoatRoughness: 0.08 })
  } else {
    m = new THREE.MeshStandardMaterial(params)
  }
  if (def.opacity !== undefined) m.side = THREE.DoubleSide
  matCache[key] = m
  return m
}

/** Material plano para resaltar selección */
export const highlightMat = new THREE.MeshBasicMaterial({ color: '#ff8a3d', transparent: true, opacity: 0.25, depthWrite: false })
