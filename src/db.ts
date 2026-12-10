import Dexie, { type EntityTable } from 'dexie'

export type Sexo = 'hombre' | 'mujer' | 'otro'
export type Entrenos = '0-2' | '3-5' | '6+'
export type Objetivo = 'perder' | 'mantener' | 'ganar'

export interface Metas {
  kcal: number
  proteina: number
  carbohidratos: number
  grasas: number
}

export interface Perfil {
  id: 1
  sexo: Sexo
  entrenos: Entrenos
  alturaCm: number
  pesoKg: number
  nacimiento: string // AAAA-MM-DD
  objetivo: Objetivo
  pesoObjetivo: number
  ritmo: number // kg/semana
  metas: Metas
  modoMetas: 'auto' | 'manual'
  creado: number
}

export type Proveedor = 'gemini' | 'claude'

export interface Ajustes {
  id: 1
  proveedor: Proveedor
  apiKey: string // Claude (Anthropic)
  modelo: string // Claude
  geminiKey: string
  geminiModelo: string
  aguaObjetivoMl: number
  vasoMl: number
  sumarEjercicio: boolean
}

export interface Ingrediente {
  nombre: string
  cantidad: string
  kcal: number
  proteina: number
  carbohidratos: number
  grasas: number
}

export type EstadoAnalisis = 'analizando' | 'listo' | 'error' | 'no-comida'

export interface Comida {
  id?: number
  fecha: string // AAAA-MM-DD (día local)
  hora: number // timestamp
  nombre: string
  items: Ingrediente[]
  raciones: number
  estado: EstadoAnalisis
  origen: 'foto' | 'texto' | 'barras' | 'receta'
  foto?: string // data URL JPEG (máx. 1568 px)
  miniatura?: string // data URL JPEG (~400 px)
  descripcion?: string
  confianza?: 'alta' | 'media' | 'baja'
  nota?: string
  error?: string
}

export type TipoEjercicio = 'correr' | 'caminar' | 'pesas' | 'bici' | 'otro'
export type Intensidad = 'baja' | 'media' | 'alta'

export interface Ejercicio {
  id?: number
  fecha: string
  hora: number
  tipo: TipoEjercicio
  nombre: string
  intensidad: Intensidad
  minutos: number
  kcal: number
  descripcion?: string
}

export interface Peso {
  id?: number
  fecha: string
  hora: number
  kg: number
}

export interface Agua {
  fecha: string
  ml: number
}

export type Dificultad = 'facil' | 'media' | 'dificil'

export interface Receta {
  id?: number
  creada: number
  titulo: string
  emoji: string
  descripcion: string
  raciones: number
  minutos: number
  dificultad: Dificultad
  ingredientes: { nombre: string; cantidad: string }[]
  pasos: { texto: string; minutos: number }[]
  nutricion: { kcal: number; proteina: number; carbohidratos: number; grasas: number } // por ración
  consejo: string
  miniatura?: string // foto de los ingredientes, si se escanearon
}

export const MODELO_POR_DEFECTO ='claude-sonnet-5-5'
export const MODELO_GEMINI_POR_DEFECTO = 'gemini-3.5-flash-lite'

export const AJUSTES_INICIALES: Ajustes = {
  id: 1,
  proveedor: 'gemini',
  apiKey: '',
  modelo: MODELO_POR_DEFECTO,
  geminiKey: '',
  geminiModelo: MODELO_GEMINI_POR_DEFECTO,
  aguaObjetivoMl: 2000,
  vasoMl: 250,
  sumarEjercicio: false,
}

export const db = new Dexie('bocado') as Dexie & {
  perfil: EntityTable<Perfil, 'id'>
  ajustes: EntityTable<Ajustes, 'id'>
  comidas: EntityTable<Comida, 'id'>
  ejercicios: EntityTable<Ejercicio, 'id'>
  pesos: EntityTable<Peso, 'id'>
  agua: EntityTable<Agua, 'fecha'>
  recetas: EntityTable<Receta, 'id'>
}

db.version(1).stores({
  perfil: 'id',
  ajustes: 'id',
  comidas: '++id, fecha, hora, estado',
  ejercicios: '++id, fecha, hora',
  pesos: '++id, fecha, hora',
  agua: 'fecha',
})

// v2: recetas guardadas (las tablas anteriores no cambian)
db.version(2).stores({
  recetas: '++id, creada',
})

/** Rellena valores por defecto. Quien ya tenía clave de Claude (antes de existir Gemini) sigue con Claude. */
export function normalizarAjustes(guardados?: Partial<Ajustes>): Ajustes {
  const a = { ...AJUSTES_INICIALES, ...(guardados ?? {}) }
  if (!guardados?.proveedor && guardados?.apiKey) a.proveedor = 'claude'
  return a
}

export async function obtenerAjustes(): Promise<Ajustes> {
  return normalizarAjustes(await db.ajustes.get(1))
}

export async function guardarAjustes(cambios: Partial<Ajustes>) {
  const actual = await obtenerAjustes()
  await db.ajustes.put({ ...actual, ...cambios, id: 1 })
}

export async function pedirAlmacenamientoPersistente() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch {
    /* sin soporte */
  }
}
