// Biblioteca de materiales. Texturas PBR CC0 de Poly Haven (polyhaven.com), en /public/textures.
// Precios: referenciales, SOLO material, por m² (USD en Ecuador, NOK en Noruega). Editables más adelante.

export type MatCat =
  | 'piso-madera' | 'piso-ceramica' | 'piso-piedra' | 'pintura' | 'pared' | 'azulejo'
  | 'exterior' | 'cesped' | 'techo' | 'tela' | 'madera' | 'metal' | 'basico' | 'encimera'

export interface MatDef {
  id: string
  name: string
  cat: MatCat
  tex?: string // prefijo de archivo en /textures
  size: number // metros que cubre una repetición de la textura
  tint?: string // color base (multiplica la textura)
  tintable?: boolean // se puede elegir color (pinturas, lacas, telas)
  rough?: number
  metal?: number
  normal?: number // intensidad del relieve
  colorOnly?: boolean // usa solo relieve (normal) y el color elegido, sin la foto de la textura
  opacity?: number
  emissive?: string
  price?: { gye: number; cue: number; nor: number }
}

const p = (gye: number, cue: number, nor: number) => ({ gye, cue, nor })

export const MATERIALS: MatDef[] = [
  // ---------- Pisos de madera ----------
  { id: 'madera-roble', name: 'Piso de roble natural', cat: 'piso-madera', tex: 'wood_floor', size: 2.2, price: p(38, 35, 650) },
  { id: 'madera-espiga', name: 'Parquet en espiga', cat: 'piso-madera', tex: 'herringbone_parquet', size: 1.6, price: p(55, 52, 900) },
  { id: 'laminado-claro', name: 'Piso flotante claro', cat: 'piso-madera', tex: 'laminate_floor_02', size: 2.4, price: p(16, 15, 260) },
  { id: 'parquet-rect', name: 'Parquet clásico', cat: 'piso-madera', tex: 'rectangular_parquet', size: 1.4, price: p(42, 40, 750) },
  { id: 'madera-oscura', name: 'Madera oscura', cat: 'piso-madera', tex: 'dark_wooden_planks', size: 2.4, price: p(45, 42, 780) },
  { id: 'madera-vintage', name: 'Madera antigua (vintage)', cat: 'piso-madera', tex: 'old_wood_floor', size: 2.4, price: p(48, 45, 820) },
  { id: 'parquet-diagonal', name: 'Parquet diagonal', cat: 'piso-madera', tex: 'diagonal_parquet', size: 1.6, price: p(50, 48, 850) },
  // ---------- Cerámica / porcelanato ----------
  { id: 'porcelanato-gris', name: 'Porcelanato gris 60×60', cat: 'piso-ceramica', tex: 'floor_tiles_06', size: 1.2, rough: 0.35, price: p(24, 22, 420) },
  { id: 'ceramica-interior', name: 'Cerámica beige', cat: 'piso-ceramica', tex: 'interior_tiles', size: 1.2, rough: 0.4, price: p(11, 10, 300) },
  { id: 'marmol-blanco', name: 'Mármol blanco', cat: 'piso-ceramica', tex: 'marble_01', size: 2.0, rough: 0.15, price: p(85, 80, 1400) },
  { id: 'mosaico-marmol', name: 'Mosaico de mármol', cat: 'piso-ceramica', tex: 'marble_mosaic_tiles', size: 0.8, rough: 0.25, price: p(65, 60, 1100) },
  { id: 'ceramica-blanca-larga', name: 'Cerámica blanca rectangular', cat: 'piso-ceramica', tex: 'long_white_tiles', size: 1.0, rough: 0.2, price: p(14, 13, 350) },
  { id: 'terrazo', name: 'Terrazo', cat: 'piso-ceramica', tex: 'terrazzo_tiles', size: 1.6, rough: 0.3, price: p(45, 42, 900) },
  { id: 'porcelanato-cartago', name: 'Porcelanato símil piedra', cat: 'piso-ceramica', tex: 'grey_cartago_01', size: 1.6, rough: 0.35, price: p(28, 26, 480) },
  { id: 'baldosa-hidraulica', name: 'Baldosa hidráulica (vintage)', cat: 'piso-ceramica', tex: 'patterned_terracotta_tiling', size: 1.0, rough: 0.5, price: p(35, 32, 700) },
  { id: 'terracota', name: 'Terracota rústica', cat: 'piso-ceramica', tex: 'terracotta_floor_tiles', size: 1.4, rough: 0.7, price: p(18, 15, 380) },
  { id: 'ajedrez', name: 'Damero blanco y negro (retro)', cat: 'piso-ceramica', tex: 'checkered_pavement_tiles', size: 1.2, rough: 0.4, price: p(20, 19, 400) },
  { id: 'granito', name: 'Granito', cat: 'piso-piedra', tex: 'granite_tile', size: 1.2, rough: 0.25, price: p(48, 45, 850) },
  { id: 'pizarra', name: 'Pizarra', cat: 'piso-piedra', tex: 'slate_floor_03', size: 1.6, rough: 0.6, price: p(40, 38, 800) },
  { id: 'microcemento', name: 'Microcemento', cat: 'piso-piedra', tex: 'smooth_concrete_floor', size: 3, rough: 0.45, price: p(30, 28, 650) },
  { id: 'baldosa-clara', name: 'Baldosa clara', cat: 'piso-ceramica', tex: 'tiled_floor_001', size: 1.2, rough: 0.35, price: p(13, 12, 320) },

  // ---------- Pintura ----------
  { id: 'pintura', name: 'Pintura lisa', cat: 'pintura', tex: 'white_plaster_02', colorOnly: true, size: 2.5, tintable: true, normal: 0.15, rough: 0.9, tint: '#f2efe9', price: p(2.5, 2.5, 60) },
  { id: 'pintura-texturizada', name: 'Pintura texturizada (graniplast)', cat: 'pintura', tex: 'white_stucco', colorOnly: true, size: 1.5, tintable: true, normal: 0.9, rough: 0.95, tint: '#efe9df', price: p(5, 5, 110) },
  { id: 'estuco', name: 'Estuco / enlucido rústico', cat: 'pintura', tex: 'plastered_wall_04', colorOnly: true, size: 2.5, tintable: true, normal: 0.6, rough: 0.95, tint: '#ffffff', price: p(6, 6, 140) },
  // ---------- Revestimientos de pared ----------
  { id: 'ladrillo-pintado', name: 'Ladrillo pintado', cat: 'pared', tex: 'painted_brick', size: 1.5, tintable: true, tint: '#ffffff', price: p(18, 17, 450) },
  { id: 'ladrillo-blanco', name: 'Ladrillo blanqueado', cat: 'pared', tex: 'whitewashed_brick', size: 1.5, price: p(22, 20, 480) },
  { id: 'ladrillo-visto', name: 'Ladrillo visto', cat: 'pared', tex: 'red_brick_03', size: 1.5, price: p(20, 18, 450) },
  { id: 'ladrillo-industrial', name: 'Ladrillo industrial', cat: 'pared', tex: 'brick_wall_001', size: 1.8, price: p(22, 20, 480) },
  { id: 'piedra-placas', name: 'Piedra en placas', cat: 'pared', tex: 'stone_tile_wall', size: 1.5, price: p(40, 35, 900) },
  { id: 'piedra-apilada', name: 'Piedra apilada', cat: 'pared', tex: 'stacked_stone_wall', size: 1.5, price: p(45, 38, 950) },
  { id: 'fachaleta', name: 'Fachaleta rectangular', cat: 'pared', tex: 'rectangular_facade_tiles', size: 1.2, price: p(25, 23, 600) },
  { id: 'hormigon-visto', name: 'Hormigón visto', cat: 'pared', tex: 'concrete_wall_001', size: 3, price: p(15, 15, 400) },
  { id: 'hormigon-madera', name: 'Hormigón con madera', cat: 'pared', tex: 'wood_inlaid_concrete_wall', size: 2.5, price: p(55, 50, 1200) },
  { id: 'machimbre', name: 'Machimbre de madera', cat: 'pared', tex: 'white_planks_clean', size: 2, tintable: true, tint: '#ffffff', price: p(25, 22, 500) },
  // ---------- Azulejos (baño/cocina) ----------
  { id: 'azulejo-cuadrado', name: 'Azulejo cuadrado', cat: 'azulejo', tex: 'square_tiled_wall', size: 1.0, tintable: true, tint: '#ffffff', rough: 0.15, price: p(14, 13, 380) },
  { id: 'azulejo-redondeado', name: 'Azulejo retro redondeado', cat: 'azulejo', tex: 'rounded_square_tiled_wall', size: 1.0, tintable: true, tint: '#ffffff', rough: 0.15, price: p(18, 17, 420) },
  { id: 'azulejo-metro', name: 'Azulejo tipo metro (subway)', cat: 'azulejo', tex: 'long_white_tiles', size: 0.6, tintable: true, tint: '#ffffff', rough: 0.1, price: p(16, 15, 400) },
  { id: 'azulejo-marmol', name: 'Porcelanato símil mármol', cat: 'azulejo', tex: 'marble_01', size: 1.6, rough: 0.1, price: p(30, 28, 650) },

  // ---------- Exterior ----------
  { id: 'cesped', name: 'Césped', cat: 'cesped', tex: 'leafy_grass', size: 3, tint: '#b5d38a', rough: 1, price: p(4, 4, 90) },
  { id: 'cesped-natural', name: 'Césped natural', cat: 'cesped', tex: 'grass_ground', size: 4, tint: '#c7e09a', rough: 1, price: p(3, 3, 80) },
  { id: 'cesped-ralo', name: 'Pasto ralo', cat: 'cesped', tex: 'sparse_grass', size: 4, tint: '#d5e3a5', rough: 1, price: p(2, 2, 60) },
  { id: 'deck', name: 'Deck de madera', cat: 'exterior', tex: 'wood_floor_deck', size: 2.4, price: p(60, 55, 1100) },
  { id: 'baldosa-patio', name: 'Baldosa de patio', cat: 'exterior', tex: 'patio_tiles', size: 1.6, price: p(18, 16, 400) },
  { id: 'adoquin-cuadrado', name: 'Adoquín cuadrado', cat: 'exterior', tex: 'square_concrete_pavers', size: 1.5, price: p(14, 13, 350) },
  { id: 'adoquin', name: 'Adoquín entrelazado', cat: 'exterior', tex: 'interlocking_concrete_pavers', size: 1.5, price: p(12, 12, 320) },
  { id: 'grava', name: 'Grava', cat: 'exterior', tex: 'gravel_floor', size: 2, price: p(6, 5, 150) },
  { id: 'hormigon-entrada', name: 'Hormigón estriado', cat: 'exterior', tex: 'grooved_concrete_driveway', size: 3, price: p(18, 18, 450) },
  { id: 'camino-piedra', name: 'Camino de piedra', cat: 'exterior', tex: 'stone_pathway', size: 2, price: p(30, 25, 700) },
  { id: 'piscina-azulejo', name: 'Venecita de piscina', cat: 'exterior', tex: 'square_tiled_wall', size: 0.5, tint: '#4fb3d9', rough: 0.15, price: p(25, 25, 600) },
  { id: 'agua', name: 'Agua', cat: 'basico', size: 4, tint: '#2a9fd6', rough: 0.05, opacity: 0.7 },
  // ---------- Techos ----------
  { id: 'teja-arcilla', name: 'Teja de arcilla', cat: 'techo', tex: 'clay_roof_tiles_02', size: 2, price: p(22, 20, 450) },
  { id: 'teja-gris', name: 'Teja gris', cat: 'techo', tex: 'grey_roof_tiles', size: 2, price: p(24, 22, 480) },
  { id: 'zinc', name: 'Planchas de zinc', cat: 'techo', tex: 'corrugated_iron', size: 2, metal: 0.6, price: p(9, 9, 250) },
  { id: 'pizarra-techo', name: 'Pizarra de techo', cat: 'techo', tex: 'roof_slates_03', size: 2, price: p(45, 45, 900) },

  // ---------- Telas (muebles) ----------
  { id: 'terciopelo', colorOnly: true, name: 'Terciopelo', cat: 'tela', tex: 'velour_velvet', size: 0.5, tintable: true, tint: '#3d5a6c', rough: 0.85 },
  { id: 'boucle', colorOnly: true, name: 'Bouclé', cat: 'tela', tex: 'rough_linen', size: 0.25, tintable: true, tint: '#ece6da', rough: 1, normal: 1.6 },
  { id: 'escoces', name: 'Tela escocesa', cat: 'tela', tex: 'wool_boucle', size: 0.4, rough: 1 },
  { id: 'lino', colorOnly: true, name: 'Lino', cat: 'tela', tex: 'rough_linen', size: 0.5, tintable: true, tint: '#cfc6b4', rough: 1 },
  { id: 'cuero-marron', name: 'Cuero marrón', cat: 'tela', tex: 'brown_leather', size: 0.8, rough: 0.5 },
  { id: 'cuero-blanco', name: 'Cuero blanco', cat: 'tela', tex: 'leather_white', size: 0.8, rough: 0.45 },
  { id: 'cuero-negro', name: 'Cuero negro', cat: 'tela', tex: 'fabric_leather_02', size: 0.8, tint: '#3a3633', rough: 0.45 },
  { id: 'tela-lisa', name: 'Tela lisa (color)', cat: 'tela', tintable: true, tint: '#8a8f94', size: 1, rough: 0.95 },
  // ---------- Maderas (muebles) ----------
  { id: 'roble', name: 'Roble', cat: 'madera', tex: 'oak_veneer_01', size: 1.2, rough: 0.6 },
  { id: 'nogal', name: 'Nogal', cat: 'madera', tex: 'walnut_veneer', size: 1.2, rough: 0.55 },
  { id: 'roble-blanco', name: 'Roble claro (nórdico)', cat: 'madera', tex: 'white_oak_veneer', size: 1.2, rough: 0.6 },
  { id: 'madera-cocina', name: 'Madera de cocina', cat: 'madera', tex: 'kitchen_wood', size: 1.2, rough: 0.5 },
  { id: 'laca', name: 'Laca (color)', cat: 'madera', tintable: true, tint: '#f4f4f2', size: 1, rough: 0.35 },
  { id: 'laca-brillante', name: 'Laca brillante (color)', cat: 'madera', tintable: true, tint: '#f4f4f2', size: 1, rough: 0.12 },
  // ---------- Encimeras ----------
  { id: 'encimera-marmol', name: 'Mármol', cat: 'encimera', tex: 'marble_01', size: 1.5, rough: 0.12 },
  { id: 'encimera-granito', name: 'Granito', cat: 'encimera', tex: 'granite_tile', size: 1.5, rough: 0.15 },
  { id: 'encimera-cuarzo', name: 'Cuarzo blanco', cat: 'encimera', tex: 'terrazzo_tiles', size: 3, tint: '#ffffff', rough: 0.15 },
  { id: 'encimera-cemento', name: 'Cemento pulido', cat: 'encimera', tex: 'smooth_concrete_floor', size: 2, rough: 0.35 },
  // ---------- Metales y básicos ----------
  { id: 'acero', name: 'Acero inoxidable', cat: 'metal', tint: '#c9ccce', metal: 1, rough: 0.3, size: 1 },
  { id: 'cromo', name: 'Cromo', cat: 'metal', tint: '#e8e8e8', metal: 1, rough: 0.08, size: 1 },
  { id: 'negro-mate', name: 'Metal negro mate', cat: 'metal', tint: '#1e1e1e', metal: 0.6, rough: 0.55, size: 1 },
  { id: 'dorado', name: 'Dorado / latón', cat: 'metal', tint: '#c9a45c', metal: 1, rough: 0.3, size: 1 },
  { id: 'cobre', name: 'Cobre', cat: 'metal', tint: '#b87351', metal: 1, rough: 0.35, size: 1 },
  { id: 'metal-color', name: 'Metal pintado (color)', cat: 'metal', tintable: true, tint: '#2f3b45', metal: 0.4, rough: 0.4, size: 1 },
  { id: 'porcelana', name: 'Porcelana sanitaria', cat: 'basico', tint: '#fbfbfa', rough: 0.08, size: 1 },
  { id: 'plastico', name: 'Plástico (color)', cat: 'basico', tintable: true, tint: '#ffffff', rough: 0.5, size: 1 },
  { id: 'vidrio', name: 'Vidrio', cat: 'basico', tint: '#d8ecf2', rough: 0.02, opacity: 0.22, size: 1 },
  { id: 'vidrio-oscuro', name: 'Vidrio oscuro', cat: 'basico', tint: '#20262b', rough: 0.05, opacity: 0.85, size: 1 },
  { id: 'espejo', name: 'Espejo', cat: 'basico', tint: '#ffffff', metal: 1, rough: 0.0, size: 1 },
  { id: 'pantalla', name: 'Pantalla', cat: 'basico', tint: '#0b0d10', rough: 0.15, size: 1 },
  { id: 'luz', name: 'Luz', cat: 'basico', tint: '#fff6e0', emissive: '#ffe7b8', size: 1 },
  { id: 'hojas', name: 'Hojas', cat: 'basico', tex: 'leafy_grass', tintable: true, tint: '#6f9d4e', rough: 0.85, size: 0.7 },
  { id: 'tierra', name: 'Tierra', cat: 'basico', tex: 'gravel_floor', tint: '#6b4a32', size: 1, rough: 1 },
  { id: 'caucho', name: 'Caucho', cat: 'basico', tint: '#1b1b1b', rough: 0.9, size: 1 },
  { id: 'carroceria', name: 'Pintura de auto (color)', cat: 'basico', tintable: true, tint: '#8b1e24', rough: 0.18, metal: 0.5, size: 1 },
  { id: 'color', name: 'Color liso', cat: 'basico', tintable: true, tint: '#cccccc', rough: 0.7, size: 1 },
]

