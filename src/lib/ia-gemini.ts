import { base64DeDataUrl } from './imagen'
import { ErrorIA, type Parte } from './ia-tipos'

// Endpoint clásico generateContent: la Interactions API exige la cabecera Api-Revision,
// que Google no permite en peticiones desde el navegador (CORS).
const urlModelo = (modelo: string) => `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`

interface ErrorGoogle {
  code?: number
  message?: string
  status?: string
  details?: { reason?: string }[]
}

interface RespuestaGemini {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[]
  promptFeedback?: { blockReason?: string }
  error?: ErrorGoogle
}

function errorDeGemini(estado: number, e?: ErrorGoogle): ErrorIA {
  const motivo = e?.details?.find((d) => d.reason)?.reason ?? ''
  const msg = e?.message ?? ''
  if (motivo === 'API_KEY_INVALID' || /api key/i.test(msg) || estado === 401)
    return new ErrorIA('La clave de Gemini no es válida. Revísala en Ajustes.', false)
  if (estado === 403 || e?.status === 'PERMISSION_DENIED') return new ErrorIA('Tu clave de Gemini no tiene permiso para este modelo. Revisa la clave o el modelo en Ajustes.', false)
  if (estado === 404 || e?.status === 'NOT_FOUND') return new ErrorIA('El modelo de Gemini configurado no existe. Cámbialo en Ajustes.', false)
  if (estado === 429 || e?.status === 'RESOURCE_EXHAUSTED')
    return /day|daily|per_day|PerDay/i.test(msg)
      ? new ErrorIA('Has gastado el uso gratuito de Gemini por hoy. Se renueva cada día (hacia las 9:00 en España).')
      : new ErrorIA('Demasiadas peticiones seguidas a Gemini. Espera un minuto y reinténtalo.')
  if (estado >= 500) return new ErrorIA('Gemini está saturado ahora mismo. Reinténtalo en un momento.')
  return new ErrorIA('Gemini rechazó la petición. Reinténtalo.')
}

const aParte = (p: Parte) =>
  p.tipo === 'imagen' ? { inline_data: { mime_type: 'image/jpeg', data: base64DeDataUrl(p.dataUrl) } } : { text: p.texto }

async function llamar(apiKey: string, modelo: string, cuerpo: object): Promise<{ estado: number; datos: RespuestaGemini }> {
  const control = new AbortController()
  const temporizador = setTimeout(() => control.abort(), 120_000)
  try {
    const r = await fetch(urlModelo(modelo), {
      method: 'POST',
      signal: control.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(cuerpo),
    })
    let datos: RespuestaGemini = {}
    try {
      datos = await r.json()
    } catch {
      /* cuerpo vacío o no JSON */
    }
    return { estado: r.status, datos }
  } catch (e) {
    if (!navigator.onLine) throw new ErrorIA('Sin conexión. Revisa tu internet y vuelve a intentarlo.')
    if ((e as Error).name === 'AbortError') throw new ErrorIA('Gemini ha tardado demasiado. Reinténtalo.')
    throw new ErrorIA('No se pudo conectar con Gemini. Revisa tu conexión.')
  } finally {
    clearTimeout(temporizador)
  }
}

/** Devuelve el texto JSON de la respuesta */
export async function pedirGemini(apiKey: string, modelo: string, sistema: string, esquema: object, partes: Parte[]): Promise<string> {
  const base = {
    system_instruction: { parts: [{ text: sistema }] },
    contents: [{ role: 'user', parts: partes.map(aParte) }],
  }
  let { estado, datos } = await llamar(apiKey, modelo, {
    ...base,
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: esquema },
  })
  // Si el modelo no acepta el esquema JSON, se reintenta pidiendo JSON y describiendo el esquema en el texto
  if (estado === 400 && /schema|Unknown name|responseJsonSchema/i.test(datos.error?.message ?? '')) {
    ;({ estado, datos } = await llamar(apiKey, modelo, {
      ...base,
      contents: [{ role: 'user', parts: [...partes.map(aParte), { text: `Responde solo con JSON que cumpla este JSON Schema:\n${JSON.stringify(esquema)}` }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }))
  }
  if (estado < 200 || estado >= 300 || datos.error) throw errorDeGemini(estado, datos.error)
  if (datos.promptFeedback?.blockReason) throw new ErrorIA('Gemini no ha querido analizar esto. Prueba con otra foto o descripción.')

  const candidato = datos.candidates?.[0]
  const fin = candidato?.finishReason
  if (fin === 'MAX_TOKENS') throw new ErrorIA('La respuesta de Gemini salió cortada. Reinténtalo.')
  if (fin && ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION'].includes(fin))
    throw new ErrorIA('Gemini no ha querido analizar esto. Prueba con otra foto o descripción.')

  const texto = (candidato?.content?.parts ?? [])
    .filter((p) => !p.thought && p.text)
    .map((p) => p.text)
    .join('')
  if (!texto) throw new ErrorIA('Gemini no devolvió resultados. Reinténtalo.')
  return texto
}
