import { Barcode, KeyRound } from 'lucide-react'
import { useNav } from '../nav'
import { BotonPrincipal, Cabecera, Pantalla } from '../components/ui'
import { guardarAjustes } from '../db'
import { useAjustes } from '../hooks'

export default function SinClave() {
  const nav = useNav()
  const ajustes = useAjustes()
  const gemini = ajustes.proveedor === 'gemini'
  const pasos = gemini
    ? [
        <>
          Entra en <b>aistudio.google.com</b> con tu cuenta de Google.
        </>,
        <>
          Pulsa <b>Get API key</b> → <b>Create API key</b>. Es gratis y no pide tarjeta.
        </>,
        <>
          Copia la clave (empieza por <span className="font-mono text-[13px]">AIza</span>).
        </>,
        <>Pégala en Ajustes → IA. Se guarda solo en este iPhone.</>,
      ]
    : [
        <>
          Entra en <b>console.anthropic.com</b> y crea una cuenta (es distinta de la suscripción de Claude).
        </>,
        <>Añade algo de saldo en «Billing». Cada foto cuesta céntimos o menos.</>,
        <>
          Ve a «API Keys», pulsa <b>Create Key</b> y copia la clave (empieza por <span className="font-mono text-[13px]">sk-ant-</span>).
        </>,
        <>Pégala en Ajustes → IA. Se guarda solo en este iPhone.</>,
      ]
  return (
    <Pantalla desde="abajo">
      <Cabecera onAtras={nav.cerrar} />
      <div className="scroll flex-1 px-6">
        <div className="mx-auto mt-2 flex h-20 w-20 items-center justify-center rounded-[24px] bg-white shadow-[0_8px_30px_rgba(0,0,0,.08)]">
          <KeyRound size={36} />
        </div>
        <h1 className="mt-5 text-center text-[26px] font-bold leading-tight tracking-tight">Conecta la IA para analizar tus comidas</h1>
        <p className="mt-2 text-center text-[15px] text-gris">
          {gemini ? 'Con Gemini, de Google, es gratis: solo necesitas una clave.' : 'Bocado usará Claude, de Anthropic (de pago, según el uso).'}
        </p>
        <div className="tarjeta mt-6 flex flex-col gap-4 p-5">
          {pasos.map((p, i) => (
            <div key={i} className="flex gap-3">
              <span className="tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black text-[14px] font-bold text-white">{i + 1}</span>
              <p className="text-[15px] leading-snug">{p}</p>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => guardarAjustes({ proveedor: gemini ? 'claude' : 'gemini' })}
          className="presionable mx-auto mt-4 block text-[14px] font-semibold text-[#555] underline-offset-2"
        >
          {gemini ? 'Prefiero usar Claude (de pago)' : 'Prefiero usar Gemini (gratis)'}
        </button>
        <button
          type="button"
          onClick={() => nav.reemplazar({ tipo: 'escanear', modo: 'barras' })}
          className="presionable mx-auto mt-4 flex items-center gap-2 text-[15px] font-semibold text-[#555]"
        >
          <Barcode size={18} /> Mientras tanto, escanear un código de barras
        </button>
      </div>
      <div className="shrink-0 px-6 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        <BotonPrincipal onClick={() => nav.irAPestana('ajustes')}>Ir a Ajustes</BotonPrincipal>
      </div>
    </Pantalla>
  )
}
