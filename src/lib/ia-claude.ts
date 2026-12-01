import Anthropic from '@anthropic-ai/sdk'
import type { BetaContentBlockParam, BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import { base64DeDataUrl } from './imagen'
import { ErrorIA, type Parte } from './ia-tipos'

// Modelos que aceptan el reintento automático en otro modelo si el primero rechaza la petición
const ADMITEN_FALLBACK = new Set(['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5'])

function traducirError(e: unknown): ErrorIA {
  if (e instanceof ErrorIA) return e
  if (!navigator.onLine) return new ErrorIA('Sin conexión. Revisa tu internet y vuelve a intentarlo.')
  if (e instanceof Anthropic.AuthenticationError) return new ErrorIA('La clave de API de Claude no es válida. Revísala en Ajustes.', false)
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

const aBloque = (p: Parte): BetaContentBlockParam =>
  p.tipo === 'imagen'
    ? { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64DeDataUrl(p.dataUrl) } }
    : { type: 'text', text: p.texto }

/** Devuelve el texto JSON de la respuesta */
export async function pedirClaude(apiKey: string, modelo: string, sistema: string, esquema: object, partes: Parte[]): Promise<string> {
  let respuesta: BetaMessage
  try {
    const cliente = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 120_000 })
    respuesta = await cliente.beta.messages.create({
      model: modelo,
      max_tokens: 16000,
      system: sistema,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: esquema as Record<string, unknown> } },
      messages: [{ role: 'user', content: partes.map(aBloque) }],
      ...(ADMITEN_FALLBACK.has(modelo) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
    })
  } catch (e) {
    throw traducirError(e)
  }
  if (respuesta.stop_reason === 'refusal') throw new ErrorIA('La IA no ha podido analizar esto. Prueba con otra foto o descripción.')
  if (respuesta.stop_reason === 'max_tokens') throw new ErrorIA('La respuesta de la IA salió cortada. Reinténtalo.')
  const texto = respuesta.content.find((b) => b.type === 'text')
  if (!texto || texto.type !== 'text') throw new ErrorIA('La IA no devolvió resultados. Reinténtalo.')
  return texto.text
}
