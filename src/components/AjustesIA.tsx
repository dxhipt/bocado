import { useEffect, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { guardarAjustes, MODELO_GEMINI_POR_DEFECTO, MODELO_POR_DEFECTO, type Ajustes, type Proveedor } from '../db'
import { Segmentos, Tarjeta } from './ui'

const MODELOS: Record<Proveedor, { id: string; texto: string; nota: string }[]> = {
  gemini: [
    { id: 'gemini-3.5-flash-lite', texto: '3.5 Flash-Lite', nota: 'Recomendado · rápido' },
    { id: 'gemini-4-hydrogen', texto: '4 Hydrogen', nota: 'Más preciso, más lento' },
  ],
  claude: [
    { id: 'claude-sonnet-5-5', texto: 'Sonnet 5.5', nota: 'Recomendado' },
    { id: 'claude-opus-5-5', texto: 'Opus 5.5', nota: 'Más preciso, más caro' },
    { id: 'claude-haiku-5-5', texto: 'Haiku 5.5', nota: 'Más rápido y barato' },
  ],
}

const CAMPOS = {
  gemini: { clave: 'geminiKey', modelo: 'geminiModelo', porDefecto: MODELO_GEMINI_POR_DEFECTO },
  claude: { clave: 'apiKey', modelo: 'modelo', porDefecto: MODELO_POR_DEFECTO },
} as const

/** Sección "IA" de Ajustes: proveedor, clave y modelo. `ajustes` ya cargados de la base de datos. */
export function AjustesIA({ ajustes, aviso }: { ajustes: Ajustes; aviso: (m: string) => void }) {
  const proveedor = ajustes.proveedor
  const campos = CAMPOS[proveedor]
  const [clave, setClave] = useState(ajustes[campos.clave])
  const [modelo, setModelo] = useState(ajustes[campos.modelo])
  const [verClave, setVerClave] = useState(false)

  // Al cambiar de proveedor, mostrar su clave y su modelo
  useEffect(() => {
    setClave(ajustes[CAMPOS[proveedor].clave])
    setModelo(ajustes[CAMPOS[proveedor].modelo])
    setVerClave(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proveedor])

  const guardarClave = async () => {
    const limpia = clave.trim()
    if (limpia === ajustes[campos.clave]) return
    await guardarAjustes({ [campos.clave]: limpia })
    aviso(limpia ? 'Clave guardada en este iPhone' : 'Clave eliminada')
  }
  const guardarModelo = async (m: string) => {
    const limpio = m.trim() || campos.porDefecto
    setModelo(limpio)
    if (limpio !== ajustes[campos.modelo]) {
      await guardarAjustes({ [campos.modelo]: limpio })
      aviso('Modelo guardado')
    }
  }

  return (
    <>
      <Segmentos
        valor={proveedor}
        onCambio={(v) => guardarAjustes({ proveedor: v })}
        opciones={[
          { valor: 'gemini', texto: 'Gemini · gratis' },
          { valor: 'claude', texto: 'Claude · de pago' },
        ]}
      />
      <Tarjeta className="mt-3 p-5">
        <label className="block text-[14px] font-medium text-[#555]">{proveedor === 'gemini' ? 'Clave de API de Gemini' : 'Clave de API de Anthropic'}</label>
        <div className="mt-2 flex items-center gap-2 rounded-2xl bg-[#F4F4F6] pl-4 pr-1">
          <input
            type={verClave ? 'text' : 'password'}
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            onBlur={guardarClave}
            placeholder={proveedor === 'gemini' ? 'AIza…' : 'sk-ant-…'}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="h-12 min-w-0 flex-1 bg-transparent font-mono text-[16px] outline-none"
          />
          <button type="button" aria-label={verClave ? 'Ocultar' : 'Mostrar'} onClick={() => setVerClave(!verClave)} className="flex h-11 w-11 items-center justify-center text-gris">
            {verClave ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>
        <p className="mt-2 text-[12px] leading-snug text-gris">
          {proveedor === 'gemini'
            ? 'Gratis, sin tarjeta: consíguela en aistudio.google.com → Get API key. Tiene un límite de usos al día. En el plan gratuito, Google puede usar las fotos para mejorar sus productos.'
            : 'Consíguela en console.anthropic.com → API Keys. Se paga aparte de la suscripción de Claude, según el uso (céntimos por foto).'}{' '}
          La clave se guarda solo en este iPhone.
        </p>

        <label className="mt-5 block text-[14px] font-medium text-[#555]">Modelo</label>
        <div className="mt-2 flex flex-col gap-2">
          {MODELOS[proveedor].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => guardarModelo(m.id)}
              className={`flex h-12 items-center justify-between rounded-2xl px-4 text-left transition-colors ${modelo === m.id ? 'bg-black text-white' : 'bg-[#F4F4F6]'}`}
            >
              <span className="text-[15px] font-semibold">{m.texto}</span>
              <span className={`text-[12px] ${modelo === m.id ? 'text-white/70' : 'text-gris'}`}>{m.nota}</span>
            </button>
          ))}
          <input
            value={modelo}
            onChange={(e) => setModelo(e.target.value)}
            onBlur={() => guardarModelo(modelo)}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="h-11 rounded-2xl border border-black/[.06] px-4 font-mono text-[16px] text-[#555] outline-none"
            aria-label="ID del modelo"
          />
        </div>
      </Tarjeta>
    </>
  )
}
