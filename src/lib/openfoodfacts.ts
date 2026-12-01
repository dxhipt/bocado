export interface ProductoOFF {
  codigo: string
  nombre: string
  marca?: string
  imagen?: string
  // por 100 g
  kcal: number
  proteina: number
  carbohidratos: number
  grasas: number
}

export async function buscarCodigo(codigo: string): Promise<ProductoOFF | null> {
  const campos = 'product_name,product_name_es,brands,image_front_small_url,nutriments'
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
  return {
    codigo,
    nombre: p.product_name_es || p.product_name || 'Producto',
    marca: p.brands?.split(',')[0]?.trim(),
    imagen: p.image_front_small_url,
    kcal: Math.round(kcal),
    proteina: Number(n.proteins_100g ?? 0),
    carbohidratos: Number(n.carbohydrates_100g ?? 0),
    grasas: Number(n.fat_100g ?? 0),
  }
}