export const MAT_BY_ID: Record<string, MatDef> = Object.fromEntries(MATERIALS.map((m) => [m.id, m]))

export const MAT_CAT_LABEL: Record<MatCat, string> = {
  'piso-madera': 'Pisos de madera',
  'piso-ceramica': 'Cerámica y porcelanato',
  'piso-piedra': 'Piedra y cemento',
  pintura: 'Pintura',
  pared: 'Revestimientos',
  azulejo: 'Azulejos baño/cocina',
  exterior: 'Exteriores',
  cesped: 'Césped',
  techo: 'Techos',
  tela: 'Telas y cueros',
  madera: 'Maderas y lacas',
  encimera: 'Encimeras',
  metal: 'Metales',
  basico: 'Otros',
}

// Paleta de pinturas con nombres (inspirada en cartas de colores comunes)
export const PAINT_COLORS: { name: string; hex: string }[] = [
  { name: 'Blanco puro', hex: '#f7f6f2' },
  { name: 'Blanco hueso', hex: '#efe8da' },
  { name: 'Marfil', hex: '#f1e7cf' },
  { name: 'Arena', hex: '#dccfb6' },
  { name: 'Greige', hex: '#c9c0b1' },
  { name: 'Gris perla', hex: '#d3d4d0' },
  { name: 'Gris cemento', hex: '#a3a29c' },
  { name: 'Gris grafito', hex: '#4c4f52' },
  { name: 'Negro carbón', hex: '#2a2a2b' },
  { name: 'Verde salvia', hex: '#a9b49a' },
  { name: 'Verde oliva', hex: '#7c8059' },
  { name: 'Verde bosque', hex: '#3f5a46' },
  { name: 'Menta', hex: '#c6dfd0' },
  { name: 'Azul cielo', hex: '#b9d3e2' },
  { name: 'Azul petróleo', hex: '#2f5866' },
  { name: 'Azul marino', hex: '#2b3a55' },
  { name: 'Terracota', hex: '#b9694b' },
  { name: 'Rosa palo', hex: '#e6c8c0' },
  { name: 'Mostaza', hex: '#d1a44a' },
  { name: 'Lavanda', hex: '#c6bfd8' },
  { name: 'Durazno', hex: '#f0c6a5' },
  { name: 'Chocolate', hex: '#5a4033' },
  { name: 'Vino', hex: '#6f2e37' },
  { name: 'Amarillo pastel', hex: '#f3e3a6' },
]

export const FINISH_ROUGH: Record<string, number> = { mate: 0.95, satinado: 0.55, brillante: 0.2 }

export const REGION_INFO = {
  gye: { name: 'Guayaquil', currency: 'USD', symbol: '$', lat: -2.17, lon: -79.92 },
  cue: { name: 'Cuenca', currency: 'USD', symbol: '$', lat: -2.9, lon: -79.0 },
  nor: { name: 'Noruega (Oslo)', currency: 'NOK', symbol: 'kr', lat: 59.91, lon: 10.75 },
} as const
