// Datos de ejemplo para desarrollo (?demo=1). No se incluye en el flujo normal.
import { db, type Comida } from '../db'
import { claveDia, sumarDias } from './fechas'

function foto(emoji: string, c1: string, c2: string): string {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 400
  const ctx = cv.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 400, 400)
  g.addColorStop(0, c1)
  g.addColorStop(1, c2)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 400, 400)
  ctx.fillStyle = 'rgba(255,255,255,.85)'
  ctx.beginPath()
  ctx.arc(200, 210, 150, 0, Math.PI * 2)
  ctx.fill()
  ctx.font = '170px serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(emoji, 200, 220)
  return cv.toDataURL('image/jpeg', 0.8)
}

const MENU: { e: string; c: [string, string]; nombre: string; items: Comida['items'] }[] = [
  { e: '🍳', c: ['#F6D365', '#FDA085'], nombre: 'Huevos revueltos con tostada y aguacate', items: [
    { nombre: 'Huevos revueltos', cantidad: '2 huevos', kcal: 180, proteina: 13, carbohidratos: 1, grasas: 13 },
    { nombre: 'Pan de molde integral', cantidad: '2 rebanadas (60 g)', kcal: 150, proteina: 6, carbohidratos: 26, grasas: 2 },
    { nombre: 'Aguacate', cantidad: '½ pieza (70 g)', kcal: 110, proteina: 1.5, carbohidratos: 6, grasas: 10 },
  ] },
  { e: '🥗', c: ['#A8E063', '#56AB2F'], nombre: 'Ensalada de pollo a la plancha', items: [
    { nombre: 'Pechuga de pollo', cantidad: '150 g', kcal: 240, proteina: 46, carbohidratos: 0, grasas: 5 },
    { nombre: 'Lechuga, tomate y cebolla', cantidad: '200 g', kcal: 40, proteina: 2, carbohidratos: 7, grasas: 0.4 },
    { nombre: 'Aceite de oliva', cantidad: '1 cucharada (10 ml)', kcal: 90, proteina: 0, carbohidratos: 0, grasas: 10 },
    { nombre: 'Pan', cantidad: '1 rebanada (40 g)', kcal: 100, proteina: 3, carbohidratos: 20, grasas: 1 },
  ] },
  { e: '🍝', c: ['#FF9A8B', '#FF6A88'], nombre: 'Macarrones con tomate y atún', items: [
    { nombre: 'Macarrones cocidos', cantidad: '250 g', kcal: 395, proteina: 14, carbohidratos: 78, grasas: 2.5 },
    { nombre: 'Tomate frito', cantidad: '80 g', kcal: 60, proteina: 1, carbohidratos: 8, grasas: 3 },
    { nombre: 'Atún en aceite escurrido', cantidad: '1 lata (56 g)', kcal: 110, proteina: 14, carbohidratos: 0, grasas: 6 },
  ] },
  { e: '🥣', c: ['#E0C3FC', '#8EC5FC'], nombre: 'Yogur griego con fruta y nueces', items: [
    { nombre: 'Yogur griego', cantidad: '125 g', kcal: 150, proteina: 7, carbohidratos: 5, grasas: 11 },
    { nombre: 'Plátano', cantidad: '1 mediano (100 g)', kcal: 90, proteina: 1, carbohidratos: 21, grasas: 0.3 },
    { nombre: 'Nueces', cantidad: '15 g', kcal: 98, proteina: 2.3, carbohidratos: 2, grasas: 9.8 },
  ] },
  { e: '🐟', c: ['#89F7FE', '#66A6FF'], nombre: 'Salmón al horno con patata', items: [
    { nombre: 'Salmón', cantidad: '150 g', kcal: 310, proteina: 31, carbohidratos: 0, grasas: 20 },
    { nombre: 'Patata asada', cantidad: '200 g', kcal: 180, proteina: 4, carbohidratos: 40, grasas: 0.2 },
    { nombre: 'Aceite de oliva', cantidad: '1 cucharadita (5 ml)', kcal: 45, proteina: 0, carbohidratos: 0, grasas: 5 },
  ] },
]

export async function cargarDemo() {
  const perfil = await db.perfil.get(1)
  if (!perfil) return
  const fotos = MENU.map((m) => foto(m.e, m.c[0], m.c[1]))
  const hoy = new Date()
  await db.comidas.clear()
  await db.ejercicios.clear()
  for (let d = 9; d >= 0; d--) {
    if (d === 4) continue // un día sin registros
    const dia = sumarDias(hoy, -d)
    const fecha = claveDia(dia)
    const elegidas = d === 0 ? [0, 2] : d === 2 ? [0, 1, 2, 4, 3] : [0, 1, 4, 3]
    for (const [k, i] of elegidas.entries()) {
      const hora = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), [8, 14, 21, 17, 11][k], 12 + k * 7).getTime()
      await db.comidas.add({ fecha, hora, nombre: MENU[i].nombre, items: MENU[i].items, raciones: d === 2 && i === 2 ? 2 : 1, estado: 'listo', origen: 'foto', foto: fotos[i], miniatura: fotos[i], confianza: 'media', nota: 'Datos de ejemplo.' })
    }
    if (d % 3 === 0) {
      await db.ejercicios.add({ fecha, hora: new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 19, 30).getTime(), tipo: 'pesas', nombre: 'Pesas', intensidad: 'media', minutos: 45, kcal: Math.round(5 * perfil.pesoKg * 0.75) })
    }
  }
  // Una tarjeta en análisis para ver el estado "Analizando…"
  await db.comidas.add({ fecha: claveDia(hoy), hora: Date.now(), nombre: 'Analizando…', items: [], raciones: 1, estado: 'analizando', origen: 'foto', foto: fotos[3], miniatura: fotos[3] })
  await db.agua.put({ fecha: claveDia(hoy), ml: 750 })
  const pesos = [85, 84.6, 84.8, 84.1, 83.9, 83.5, 83.6, 83.0]
  await db.pesos.clear()
  for (const [i, kg] of pesos.entries()) {
    const f = sumarDias(hoy, -(pesos.length - 1 - i) * 6)
    await db.pesos.add({ fecha: claveDia(f), hora: f.getTime(), kg })
  }
  await db.perfil.update(1, { pesoKg: pesos[pesos.length - 1] })
}
