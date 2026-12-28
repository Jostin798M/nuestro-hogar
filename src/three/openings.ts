import * as THREE from 'three'
import type { Opening } from '../model/types'
import { getMaterial } from './materials'
import { box, group, rod, sphere } from './prims'

const F = (id: string, color?: string) => getMaterial({ material: id, color })

/** Marco perimetral (3 o 4 lados) dentro del espesor del muro */
function frameRect(g: THREE.Object3D, w: number, y0: number, h: number, depth: number, prof: number, m: THREE.Material, bottom: boolean, z = 0) {
  box(g, prof, h, depth, m, -w / 2 + prof / 2, y0, z)
  box(g, prof, h, depth, m, w / 2 - prof / 2, y0, z)
  box(g, w, prof, depth, m, 0, y0 + h - prof, z)
  if (bottom) box(g, w, prof, depth, m, 0, y0, z)
}

/** Panel de vidrio con marco */
function glassPanel(g: THREE.Object3D, w: number, h: number, x: number, y0: number, z: number, frame: THREE.Material, prof = 0.04) {
  frameRect(g, w, y0, h, 0.04, prof, frame, true, z)
  box(g, w - prof * 2, h - prof * 2, 0.008, F('vidrio'), x * 0, y0 + prof, z).position.x = 0
  const last = g.children[g.children.length - 1]
  last.position.x = 0
}

function shiftLast(g: THREE.Object3D, n: number, dx: number) {
  for (let i = g.children.length - n; i < g.children.length; i++) g.children[i].position.x += dx
}

export function buildOpening(op: Opening, thickness: number): THREE.Group {
  const g = group()
  const W = op.width, H = op.height, y0 = op.sill
  const frame = getMaterial(op.frame)
  const T = thickness
  const isDoor = op.kind === 'puerta' || op.kind === 'puerta-doble'
  const flip = op.flip ? -1 : 1

  if (op.kind === 'arco') return g

  if (isDoor) {
    // jamba/marco y tapajuntas a ambos lados
    frameRect(g, W, 0, H, T + 0.01, 0.04, frame, false)
    for (const s of [-1, 1]) {
      box(g, 0.07, H + 0.07, 0.015, frame, -W / 2 - 0.02, 0, s * (T / 2 + 0.007))
      box(g, 0.07, H + 0.07, 0.015, frame, W / 2 + 0.02, 0, s * (T / 2 + 0.007))
      box(g, W + 0.11, 0.07, 0.015, frame, 0, H, s * (T / 2 + 0.007))
    }
    const leaves = op.kind === 'puerta-doble' ? 2 : 1
    const lw = (W - 0.08) / leaves
    for (let i = 0; i < leaves; i++) {
      const hingeRight = leaves === 2 ? i === 1 : op.hingeRight
      const hx = hingeRight ? W / 2 - 0.04 : -W / 2 + 0.04
      const pivot = group(g, hx, 0, flip * (T / 2 - 0.03))
      pivot.rotation.y = 0
      const leaf = group(pivot, hingeRight ? -lw / 2 : lw / 2, 0, 0)
      const LH = H - 0.05
      const leafMat = op.style === 'rustica' ? F('madera-cocina') : op.style === 'clasica' ? frame : frame
      if (op.style === 'vidrio') {
        frameRect(leaf, lw, 0.01, LH, 0.04, 0.08, leafMat, true)
        box(leaf, lw - 0.16, LH - 0.16, 0.01, F('vidrio'), 0, 0.09, 0)
      } else {
        box(leaf, lw, LH, 0.04, leafMat, 0, 0.01, 0)
        if (op.style === 'clasica') {
          for (const s of [-1, 1]) for (const [py, ph] of [[0.15, LH * 0.38], [LH * 0.58, LH * 0.33]] as const) {
            box(leaf, lw - 0.2, ph, 0.012, leafMat, 0, py, s * 0.022)
          }
        } else if (op.style === 'rustica') {
          for (let k = 1; k < 5; k++) box(leaf, 0.006, LH, 0.042, F('nogal'), -lw / 2 + (k * lw) / 5, 0.01, 0)
        }
      }
      // manija
      const hxl = hingeRight ? -lw / 2 + 0.07 : lw / 2 - 0.07
      for (const s of [-1, 1]) {
        if (op.style === 'moderna') box(leaf, 0.02, 0.35, 0.02, F('negro-mate'), hxl, 0.85, s * 0.045)
        else if (op.style === 'clasica') sphere(leaf, 0.028, F('dorado'), hxl, 1.0, s * 0.04, 1, 1, 1, 12)
        else rod(leaf, new THREE.Vector3(hxl, 1.0, s * 0.03), new THREE.Vector3(hxl + (hingeRight ? 0.1 : -0.1), 1.0, s * 0.05), 0.009, F('acero'))
      }
    }
    return g
  }

  if (op.kind === 'garaje') {
    frameRect(g, W, 0, H, T, 0.06, F('color', '#d9d9d6'), false)
    const n = 4
    const ph = (H - 0.06) / n
    for (let i = 0; i < n; i++) {
      const m = op.style === 'madera' ? F('madera-cocina') : frame
      box(g, W - 0.12, ph - 0.01, 0.04, m, 0, i * ph + 0.005, T / 2 - 0.05)
      if (op.style === 'madera') for (let k = 1; k < 8; k++) box(g, 0.005, ph - 0.02, 0.045, F('nogal'), -W / 2 + 0.06 + (k * (W - 0.12)) / 8, i * ph + 0.01, T / 2 - 0.05)
    }
    return g
  }

  // Ventanas y corredizas
  const dark = op.style === 'negro' ? F('negro-mate') : op.style === 'madera' ? F('nogal') : op.style === 'aluminio' ? F('acero') : frame
  frameRect(g, W, y0, H, T * 0.5, 0.05, dark, true)
  // alféizar exterior/interior
  if (y0 > 0.05) {
    box(g, W + 0.08, 0.03, T + 0.06, F('encimera-granito'), 0, y0 - 0.03, 0)
  }
  const inner = W - 0.1, ih = H - 0.1, iy = y0 + 0.05
  if (op.kind === 'corrediza' || op.style === 'corrediza') {
    const pw = inner / 2 + 0.03
    glassPanel(g, pw, ih, 0, iy, -0.025, dark); shiftLast(g, 5, -inner / 4 + 0.015)
    glassPanel(g, pw, ih, 0, iy, 0.025, dark); shiftLast(g, 5, inner / 4 - 0.015)
  } else if (op.style === 'guillotina') {
    glassPanel(g, inner, ih / 2 + 0.02, 0, iy, -0.02, dark)
    glassPanel(g, inner, ih / 2 + 0.02, 0, iy + ih / 2 - 0.02, 0.02, dark)
  } else if (op.style === 'abatible') {
    glassPanel(g, inner / 2, ih, 0, iy, 0, dark); shiftLast(g, 5, -inner / 4)
    glassPanel(g, inner / 2, ih, 0, iy, 0, dark); shiftLast(g, 5, inner / 4)
  } else {
    // paños fijos con montantes (negro / ventanal)
    const n = Math.max(1, Math.round(inner / 0.9))
    const pw = inner / n
    for (let i = 0; i < n; i++) {
      glassPanel(g, pw, ih, 0, iy, 0, dark, 0.03)
      shiftLast(g, 5, -inner / 2 + pw * (i + 0.5))
    }
  }
  return g
}
