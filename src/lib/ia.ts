import Anthropic from '@anthropic-ai/sdk'
import type { BetaContentBlockParam, BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import type { Ingrediente, Intensidad } from '../db'
import { base64DeDataUrl } from './imagen'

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

/** Error con mensaje ya listo para mostrar al usuario */
export class ErrorIA extends Error {
  reintentable: boolean
  constructor(mensaje: string, reintentable = true) {
    super(mensaje)
    this.reintentable = reintentable
  }
}

// Modelos que aceptan el reintento automático en otro modelo si el primero rechaza la petición
const ADMITEN_FALLBACK = new Set(['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5'])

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

function cliente(apiKey: string) {
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 120_000 })
}

function traducirError(e: unknown): ErrorIA {
  if (e instanceof ErrorIA) return e
  if (!navigator.onLine) return new ErrorIA('Sin conexión. Revisa tu internet y vuelve a intentarlo.')
  if (e instanceof Anthropic.AuthenticationError) return new ErrorIA('La clave de API no es válida. Revísala en Ajustes.', false)
  if (e instanceof Anthropic.PermissionDeniedError) return new ErrorIA('Tu clave no tiene permiso para usar este modelo. Revisa la clave o el modelo en Ajustes.', false)
  if (e instanceof Anthropic.NotFoundError) return new ErrorIA('El modelo configurado no existe. Cámbialo en Ajustes.', false)
  if (e instanceof Anthropic.RateLimitError) return new ErrorIA('Has alcanzado el límite de uso de la API. Espera un minuto y reinténtalo.')
  if (e instanceof Anthropic.BadRequestError) {
    if (/credit|balance|billing/i.test(e.message)) return new ErrorIA('Tu cuenta de Anthropic no tiene saldo. Añade crédito en console.anthropic.com.', false)
    return new ErrorIA('La API rechazó la petición. Prueba con otra foto o reinténtalo.')
  }
  if (e instanceof Anthropic.APIConnectionTimeoutError) return new ErrorIA('La IA ha tardado demasiado. Reinténtalo.')
  if (e instanceof Anthropic.APIConnectionError) return new ErrorIA('No se pudo conectar con la IA. Revisa tu conexión.')
  if (e instanceof Anthropic.InternalServerError) return new ErrorIA('El servicio de IA está saturado ahora mismo. Reinténtalo en un momento.')
  if (e instanceof Anthropic.APIError) return new ErrorIA('Error de la IA. Reinténtalo.')
  return new ErrorIA('No se pudo analizar. Reinténtalo.')
}

async function pedir<T>(apiKey: string, modelo: string, sistema: string, esquema: object, contenido: BetaContentBlockParam[]): Promise<T> {
  if (!apiKey) throw new ErrorIA('Falta la clave de API. Añádela en Ajustes.', false)
  let respuesta: BetaMessage
  try {
    const fallback = ADMITEN_FALLBACK.has(modelo)
    respuesta = await cliente(apiKey).beta.messages.create({
      model: modelo,
      max_tokens: 16000,
      system: sistema,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: esquema as Record<string, unknown> } },
      messages: [{ role: 'user', content: contenido }],
      ...(fallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
    })
  } catch (e) {
    throw traducirError(e)
  }
  if (respuesta.stop_reason === 'refusal') throw new ErrorIA('La IA no ha podido analizar esto. Prueba con otra foto o descripción.')
  if (respuesta.stop_reason === 'max_tokens') throw new ErrorIA('La respuesta de la IA salió cortada. Reinténtalo.')
  const texto = respuesta.content.find((b) => b.type === 'text')
  if (!texto || texto.type !== 'text') throw new ErrorIA('La IA no devolvió resultados. Reinténtalo.')
  try {
    return JSON.parse(texto.text) as T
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

const imagen = (dataUrl: string): BetaContentBlockParam => ({
  type: 'image',
  source: { type: 'base64', media_type: 'image/jpeg', data: base64DeDataUrl(dataUrl) },
})

export async function analizarFoto(apiKey: string, modelo: string, foto: string): Promise<ResultadoComida> {
  const r = await pedir<ResultadoComida>(apiKey, modelo, SISTEMA_COMIDA, ESQUEMA_COMIDA, [
    imagen(foto),
    { type: 'text', text: 'Analiza esta comida y desglósala en ingredientes con sus calorías y macros.' },
  ])
  return limpiar(r)
}

export async function analizarTexto(apiKey: string, modelo: string, descripcion: string): Promise<ResultadoComida> {
  const r = await pedir<ResultadoComida>(apiKey, modelo, SISTEMA_COMIDA, ESQUEMA_COMIDA, [
    { type: 'text', text: `Esto es lo que he comido:\n\n${descripcion}\n\nDesglósalo en ingredientes con sus calorías y macros.` },
  ])
  return limpiar(r)
}

export async function corregirAnalisis(
  apiKey: string,
  modelo: string,
  anterior: { nombre: string; items: Ingrediente[] },
  correccion: string,
  foto?: string,
  descripcion?: string,
): Promise<ResultadoComida> {
  const contenido: BetaContentBlockParam[] = []
  if (foto) contenido.push(imagen(foto))
  contenido.push({
    type: 'text',
    text:
      (descripcion ? `Descripción original de la comida: ${descripcion}\n\n` : '') +
      `Tu análisis anterior fue:\n${JSON.stringify(anterior, null, 2)}\n\n` +
      `El usuario lo corrige así: "${correccion}"\n\n` +
      'Rehaz el análisis completo teniendo en cuenta la corrección.',
  })
  const r = await pedir<ResultadoComida>(apiKey, modelo, SISTEMA_COMIDA, ESQUEMA_COMIDA, contenido)
  return limpiar(r)
}

export async function estimarEjercicio(apiKey: string, modelo: string, descripcion: string, pesoKg: number): Promise<ResultadoEjercicio> {
  const r = await pedir<ResultadoEjercicio>(apiKey, modelo, SISTEMA_EJERCICIO, ESQUEMA_EJERCICIO, [
    { type: 'text', text: `Peso: ${pesoKg} kg.\nActividad: ${descripcion}` },
  ])
  return { ...r, kcal: Math.round(Math.max(0, r.kcal)), minutos: Math.round(Math.max(1, r.minutos)) }
}
