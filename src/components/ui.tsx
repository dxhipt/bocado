import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, Drumstick, Droplet, Wheat } from 'lucide-react'

export const COLOR = {
  proteina: '#E5534B',
  carbohidratos: '#E8A33D',
  grasas: '#4A90E2',
  ok: '#34C759',
  mal: '#FF3B30',
  gris: '#8A8A8E',
  pista: '#EFEFF3',
}

export type Macro = 'proteina' | 'carbohidratos' | 'grasas'

export const NOMBRE_MACRO: Record<Macro, string> = {
  proteina: 'Proteína',
  carbohidratos: 'Carbohidratos',
  grasas: 'Grasas',
}

export function IconoMacro({ macro, size = 16 }: { macro: Macro; size?: number }) {
  const props = { size, color: COLOR[macro], strokeWidth: 2.4 }
  if (macro === 'proteina') return <Drumstick {...props} />
  if (macro === 'carbohidratos') return <Wheat {...props} />
  return <Droplet {...props} fill={COLOR.grasas} />
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <mask id="logo-m">
        <rect width="100" height="100" fill="#fff" />
        <circle cx="74" cy="28" r="12" fill="#000" />
        <circle cx="82" cy="44" r="10" fill="#000" />
        <circle cx="38" cy="42" r="4" fill="#000" />
        <circle cx="56" cy="62" r="4" fill="#000" />
        <circle cx="36" cy="64" r="3" fill="#000" />
      </mask>
      <circle cx="50" cy="52" r="34" fill="#000" mask="url(#logo-m)" />
    </svg>
  )
}

export function Tarjeta({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={`tarjeta presionable block w-full text-left ${className}`}>
        {children}
      </button>
    )
  return <div className={`tarjeta ${className}`}>{children}</div>
}

export function BotonPrincipal({
  children,
  onClick,
  disabled,
  className = '',
  variante = 'negro',
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  className?: string
  variante?: 'negro' | 'blanco'
  type?: 'button' | 'submit'
}) {
  const estilo = variante === 'negro' ? 'bg-black text-white' : 'bg-white text-black border border-black/10'
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`presionable flex h-14 w-full items-center justify-center gap-2 rounded-full text-[17px] font-semibold transition-opacity disabled:opacity-30 ${estilo} ${className}`}
    >
      {children}
    </button>
  )
}

/** Anillo de progreso SVG */
export function Anillo({
  valor,
  size = 120,
  grosor = 10,
  color = '#000',
  pista = COLOR.pista,
  discontinuo = false,
  children,
}: {
  valor: number // 0..1
  size?: number
  grosor?: number
  color?: string
  pista?: string
  discontinuo?: boolean
  children?: ReactNode
}) {
  const r = (size - grosor) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, valor))
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={pista}
          strokeWidth={grosor}
          strokeDasharray={discontinuo ? `${grosor * 0.5} ${grosor * 0.9}` : undefined}
        />
        {v > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={grosor}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - v)}
            style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(.3,.7,.2,1)' }}
          />
        )}
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  )
}

/** Pantalla completa que entra desde la derecha (o desde abajo) */
export function Pantalla({ children, desde = 'derecha', className = '' }: { children: ReactNode; desde?: 'derecha' | 'abajo'; className?: string }) {
  return (
    <div className={`fondo-app fixed inset-0 z-40 flex flex-col ${desde === 'derecha' ? 'anim-derecha' : 'anim-abajo'} ${className}`}>
      {children}
    </div>
  )
}

export function Cabecera({ titulo, onAtras, derecha }: { titulo?: string; onAtras?: () => void; derecha?: ReactNode }) {
  return (
    <div className="pt-safe shrink-0">
      <div className="flex h-14 items-center gap-2 px-4">
        {onAtras && (
          <button type="button" onClick={onAtras} aria-label="Volver" className="presionable -ml-1 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,.06)]">
            <ChevronLeft size={24} />
          </button>
        )}
        <h1 className="flex-1 truncate text-center text-[17px] font-semibold">{titulo}</h1>
        <div className="flex min-w-11 justify-end">{derecha}</div>
      </div>
    </div>
  )
}

