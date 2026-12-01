import type { Entrenos, Metas, Objetivo, Sexo } from '../db'

export interface EntradaPlan {
  sexo: Sexo
  edad: number
  alturaCm: number
  pesoKg: number
  entrenos: Entrenos
  objetivo: Objetivo
  pesoObjetivo: number
  ritmo: number // kg/semana deseados
  hoy?: Date
}

export interface ResultadoPlan extends Metas {
  basal: number
  gasto: number
  ritmoReal: number // kg/semana tras aplicar límites
  semanas: number | null
  fechaObjetivo: Date | null
  recortado: boolean
  mensaje: string | null
}

export const FACTOR_ACTIVIDAD: Record<Entrenos, number> = {
  '0-2': 1.375,
  '3-5': 1.55,
  '6+': 1.725,
}

export const KCAL_MINIMAS: Record<Sexo, number> = {
  hombre: 1500,
  mujer: 1200,
  otro: 1350,
}

const KCAL_POR_KG = 7700
const DEFICIT_MAX = 0.25
export const IMC_MINIMO = 18.5

export const redondearDecena = (n: number) => Math.round(n / 10) * 10

export function imc(pesoKg: number, alturaCm: number): number {
  const m = alturaCm / 100
  return pesoKg / (m * m)
}

export function pesoParaImc(valorImc: number, alturaCm: number): number {
  const m = alturaCm / 100
  return valorImc * m * m
}

/** Peso mínimo saludable (IMC 18,5), redondeado hacia arriba a 0,1 kg */
export function pesoMinimoSaludable(alturaCm: number): number {
  return Math.ceil(pesoParaImc(IMC_MINIMO, alturaCm) * 10) / 10
}

export function metabolismoBasal(sexo: Sexo, pesoKg: number, alturaCm: number, edad: number): number {
  const base = 10 * pesoKg + 6.25 * alturaCm - 5 * edad
  if (sexo === 'hombre') return base + 5
  if (sexo === 'mujer') return base - 161
  return base - 78
}

export interface Validacion {
  valido: boolean
  mensaje: string | null
  minimo: number
}

/** Comprueba que el peso objetivo sea coherente con el objetivo y con un IMC ≥ 18,5 */
export function validarPesoObjetivo(objetivo: Objetivo, pesoKg: number, pesoObjetivo: number, alturaCm: number): Validacion {
  const minimo = pesoMinimoSaludable(alturaCm)
  if (pesoObjetivo < minimo) {
    return { valido: false, mensaje: `El peso mínimo saludable para tu altura es ${minimo.toFixed(1).replace('.', ',')} kg`, minimo }
  }
  if (objetivo === 'perder' && pesoObjetivo >= pesoKg) {
    return { valido: false, mensaje: 'Para perder peso, el objetivo tiene que ser menor que tu peso actual', minimo }
  }
  if (objetivo === 'ganar' && pesoObjetivo <= pesoKg) {
    return { valido: false, mensaje: 'Para ganar peso, el objetivo tiene que ser mayor que tu peso actual', minimo }
  }
  return { valido: true, mensaje: null, minimo }
}

/** Calcula proteína, grasas y carbohidratos a partir de las kcal ya redondeadas */
export function repartirMacros(kcal: number, objetivo: Objetivo, pesoKg: number, alturaCm: number) {
  const gPorKg = objetivo === 'perder' ? 2.0 : objetivo === 'ganar' ? 1.8 : 1.6
  const pesoBase = imc(pesoKg, alturaCm) > 30 ? pesoParaImc(27, alturaCm) : pesoKg
  const proteina = Math.round(pesoBase * gPorKg)
  const grasas = Math.round((kcal * 0.27) / 9)
  const carbohidratos = Math.max(0, Math.round((kcal - proteina * 4 - grasas * 9) / 4))
  return { proteina, grasas, carbohidratos }
}

export function calcularPlan(e: EntradaPlan): ResultadoPlan {
  const hoy = e.hoy ?? new Date()
  const basal = metabolismoBasal(e.sexo, e.pesoKg, e.alturaCm, e.edad)
  const gasto = basal * FACTOR_ACTIVIDAD[e.entrenos]
  const minimo = KCAL_MINIMAS[e.sexo]

  let kcalExactas = gasto
  let ritmoReal = 0
  let recortado = false
  let mensaje: string | null = null

  if (e.objetivo === 'mantener') {
    kcalExactas = Math.max(gasto, minimo)
  } else if (e.objetivo === 'ganar') {
    const ajuste = (e.ritmo * KCAL_POR_KG) / 7
    kcalExactas = gasto + ajuste
    ritmoReal = e.ritmo
  } else {
    let deficit = (e.ritmo * KCAL_POR_KG) / 7
    const deficitMax = gasto * DEFICIT_MAX
    if (deficit > deficitMax) {
      deficit = deficitMax
      recortado = true
    }
    if (gasto - deficit < minimo) {
      deficit = Math.max(0, gasto - minimo)
      recortado = true
    }
    kcalExactas = Math.max(minimo, gasto - deficit)
    ritmoReal = (deficit * 7) / KCAL_POR_KG
  }

  const kcal = redondearDecena(kcalExactas)
  const macros = repartirMacros(kcal, e.objetivo, e.pesoKg, e.alturaCm)

  let semanas: number | null = null
  let fechaObjetivo: Date | null = null
  if (e.objetivo !== 'mantener' && ritmoReal > 0.001) {
    semanas = Math.abs(e.pesoKg - e.pesoObjetivo) / ritmoReal
    fechaObjetivo = new Date(hoy.getTime() + semanas * 7 * 24 * 3600 * 1000)
  }

  if (recortado) {
    const r = Math.round(ritmoReal * 100) / 100
    mensaje =
      ritmoReal > 0.001
        ? `Hemos ajustado tu ritmo a ${r.toFixed(2).replace('.', ',')} kg por semana para que comas lo suficiente y lo mantengas sin pasarlo mal.`
        : 'Con tu gasto actual no es seguro comer menos. Te proponemos mantener y sumar algo de actividad.'
  }

  return {
    basal: Math.round(basal),
    gasto: Math.round(gasto),
    kcal,
    ...macros,
    ritmoReal,
    semanas,
    fechaObjetivo,
    recortado,
    mensaje,
  }
}
