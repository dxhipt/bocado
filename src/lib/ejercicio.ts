import type { Intensidad, TipoEjercicio } from '../db'

/** Tabla MET aproximada (Compendium of Physical Activities) */
export const MET: Record<TipoEjercicio, Record<Intensidad, number>> = {
  correr: { baja: 7.0, media: 9.8, alta: 11.5 },
  caminar: { baja: 2.8, media: 3.5, alta: 5.0 },
  pesas: { baja: 3.5, media: 5.0, alta: 6.0 },
  bici: { baja: 4.0, media: 6.8, alta: 10.0 },
  otro: { baja: 3.0, media: 5.0, alta: 7.0 },
}

export const NOMBRE_EJERCICIO: Record<TipoEjercicio, string> = {
  correr: 'Correr',
  caminar: 'Caminar',
  pesas: 'Pesas',
  bici: 'Bici',
  otro: 'Otro',
}

export const NOMBRE_INTENSIDAD: Record<Intensidad, string> = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
}

export function kcalEjercicio(tipo: TipoEjercicio, intensidad: Intensidad, minutos: number, pesoKg: number): number {
  return Math.round(MET[tipo][intensidad] * pesoKg * (minutos / 60))
}
