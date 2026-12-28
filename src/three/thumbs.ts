import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { CATALOG_BY_ID } from '../catalog/furniture'
import type { Item } from '../model/types'
import { getMaterial, whenTexturesLoaded } from './materials'
import { disposeObject } from './prims'

// Renderizador fuera de pantalla para miniaturas (vista superior para el plano y vista 3/4 para el catálogo)
let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene
const cache = new Map<string, string>()
const queue: { key: string; job: () => string }[] = []
const queued = new Set<string>()
let running = false
const listeners = new Set<() => void>()
export let thumbVersion = 0

export function onThumb(cb: () => void) {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}

function init() {
  if (renderer) return
  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.setPixelRatio(1)
  scene = new THREE.Scene()
  const pm = new THREE.PMREMGenerator(renderer)
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
  const sun = new THREE.DirectionalLight('#ffffff', 1.6)
  sun.position.set(3, 8, 5)
  scene.add(sun)
  scene.add(new THREE.AmbientLight('#ffffff', 0.4))
}

async function pump() {
  if (running) return
  running = true
  while (queue.length) {
    await whenTexturesLoaded()
    await new Promise((r) => setTimeout(r, 0))
    const { key, job } = queue.shift()!
    try { cache.set(key, job()) } catch (e) { console.warn('miniatura', e) }
    queued.delete(key)
    thumbVersion++
    listeners.forEach((l) => l())
  }
  running = false
}

function render(obj: THREE.Object3D, cam: THREE.Camera, w: number, h: number) {
  init()
  renderer!.setSize(w, h, false)
  scene.add(obj)
  renderer!.render(scene, cam)
  scene.remove(obj)
  disposeObject(obj)
  return renderer!.domElement.toDataURL('image/png')
}

function buildItem(type: string, style: string, w: number, d: number, h: number, mats: Item['mats'], seed: string) {
  const c = CATALOG_BY_ID[type]
  return c.build({ w, d, h, style, seed, m: (slot) => getMaterial(mats[slot] ?? c.defaults(style)[slot]) })
}

/** Vista desde arriba del mueble (para el plano 2D) */
export function topView(it: Item): string | null {
  const key = 'top|' + JSON.stringify([it.type, it.style, it.w, it.d, it.h, it.mats, it.type === 'arbol' || it.type === 'planta' || it.type === 'estanteria' || it.type === 'cuadro' ? it.id : ''])
  const hit = cache.get(key)
  if (hit) return hit
  if (!queued.has(key) && CATALOG_BY_ID[it.type]) {
    queued.add(key)
    queue.push({
      key,
      job: () => {
        const obj = buildItem(it.type, it.style, it.w, it.d, it.h, it.mats, it.id)
        const cam = new THREE.OrthographicCamera(-it.w / 2, it.w / 2, it.d / 2, -it.d / 2, 0.01, 50)
        cam.position.set(0, 20, 0)
        cam.up.set(0, 0, -1)
        cam.lookAt(0, 0, 0)
        const ppm = 110 // píxeles por metro
        const W = Math.max(16, Math.min(512, Math.round(it.w * ppm))), H = Math.max(16, Math.min(512, Math.round(it.d * ppm)))
        return render(obj, cam, W, H)
      },
    })
    pump()
  }
  return null
}

/** Miniatura del catálogo en perspectiva */
export function catalogThumb(type: string, style: string): string | null {
  const key = 'cat|' + type + '|' + style
  const hit = cache.get(key)
  if (hit) return hit
  const c = CATALOG_BY_ID[type]
  if (!queued.has(key) && c) {
    queued.add(key)
    queue.push({
      key,
      job: () => {
        const obj = buildItem(type, style, c.w, c.d, c.h, c.defaults(style), type)
        const box = new THREE.Box3().setFromObject(obj)
        const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3())
        const R = size.length() / 2
        const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100)
        const dir = new THREE.Vector3(0.75, 0.6, 1).normalize()
        cam.position.copy(center).addScaledVector(dir, R / Math.sin((15 * Math.PI) / 180) * 1.0)
        cam.lookAt(center)
        return render(obj, cam, 160, 160)
      },
    })
    pump()
  }
  return null
}
