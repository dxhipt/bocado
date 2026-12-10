import { db } from '../db'

export interface Copia {
  app: 'bocado'
  version: 1
  creada: string
  conFotos: boolean
  perfil: unknown[]
  ajustes: unknown[]
  comidas: unknown[]
  ejercicios: unknown[]
  pesos: unknown[]
  agua: unknown[]
  recetas?: unknown[] // desde la versión con recetas (las copias antiguas no lo traen)
}

export async function exportar(conFotos: boolean, incluirClave: boolean): Promise<Blob> {
  const [perfil, ajustes, comidas, ejercicios, pesos, agua, recetas] = await Promise.all([
    db.perfil.toArray(),
    db.ajustes.toArray(),
    db.comidas.toArray(),
    db.ejercicios.toArray(),
    db.pesos.toArray(),
    db.agua.toArray(),
    db.recetas.toArray(),
  ])
  const copia: Copia = {
    app: 'bocado',
    version: 1,
    creada: new Date().toISOString(),
    conFotos,
    perfil,
    ajustes: ajustes.map((a) => (incluirClave ? a : { ...a, apiKey: '', geminiKey: '' })),
    comidas: comidas.map((c) => (conFotos ? c : { ...c, foto: undefined, miniatura: undefined })),
    ejercicios,
    pesos,
    agua,
    recetas: recetas.map((r) => (conFotos ? r : { ...r, miniatura: undefined })),
  }
  return new Blob([JSON.stringify(copia)], { type: 'application/json' })
}

export async function importar(archivo: File): Promise<void> {
  let datos: Copia
  try {
    datos = JSON.parse(await archivo.text())
  } catch {
    throw new Error('El archivo no es una copia válida.')
  }
  if (datos?.app !== 'bocado') throw new Error('Este archivo no es una copia de Bocado.')
  await db.transaction('rw', [db.perfil, db.ajustes, db.comidas, db.ejercicios, db.pesos, db.agua, db.recetas], async () => {
    const actuales = await db.ajustes.get(1)
    await Promise.all([db.perfil.clear(), db.ajustes.clear(), db.comidas.clear(), db.ejercicios.clear(), db.pesos.clear(), db.agua.clear(), db.recetas.clear()])
    await db.perfil.bulkPut(datos.perfil as never[])
    // Si la copia no trae claves, conservamos las que ya hay en este iPhone
    await db.ajustes.bulkPut(
      (datos.ajustes as { apiKey?: string; geminiKey?: string }[]).map((a) => ({
        ...a,
        apiKey: a.apiKey || actuales?.apiKey || '',
        geminiKey: a.geminiKey || actuales?.geminiKey || '',
      })) as never[],
    )
    await db.comidas.bulkPut(datos.comidas as never[])
    await db.ejercicios.bulkPut(datos.ejercicios as never[])
    await db.pesos.bulkPut(datos.pesos as never[])
    await db.agua.bulkPut(datos.agua as never[])
    await db.recetas.bulkPut((datos.recetas ?? []) as never[])
  })
}

export async function borrarTodo() {
  await db.delete()
  location.reload()
}

export async function descargar(blob: Blob, nombre: string) {
  const archivo = new File([blob], nombre, { type: blob.type })
  // En iPhone, la hoja de compartir permite "Guardar en Archivos"
  if (navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: nombre })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
