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

// ───────────────────────── Recetas ─────────────────────────

export interface ResultadoIngredientes {
  ingredientes: string[]
  sugerencias: { nombre: string; motivo: string }[]
  nota: string
}

export interface RecetaGenerada {
  titulo: string
  emoji: string
  descripcion: string
  raciones: number
  minutos: number
  dificultad: 'facil' | 'media' | 'dificil'
  ingredientes: { nombre: string; cantidad: string }[]
  pasos: { texto: string; minutos: number }[]
  nutricion: { kcal: number; proteina: number; carbohidratos: number; grasas: number }
  consejo: string
}

const ESQUEMA_INGREDIENTES = {
  type: 'object',
  additionalProperties: false,
  required: ['ingredientes', 'sugerencias', 'nota'],
  properties: {
    ingredientes: { type: 'array', items: { type: 'string' }, description: 'Ingredientes reconocidos, nombre corto en español de España' },
    sugerencias: {
      type: 'array',
      description: 'Entre 4 y 8 condimentos o extras que harían el plato más rico y saludable',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['nombre', 'motivo'],
        properties: {
          nombre: { type: 'string' },
          motivo: { type: 'string', description: 'Por qué mejora el plato, en pocas palabras' },
        },
      },
    },
    nota: { type: 'string', description: 'Vacía si todo va bien; si no se ve comida, explícalo' },
  },
} as const

const ESQUEMA_RECETA = {
  type: 'object',
  additionalProperties: false,
  required: ['titulo', 'emoji', 'descripcion', 'raciones', 'minutos', 'dificultad', 'ingredientes', 'pasos', 'nutricion', 'consejo'],
  properties: {
    titulo: { type: 'string' },
    emoji: { type: 'string', description: 'Un solo emoji que represente el plato' },
    descripcion: { type: 'string', description: 'Una o dos frases apetecibles' },
    raciones: { type: 'integer' },
    minutos: { type: 'integer', description: 'Tiempo total' },
    dificultad: { type: 'string', enum: ['facil', 'media', 'dificil'] },
    ingredientes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['nombre', 'cantidad'],
        properties: { nombre: { type: 'string' }, cantidad: { type: 'string', description: 'p. ej. "200 g", "1 cucharada"' } },
      },
    },
    pasos: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['texto', 'minutos'],
        properties: {
          texto: { type: 'string', description: 'Una sola acción clara' },
          minutos: { type: 'integer', description: 'Minutos de espera o cocción de este paso; 0 si no hay' },
        },
      },
    },
    nutricion: {
      type: 'object',
      additionalProperties: false,
      required: ['kcal', 'proteina', 'carbohidratos', 'grasas'],
      description: 'Por ración',
      properties: { kcal: { type: 'number' }, proteina: { type: 'number' }, carbohidratos: { type: 'number' }, grasas: { type: 'number' } },
    },
    consejo: { type: 'string', description: 'Un consejo para que quede mejor o más saludable' },
  },
} as const

const SISTEMA_INGREDIENTES = `Eres un cocinero y nutricionista. Reconoces ingredientes en fotos o listas y propones cómo convertirlos en un plato rico y saludable, al estilo de la cocina casera española.

- "ingredientes": los alimentos que aparecen (en la foto o en el texto), con nombres cortos y naturales en español de España. Sin cantidades.
- "sugerencias": entre 4 y 8 extras que no estén ya en la lista: hierbas, especias, ácidos (limón, vinagre), aromáticos (ajo, cebolla), verduras o semillas que aporten sabor sin añadir mucha grasa ni azúcar. Prioriza cosas habituales en una cocina española.
- Si no se ve comida, deja las listas vacías y explícalo en "nota".`

const SISTEMA_RECETA = `Eres un cocinero y nutricionista que crea recetas caseras, ricas y saludables, en español de España y con medidas métricas.

- Usa como base los ingredientes indicados y añade los extras elegidos. Puedes usar básicos de despensa (sal, pimienta, aceite de oliva, agua) aunque no estén en la lista.
- Elige técnicas saludables (plancha, horno, vapor, salteado con poco aceite) y cantidades realistas para las raciones pedidas.
- Pasos claros, en orden y con una sola acción cada uno, pensados para seguirlos con el móvil en la cocina. Indica temperaturas y señales de punto ("hasta que esté dorado").
- La nutrición es por ración, estimada.
- Respeta cualquier preferencia del usuario (sin gluten, vegetariano, rápido, al horno…).`

export async function identificarIngredientes(config: ConfigIA, entrada: { foto?: string; texto?: string }): Promise<ResultadoIngredientes> {
  const partes: Parte[] = []
  if (entrada.foto) partes.push({ tipo: 'imagen', dataUrl: entrada.foto })
  partes.push({
    tipo: 'texto',
    texto: entrada.texto?.trim()
      ? `${entrada.foto ? 'Además de lo que se ve en la foto, tengo' : 'Tengo estos ingredientes'}: ${entrada.texto.trim()}`
      : 'Dime qué ingredientes ves en la foto y qué añadirías.',
  })
  const r = await pedir<ResultadoIngredientes>(config, SISTEMA_INGREDIENTES, ESQUEMA_INGREDIENTES, partes)
  const limpio = (s: string) => s.trim().replace(/\s+/g, ' ')
  return {
    ingredientes: [...new Set((r.ingredientes ?? []).map(limpio).filter(Boolean))],
    sugerencias: (r.sugerencias ?? []).filter((s) => s.nombre?.trim()).map((s) => ({ nombre: limpio(s.nombre), motivo: limpio(s.motivo ?? '') })),
    nota: r.nota?.trim() ?? '',
  }
}

export async function crearReceta(
  config: ConfigIA,
  datos: { ingredientes: string[]; extras: string[]; raciones: number; preferencias: string },
): Promise<RecetaGenerada> {
  const texto =
    `Ingredientes que tengo: ${datos.ingredientes.join(', ')}.\n` +
    (datos.extras.length ? `Quiero añadir también: ${datos.extras.join(', ')}.\n` : '') +
    `Raciones: ${datos.raciones}.\n` +
    (datos.preferencias.trim() ? `Preferencias: ${datos.preferencias.trim()}\n` : '') +
    'Crea la receta.'
  const r = await pedir<RecetaGenerada>(config, SISTEMA_RECETA, ESQUEMA_RECETA, [{ tipo: 'texto', texto }])
  const n = (v: unknown) => Math.max(0, Math.round(Number(v) || 0))
  return {
    ...r,
    titulo: r.titulo?.trim() || 'Receta',
    emoji: r.emoji?.trim() || '🍽️',
    raciones: Math.max(1, n(r.raciones) || datos.raciones),
    minutos: n(r.minutos),
    dificultad: ['facil', 'media', 'dificil'].includes(r.dificultad) ? r.dificultad : 'media',
    ingredientes: (r.ingredientes ?? []).filter((i) => i.nombre?.trim()),
    pasos: (r.pasos ?? []).filter((p) => p.texto?.trim()).map((p) => ({ texto: p.texto.trim(), minutos: n(p.minutos) })),
    nutricion: { kcal: n(r.nutricion?.kcal), proteina: n(r.nutricion?.proteina), carbohidratos: n(r.nutricion?.carbohidratos), grasas: n(r.nutricion?.grasas) },
  }
}
