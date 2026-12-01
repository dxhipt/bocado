import type { Metas, Perfil } from '../db'
import { calcularPlan, type ResultadoPlan } from './plan'
import { edadDesde } from './fechas'

export function planDePerfil(p: Omit<Perfil, 'id' | 'metas' | 'modoMetas' | 'creado'>): ResultadoPlan {
  return calcularPlan({
    sexo: p.sexo,
    edad: edadDesde(p.nacimiento),
    alturaCm: p.alturaCm,
    pesoKg: p.pesoKg,
    entrenos: p.entrenos,
    objetivo: p.objetivo,
    pesoObjetivo: p.objetivo === 'mantener' ? p.pesoKg : p.pesoObjetivo,
    ritmo: p.ritmo,
  })
}

export function metasDePlan(r: ResultadoPlan): Metas {
  return { kcal: r.kcal, proteina: r.proteina, carbohidratos: r.carbohidratos, grasas: r.grasas }
}
