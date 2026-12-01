import type { Ajustes, Ingrediente, Intensidad } from '../db'
import { ErrorIA, type Parte } from './ia-tipos'

export { ErrorIA, type Parte }

export interface ResultadoComida {
  es_comida: boolean
  nombre: string
  items: Ingrediente[]
  confianza: 'alta' | 'media' | 'baja'
  nota: string
}

export interface ResultadoEjercicio {
  nombre: string
  minutos: number
  intensidad: Intensidad
  kcal: number
}

/** Lo que necesita la IA de los ajustes */
export type ConfigIA = Pick<Ajustes, 'proveedor' | 'apiKey' | 'modelo' | 'geminiKey' | 'geminiModelo'>

export function claveActiva(a: ConfigIA): string {
  return a.proveedor === 'gemini' ? a.geminiKey : a.apiKey
}

export function tieneClave(a: ConfigIA): boolean {
  return !!claveActiva(a).trim()
}

const ESQUEMA_COMIDA = {
  type: 'object',
  additionalProperties: false,
  required: ['es_comida', 'nombre', 'items', 'confianza', 'nota'],
  properties: {
    es_comida: { type: 'boolean', description: 'false si la imagen o el texto no muestran comida o bebida' },
    nombre: { type: 'string', description: 'Nombre corto del plato en español de España' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['nombre', 'cantidad', 'kcal', 'proteina', 'carbohidratos', 'grasas'],
        properties: {
          nombre: { type: 'string' },
          cantidad: { type: 'string', description: 'Cantidad estimada, p. ej. "150 g" o "1 cucharada (10 ml)"' },
          kcal: { type: 'number' },
          proteina: { type: 'number', description: 'gramos' },
          carbohidratos: { type: 'number', description: 'gramos' },
          grasas: { type: 'number', description: 'gramos' },
        },
      },
    },
    confianza: { type: 'string', enum: ['alta', 'media', 'baja'] },
    nota: { type: 'string', description: 'Una frase con los supuestos principales' },
  },
} as const

const ESQUEMA_EJERCICIO = {
  type: 'object',
  additionalProperties: false,
  required: ['nombre', 'minutos', 'intensidad', 'kcal'],
  properties: {
    nombre: { type: 'string', description: 'Nombre corto de la actividad en español' },
    minutos: { type: 'number' },
    intensidad: { type: 'string', enum: ['baja', 'media', 'alta'] },
    kcal: { type: 'number', description: 'kcal quemadas estimadas' },
  },
} as const

const SISTEMA_COMIDA = `Eres un nutricionista experto que estima calorías y macronutrientes a partir de fotos o descripciones de comida, para una app de seguimiento en España.

Cómo trabajar:
- Separa el plato en sus componentes (proteína, guarnición, salsa, pan, bebida…) y devuelve cada uno como un ítem.
- Estima las raciones con referencias visuales: tamaño del plato (unos 26 cm), cubiertos, vasos, manos, envases.
- Incluye siempre lo que suele pasar desapercibido: aceite de cocinar o de aliñar, mantequilla, salsas, pan y bebidas si se ven o se mencionan.
- Si se ve una etiqueta nutricional, úsala por encima de cualquier estimación.
- Si dudas, usa raciones típicas de España.
- Los valores son por la cantidad que aparece (no por 100 g). Redondea kcal a enteros y macros a 1 decimal.
- "nombre" del plato: corto y natural en español de España (p. ej. "Tortilla de patatas con pan").
- "nota": una sola frase con los supuestos importantes (p. ej. "Supongo una cucharada de aceite para freír").
- Si no hay comida ni bebida, pon es_comida en false, items vacío y explica en la nota qué ves.`

const SISTEMA_EJERCICIO = `Estimas las calorías quemadas en una actividad física descrita por el usuario. Usa valores MET del Compendium of Physical Activities, el peso indicado y la duración. Si no se indica la duración, supón una razonable. Responde en español de España.`

async function pedir<T>(config: ConfigIA, sistema: string, esquema: object, partes: Parte[]): Promise<T> {
  const clave = claveActiva(config).trim()
  if (!clave) throw new ErrorIA('Falta la clave de API. Añádela en Ajustes.', false)
  // Cada proveedor se carga solo cuando se usa
  const texto =
    config.proveedor === 'gemini'
      ? await (await import('./ia-gemini')).pedirGemini(clave, config.geminiModelo, sistema, esquema, partes)
      : await (await import('./ia-claude')).pedirClaude(clave, config.modelo, sistema, esquema, partes)
  try {
    return JSON.parse(texto) as T
  } catch {
    throw new ErrorIA('La respuesta de la IA no se pudo leer. Reinténtalo.')
  }
}

function limpiar(r: ResultadoComida): ResultadoComida {
  const num = (n: unknown) => Math.max(0, Number(n) || 0)
  return {
    ...r,
    nombre: r.nombre?.trim() || 'Comida',
    items: (r.items ?? []).map((i) => ({
      nombre: i.nombre,
      cantidad: i.cantidad,
      kcal: Math.round(num(i.kcal)),
      proteina: Math.round(num(i.proteina) * 10) / 10,
      carbohidratos: Math.round(num(i.carbohidratos) * 10) / 10,
      grasas: Math.round(num(i.grasas) * 10) / 10,
    })),
  }
}

export async function analizarFoto(config: ConfigIA, foto: string): Promise<ResultadoComida> {
  const r = await pedir<ResultadoComida>(config, SISTEMA_COMIDA, ESQUEMA_COMIDA, [
    { tipo: 'imagen', dataUrl: foto },
    { tipo: 'texto', texto: 'Analiza esta comida y desglósala en ingredientes con sus calorías y macros.' },
  ])
  return limpiar(r)
}

export async function analizarTexto(config: ConfigIA, descripcion: string): Promise<ResultadoComida> {
  const r = await pedir<ResultadoComida>(config, SISTEMA_COMIDA, ESQUEMA_COMIDA, [
    { tipo: 'texto', texto: `Esto es lo que he comido:\n\n${descripcion}\n\nDesglósalo en ingredientes con sus calorías y macros.` },
  ])
  return limpiar(r)
}

export async function corregirAnalisis(
  config: ConfigIA,
  anterior: { nombre: string; items: Ingrediente[] },
  correccion: string,
  foto?: string,
  descripcion?: string,
): Promise<ResultadoComida> {
  const partes: Parte[] = []
  if (foto) partes.push({ tipo: 'imagen', dataUrl: foto })
  partes.push({
    tipo: 'texto',
    texto:
      (descripcion ? `Descripción original de la comida: ${descripcion}\n\n` : '') +
      `Tu análisis anterior fue:\n${JSON.stringify(anterior, null, 2)}\n\n` +
      `El usuario lo corrige así: "${correccion}"\n\n` +
      'Rehaz el análisis completo teniendo en cuenta la corrección.',
  })
  const r = await pedir<ResultadoComida>(config, SISTEMA_COMIDA, ESQUEMA_COMIDA, partes)
  return limpiar(r)
}

export async function estimarEjercicio(config: ConfigIA, descripcion: string, pesoKg: number): Promise<ResultadoEjercicio> {
  const r = await pedir<ResultadoEjercicio>(config, SISTEMA_EJERCICIO, ESQUEMA_EJERCICIO, [
    { tipo: 'texto', texto: `Peso: ${pesoKg} kg.\nActividad: ${descripcion}` },
  ])
  return { ...r, kcal: Math.round(Math.max(0, r.kcal)), minutos: Math.round(Math.max(1, r.minutos)) }
}
