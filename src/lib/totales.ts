import type { Comida, Ejercicio, Ingrediente, Metas } from '../db'
import { claveDia, desdeClave, sumarDias } from './fechas'

export interface Totales {
  kcal: number
  proteina: number
  carbohidratos: number
  grasas: number
}

export const CERO: Totales = { kcal: 0, proteina: 0, carbohidratos: 0, grasas: 0 }

export function sumarItems(items: Ingrediente[], raciones = 1): Totales {
  const t = items.reduce(
    (acc, i) => ({
      kcal: acc.kcal + (Number(i.kcal) || 0),
      proteina: acc.proteina + (Number(i.proteina) || 0),
      carbohidratos: acc.carbohidratos + (Number(i.carbohidratos) || 0),
      grasas: acc.grasas + (Number(i.grasas) || 0),
    }),
    { ...CERO },
  )
  return {
    kcal: Math.round(t.kcal * raciones),
    proteina: Math.round(t.proteina * raciones),
    carbohidratos: Math.round(t.carbohidratos * raciones),
    grasas: Math.round(t.grasas * raciones),
  }
}

export function totalesComida(c: Comida): Totales {
  return sumarItems(c.items, c.raciones)
}

export function totalesDia(comidas: Comida[]): Totales {
  return comidas
    .filter((c) => c.estado === 'listo')
    .map(totalesComida)
    .reduce(
      (a, b) => ({
        kcal: a.kcal + b.kcal,
        proteina: a.proteina + b.proteina,
        carbohidratos: a.carbohidratos + b.carbohidratos,
        grasas: a.grasas + b.grasas,
      }),
      { ...CERO },
    )
}

export function kcalQuemadas(ejercicios: Ejercicio[]): number {
  return ejercicios.reduce((a, e) => a + e.kcal, 0)
}

/** Objetivo efectivo del día (suma ejercicio si el ajuste está activado) */
export function objetivoDia(metas: Metas, quemadas: number, sumarEjercicio: boolean): number {
  return metas.kcal + (sumarEjercicio ? quemadas : 0)
}

export type EstadoDia = 'ok' | 'pasado' | 'bajo' | 'vacio'

/** Verde si está dentro de ±10 % del objetivo, rojo si se pasa, "bajo" si no llega */
export function estadoDia(kcal: number, objetivo: number, hayRegistros: boolean): EstadoDia {
  if (!hayRegistros) return 'vacio'
  if (kcal > objetivo * 1.1) return 'pasado'
  if (kcal >= objetivo * 0.9) return 'ok'
  return 'bajo'
}

/** Días con algo registrado → racha actual y mejor racha */
export function calcularRachas(diasConRegistro: Set<string>, hoy: Date = new Date()) {
  let actual = 0
  let cursor = hoy
  // Si hoy aún no hay nada, la racha sigue viva desde ayer
  if (!diasConRegistro.has(claveDia(cursor))) cursor = sumarDias(cursor, -1)
  while (diasConRegistro.has(claveDia(cursor))) {
    actual++
    cursor = sumarDias(cursor, -1)
  }

  const ordenados = [...diasConRegistro].sort()
  let mejor = 0
  let corriente = 0
  let anterior: string | null = null
  for (const d of ordenados) {
    if (anterior && claveDia(sumarDias(desdeClave(anterior), 1)) === d) corriente++
    else corriente = 1
    mejor = Math.max(mejor, corriente)
    anterior = d
  }
  return { actual, mejor: Math.max(mejor, actual) }
}
