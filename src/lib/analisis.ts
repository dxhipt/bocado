import { useEffect, useState } from 'react'
import { db, obtenerAjustes, type Comida } from '../db'
import { analizarFoto, analizarTexto, ErrorIA, type ResultadoComida } from './ia'
import { claveDia } from './fechas'
import { prepararFoto } from './imagen'

// Progreso simulado (0–100) de cada análisis en curso, solo en memoria
const progreso = new Map<number, number>()
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((f) => f())

export function useProgreso(id?: number): number {
  const [, set] = useState(0)
  useEffect(() => {
    const f = () => set((n) => n + 1)
    oyentes.add(f)
    return () => {
      oyentes.delete(f)
    }
  }, [])
  return id != null ? (progreso.get(id) ?? 0) : 0
}

function animarProgreso(id: number) {
  progreso.set(id, 2)
  avisar()
  const t = setInterval(() => {
    const p = progreso.get(id) ?? 0
    // Se acerca a 95 % cada vez más despacio
    progreso.set(id, Math.min(95, p + Math.max(0.4, (95 - p) * 0.06)))
    avisar()
  }, 250)
  return () => {
    clearInterval(t)
    progreso.delete(id)
    avisar()
  }
}

function aplicar(r: ResultadoComida): Partial<Comida> {
  if (!r.es_comida) return { estado: 'no-comida', nombre: 'No parece comida', items: [], nota: r.nota, error: undefined }
  return { estado: 'listo', nombre: r.nombre, items: r.items, confianza: r.confianza, nota: r.nota, error: undefined }
}

export async function ejecutarAnalisis(id: number) {
  const comida = await db.comidas.get(id)
  if (!comida) return
  await db.comidas.update(id, { estado: 'analizando', error: undefined })
  const parar = animarProgreso(id)
  try {
    const { apiKey, modelo } = await obtenerAjustes()
    const r = comida.foto ? await analizarFoto(apiKey, modelo, comida.foto) : await analizarTexto(apiKey, modelo, comida.descripcion ?? '')
    progreso.set(id, 100)
    avisar()
    await db.comidas.update(id, aplicar(r))
  } catch (e) {
    const mensaje = e instanceof ErrorIA ? e.message : 'No se pudo analizar. Reinténtalo.'
    await db.comidas.update(id, { estado: 'error', error: mensaje })
  } finally {
    parar()
  }
}

/** Crea la tarjeta "Analizando…" con la foto y lanza el análisis sin bloquear */
export async function registrarFoto(origen: Blob | string): Promise<number> {
  const { foto, miniatura } = await prepararFoto(origen)
  const ahora = Date.now()
  const id = (await db.comidas.add({
    fecha: claveDia(new Date(ahora)),
    hora: ahora,
    nombre: 'Analizando…',
    items: [],
    raciones: 1,
    estado: 'analizando',
    origen: 'foto',
    foto,
    miniatura,
  })) as number
  void ejecutarAnalisis(id)
  return id
}

/** Analiza una descripción y devuelve el id cuando termina (lanza ErrorIA si falla) */
export async function registrarTexto(descripcion: string, fecha = claveDia()): Promise<number> {
  const { apiKey, modelo } = await obtenerAjustes()
  const r = await analizarTexto(apiKey, modelo, descripcion)
  if (!r.es_comida) throw new ErrorIA(r.nota || 'Eso no parece comida. Prueba a describirlo de otra forma.', false)
  const ahora = Date.now()
  return (await db.comidas.add({
    fecha,
    hora: ahora,
    raciones: 1,
    origen: 'texto',
    descripcion,
    items: [],
    ...aplicar(r),
  } as Comida)) as number
}

/** Al abrir la app, los análisis que quedaron a medias (app cerrada) se relanzan */
export async function reanudarPendientes() {
  const pendientes = await db.comidas.where('estado').equals('analizando').toArray()
  for (const c of pendientes) if (c.id != null) void ejecutarAnalisis(c.id)
}
