// Modelo de datos del proyecto. Todo en METROS. Plano: x → este, y → sur (en 3D: y del plano = z).
// Las colecciones son Record<id, T> para que luego sea fácil sincronizarlas en tiempo real.

export type ID = string
export interface Vec2 { x: number; y: number }

export type Finish = 'mate' | 'satinado' | 'brillante'
export interface Surface {
  material: string // id en la biblioteca de materiales
  color?: string // tinte / color de pintura (#rrggbb)
  finish?: Finish
}

export interface WallNode { id: ID; x: number; y: number }

export interface Wall {
  id: ID
  a: ID
  b: ID
  thickness: number
  height?: number // si no, usa la altura del nivel
  left: Surface // lado izquierdo mirando de a → b
  right: Surface
}

export type RoomType =
  | 'sala' | 'comedor' | 'cocina' | 'dormitorio' | 'bano' | 'estudio'
  | 'lavanderia' | 'pasillo' | 'garaje' | 'terraza' | 'bodega' | 'otro'

export interface Room {
  id: ID
  name: string
  type: RoomType
  nodes: ID[] // polígono (se calcula solo a partir de las paredes)
  floor: Surface
}

export type OpeningKind = 'puerta' | 'puerta-doble' | 'corrediza' | 'ventana' | 'ventanal' | 'garaje' | 'arco'
export interface Opening {
  id: ID
  wall: ID
  kind: OpeningKind
  style: string
  t: number // distancia (m) desde el nodo a de la pared hasta el CENTRO del vano
  width: number
  height: number
  sill: number // altura del antepecho
  flip: boolean // abre hacia el otro lado
  hingeRight: boolean
  frame: Surface
}

export interface Item {
  id: ID
  type: string // id del catálogo
  style: string
  x: number
  y: number
  rot: number // radianes
  w: number // ancho (x local)
  d: number // profundidad (y local)
  h: number // alto
  elev: number // altura desde el piso
  mats: Record<string, Surface>
  name?: string
}

export type ZoneKind = 'cesped' | 'piscina' | 'patio' | 'deck' | 'grava' | 'entrada' | 'jardinera'
export interface Zone {
  id: ID
  kind: ZoneKind
  x: number
  y: number
  w: number
  d: number
  surface: Surface
  depth: number // piscina
}

export interface Level {
  id: ID
  name: string
  elevation: number
  height: number
  nodes: Record<ID, WallNode>
  walls: Record<ID, Wall>
  rooms: Record<ID, Room>
  openings: Record<ID, Opening>
  items: Record<ID, Item>
}

export type Region = 'gye' | 'cue' | 'nor'

export interface Project {
  version: 1
  name: string
  region: Region
  lot: { x: number; y: number; w: number; d: number; ground: Surface }
  zones: Record<ID, Zone>
  levels: Level[]
  north: number // grados: hacia dónde apunta el norte en el plano (0 = arriba)
}

export type Selection =
  | { kind: 'node'; id: ID }
  | { kind: 'wall'; id: ID }
  | { kind: 'room'; id: ID }
  | { kind: 'opening'; id: ID }
  | { kind: 'item'; id: ID }
  | { kind: 'zone'; id: ID }
  | { kind: 'lot' }
  | null

export type Tool =
  | { kind: 'select' }
  | { kind: 'wall' }
  | { kind: 'room'; roomType: RoomType }
  | { kind: 'opening'; openingKind: OpeningKind }
  | { kind: 'zone'; zoneKind: ZoneKind }
  | { kind: 'measure' }
