import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// Primitivas con UV en METROS (para que las texturas tengan escala real).

function scaleBoxUV(g: THREE.BufferGeometry, w: number, h: number, d: number) {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  const groups = g.groups
  if (groups.length === 6) {
    groups.forEach((gr, i) => {
      const idx = g.index!
      const verts = new Set<number>()
      for (let k = gr.start; k < gr.start + gr.count; k++) verts.add(idx.getX(k))
      for (const vi of verts) uv.setXY(vi, uv.getX(vi) * dims[i][0], uv.getY(vi) * dims[i][1])
    })
  } else {
    const m = Math.max(w, h, d)
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * m, uv.getY(i) * m)
  }
  uv.needsUpdate = true
  g.clearGroups()
}

export function boxGeo(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(Math.max(w, 0.001), Math.max(h, 0.001), Math.max(d, 0.001))
  scaleBoxUV(g, w, h, d)
  return g
}

export function rboxGeo(w: number, h: number, d: number, r: number) {
  const rr = Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))
  const g = new RoundedBoxGeometry(Math.max(w, 0.003), Math.max(h, 0.003), Math.max(d, 0.003), 3, rr)
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  const m = Math.max(w, h, d)
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * m, uv.getY(i) * m)
  return g
}

export function mesh(g: THREE.BufferGeometry, m: THREE.Material) {
  const me = new THREE.Mesh(g, m)
  me.castShadow = true
  me.receiveShadow = true
  return me
}

/** Caja apoyada: (x, y=base, z) es el centro inferior */
export function box(parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const me = mesh(boxGeo(w, h, d), m)
  me.position.set(x, y + h / 2, z)
  parent.add(me)
  return me
}

export function rbox(parent: THREE.Object3D, w: number, h: number, d: number, r: number, m: THREE.Material, x = 0, y = 0, z = 0) {
  const me = mesh(rboxGeo(w, h, d, r), m)
  me.position.set(x, y + h / 2, z)
  parent.add(me)
  return me
}

export function cyl(parent: THREE.Object3D, rt: number, rb: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 24) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg)
  const me = mesh(g, m)
  me.position.set(x, y + h / 2, z)
  parent.add(me)
  return me
}

/** Cilindro entre dos puntos */
export function rod(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, seg = 10) {
  const L = a.distanceTo(b)
  const g = new THREE.CylinderGeometry(r, r, L, seg)
  const me = mesh(g, m)
  me.position.copy(a).add(b).multiplyScalar(0.5)
  me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
  parent.add(me)
  return me
}

export function sphere(parent: THREE.Object3D, r: number, m: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 16) {
  const me = mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.75)), m)
  me.position.set(x, y, z)
  me.scale.set(sx, sy, sz)
  parent.add(me)
  return me
}

/** Torneado (perfil [radio, altura]) */
export function lathe(parent: THREE.Object3D, profile: [number, number][], m: THREE.Material, x = 0, y = 0, z = 0, seg = 32) {
  const pts = profile.map(([r, h]) => new THREE.Vector2(Math.max(0.0005, r), h))
  const g = new THREE.LatheGeometry(pts, seg)
  const me = mesh(g, m)
  me.position.set(x, y, z)
  parent.add(me)
  return me
}

export function torus(parent: THREE.Object3D, R: number, r: number, m: THREE.Material, x = 0, y = 0, z = 0, arc = Math.PI * 2) {
  const me = mesh(new THREE.TorusGeometry(R, r, 10, 32, arc), m)
  me.position.set(x, y, z)
  parent.add(me)
  return me
}

/** Extrusión de un perfil en el plano XY a lo largo de Z (centrada) */
export function extrude(parent: THREE.Object3D, pts: [number, number][], depth: number, m: THREE.Material, bevel = 0) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 16,
  })
  g.translate(0, 0, -depth / 2 + bevel)
  const me = mesh(g, m)
  parent.add(me)
  return me
}

export function group(parent?: THREE.Object3D, x = 0, y = 0, z = 0) {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  parent?.add(g)
  return g
}

/** Generador pseudoaleatorio con semilla (para que árboles/libros no cambien cada vez) */
export function rng(seed: string | number) {
  let h = typeof seed === 'number' ? seed : 2166136261
  if (typeof seed === 'string') for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return () => {
    h += 0x6d2b79f5
    let t = h
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function disposeObject(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh
    if (m.geometry) m.geometry.dispose()
  })
}
