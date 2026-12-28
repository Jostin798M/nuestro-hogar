import { REGION_INFO } from '../catalog/materials'
import type { Region } from '../model/types'

/**
 * Posición aproximada del sol (sin IA, fórmula astronómica simple).
 * Devuelve la dirección hacia el sol en coordenadas 3D de la escena (x, y arriba, z = y del plano)
 * y la elevación en grados. northDeg: rotación del norte en el plano (0 = arriba de la pantalla).
 */
export function sunDirection(region: Region, month: number, hour: number, northDeg: number) {
  const lat = (REGION_INFO[region].lat * Math.PI) / 180
  const day = Math.round((month - 1) * 30.4 + 15)
  const dec = ((23.44 * Math.PI) / 180) * Math.sin((2 * Math.PI * (284 + day)) / 365)
  const H = ((15 * (hour - 12)) * Math.PI) / 180
  const sinEl = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H)
  const el = Math.asin(Math.max(-1, Math.min(1, sinEl)))
  // azimut medido desde el SUR, positivo hacia el OESTE
  const A = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat))
  // en el plano con norte arriba: sur = +y, oeste = -x
  let x = -Math.sin(A) * Math.cos(el)
  let z = Math.cos(A) * Math.cos(el)
  const r = (northDeg * Math.PI) / 180
  const xr = x * Math.cos(r) - z * Math.sin(r)
  const zr = x * Math.sin(r) + z * Math.cos(r)
  x = xr; z = zr
  return { dir: [x, Math.sin(el), z] as [number, number, number], elevation: (el * 180) / Math.PI }
}
