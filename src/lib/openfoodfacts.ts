export interface ProductoOFF {
  codigo: string
  nombre: string
  marca?: string
  imagen?: string
  unidad: 'g' | 'ml'
  envase?: number // tamaño del envase en g o ml (p. ej. 500)
  racion?: number // ración que indica el fabricante, en g o ml
  // por 100 g o 100 ml
  kcal: number
  proteina: number
  carbohidratos: number
  grasas: number
}

const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

/** Convierte "50 cl", "1,5 L", "330ml", "250 g", "1 kg" a { cantidad, unidad } */
export function leerCantidad(texto?: string): { cantidad: number; unidad: 'g' | 'ml' } | undefined {
  const m = texto?.toLowerCase().replace(',', '.').match(/([\d.]+)\s*(ml|cl|dl|l|g|kg)\b/)
  if (!m) return undefined
  const n = Number(m[1])
  if (!Number.isFinite(n) || n <= 0) return undefined
  const factor: Record<string, [number, 'g' | 'ml']> = { ml: [1, 'ml'], cl: [10, 'ml'], dl: [100, 'ml'], l: [1000, 'ml'], g: [1, 'g'], kg: [1000, 'g'] }
  const [f, unidad] = factor[m[2]]
  return { cantidad: Math.round(n * f), unidad }
}

/** Cantidad propuesta: envase entero si es individual (≤ 750), si no la ración del fabricante, si no 100 */
export function cantidadPropuesta(p: Pick<ProductoOFF, 'envase' | 'racion'>): number {
  if (p.envase && p.envase <= 750) return p.envase
  if (p.racion && p.racion !== 100) return p.racion
  return 100
}

export async function buscarCodigo(codigo: string): Promise<ProductoOFF | null> {
  const campos = 'product_name,product_name_es,brands,image_front_small_url,nutriments,quantity,product_quantity,product_quantity_unit,serving_size,serving_quantity,nutrition_data_per'
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(codigo)}.json?fields=${campos}`)
  if (!r.ok) {
    if (r.status === 404) return null
    throw new Error('No se pudo consultar Open Food Facts.')
  }
  const j = await r.json()
  if (j.status !== 1 || !j.product) return null
  const p = j.product
  const n = p.nutriments ?? {}
  const kcal = Number(n['energy-kcal_100g'] ?? (n['energy_100g'] ? n['energy_100g'] / 4.184 : 0))

  const delTexto = leerCantidad(p.quantity)
  const unidadEnvase = p.product_quantity_unit === 'ml' || p.product_quantity_unit === 'g' ? p.product_quantity_unit : delTexto?.unidad
  const esLiquido = unidadEnvase === 'ml' || /ml/i.test(p.nutrition_data_per ?? '') || /ml|cl|\bl\b/i.test(p.serving_size ?? '')
  const unidad: 'g' | 'ml' = esLiquido ? 'ml' : 'g'

  return {
    codigo,
    nombre: p.product_name_es || p.product_name || 'Producto',
    marca: p.brands?.split(',')[0]?.trim(),
    imagen: p.image_front_small_url,
    unidad,
    envase: num(p.product_quantity) ?? delTexto?.cantidad,
    racion: num(p.serving_quantity) ?? leerCantidad(p.serving_size)?.cantidad,
    kcal: Math.round(kcal),
    proteina: Number(n.proteins_100g ?? 0),
    carbohidratos: Number(n.carbohydrates_100g ?? 0),
    grasas: Number(n.fat_100g ?? 0),
  }
}