/** Hoja inferior modal */
export function Hoja({ abierta, onCerrar, children, titulo }: { abierta: boolean; onCerrar: () => void; children: ReactNode; titulo?: string }) {
  const [visible, setVisible] = useState(abierta)
  const [saliendo, setSaliendo] = useState(false)
  useEffect(() => {
    if (abierta) {
      setVisible(true)
      setSaliendo(false)
    } else if (visible) {
      setSaliendo(true)
      const t = setTimeout(() => setVisible(false), 220)
      return () => clearTimeout(t)
    }
  }, [abierta, visible])
  if (!visible) return null
  // Portal al <body>: dentro de una zona con scroll, Safari en iOS la dejaría debajo de la barra de pestañas
  return createPortal(
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-black/30"
        style={{ opacity: saliendo ? 0 : 1, transition: 'opacity .22s ease', animation: 'aparecer .25s ease' }}
        onClick={onCerrar}
      />
      <div
        className="absolute inset-x-0 bottom-0 max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-[28px] bg-white px-5 pt-3 text-[#111]"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)',
          transform: saliendo ? 'translateY(100%)' : 'translateY(0)',
          transition: 'transform .22s ease',
          animation: 'entrar-abajo .32s cubic-bezier(.32,.72,0,1)',
        }}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-black/10" />
        {titulo && <h2 className="mb-4 text-center text-[17px] font-semibold">{titulo}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** Diálogo de confirmación propio (sin alert/confirm del navegador) */
export function Dialogo({
  abierto,
  titulo,
  texto,
  confirmar = 'Aceptar',
  cancelar = 'Cancelar',
  peligroso,
  onConfirmar,
  onCancelar,
  children,
}: {
  abierto: boolean
  titulo: string
  texto?: string
  confirmar?: string
  cancelar?: string | null
  peligroso?: boolean
  onConfirmar: () => void
  onCancelar: () => void
  children?: ReactNode
}) {
  if (!abierto) return null
  return createPortal(
    <div className="anim-aparecer fixed inset-0 z-[60] flex items-center justify-center bg-black/30 px-8 text-[#111]">
      <div className="anim-suave w-full max-w-sm rounded-[24px] bg-white p-6 text-center shadow-xl">
        <h2 className="text-[18px] font-bold">{titulo}</h2>
        {texto && <p className="mt-2 text-[15px] leading-snug text-gris">{texto}</p>}
        {children}
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onConfirmar}
            className={`presionable h-12 rounded-full text-[16px] font-semibold text-white ${peligroso ? 'bg-mal' : 'bg-black'}`}
          >
            {confirmar}
          </button>
          {cancelar && (
            <button type="button" onClick={onCancelar} className="presionable h-12 rounded-full text-[16px] font-semibold text-black">
              {cancelar}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** Píldora segmentada (selector de opciones en línea) */
export function Segmentos<T extends string>({ opciones, valor, onCambio }: { opciones: { valor: T; texto: string }[]; valor: T; onCambio: (v: T) => void }) {
  return (
    <div className="flex rounded-full bg-black/[.05] p-1">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          onClick={() => onCambio(o.valor)}
          className={`h-10 flex-1 rounded-full text-[15px] font-semibold transition-all ${valor === o.valor ? 'bg-white shadow-[0_1px_6px_rgba(0,0,0,.1)]' : 'text-gris'}`}
        >
          {o.texto}
        </button>
      ))}
    </div>
  )
}

export function Interruptor({ activo, onCambio }: { activo: boolean; onCambio: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      onClick={() => onCambio(!activo)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${activo ? 'bg-ok' : 'bg-black/10'}`}
    >
      <span
        className="absolute left-0 top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,.2)] transition-transform"
        style={{ transform: activo ? 'translateX(22px)' : 'translateX(2px)' }}
      />
    </button>
  )
}

export function Aviso({ mensaje, onCerrar }: { mensaje: string | null; onCerrar: () => void }) {
  useEffect(() => {
    if (!mensaje) return
    const t = setTimeout(onCerrar, 2600)
    return () => clearTimeout(t)
  }, [mensaje, onCerrar])
  if (!mensaje) return null
  return (
    <div className="anim-suave pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 10px)' }}>
      <div className="rounded-full bg-black px-5 py-3 text-[15px] font-medium text-white shadow-lg">{mensaje}</div>
    </div>
  )
}
