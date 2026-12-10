import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChefHat, ChevronLeft, ChevronRight, Clock, Flame, Lightbulb, Pause, Play, RotateCcw, Users, X } from 'lucide-react'
import type { Dificultad, Receta } from '../db'
import { IconoMacro } from './ui'
import { entero } from '../lib/formato'

export const TXT_DIFICULTAD: Record<Dificultad, string> = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' }

type DatosReceta = Omit<Receta, 'id' | 'creada'>

/** Contenido de una receta: cabecera, datos, ingredientes, pasos y consejo */
export function VistaReceta({ receta, encabezado }: { receta: DatosReceta; encabezado?: ReactNode }) {
  const [hechos, setHechos] = useState<Set<number>>(new Set())
  const n = receta.nutricion
  return (
    <div>
      {encabezado}
      <div className="flex items-start gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[22px] bg-white text-[44px] shadow-[0_4px_20px_rgba(0,0,0,.06)]">
          {receta.miniatura ? <img src={receta.miniatura} alt="" className="h-full w-full object-cover" /> : receta.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-[24px] font-bold leading-tight tracking-tight">{receta.titulo}</h1>
          <p className="mt-1 text-[14px] leading-snug text-[#555]">{receta.descripcion}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Pildora icono={<Clock size={14} />} texto={`${receta.minutos} min`} />
        <Pildora icono={<Users size={14} />} texto={`${receta.raciones} ${receta.raciones === 1 ? 'ración' : 'raciones'}`} />
        <Pildora icono={<ChefHat size={14} />} texto={TXT_DIFICULTAD[receta.dificultad]} />
      </div>

      <div className="tarjeta mt-4 p-4">
        <p className="text-[13px] font-medium text-[#555]">Por ración</p>
        <div className="mt-2 grid grid-cols-4 gap-2 text-center">
          <Dato icono={<Flame size={15} fill="#000" />} valor={entero(n.kcal)} etiqueta="kcal" />
          <Dato icono={<IconoMacro macro="proteina" size={15} />} valor={`${n.proteina} g`} etiqueta="Proteína" />
          <Dato icono={<IconoMacro macro="carbohidratos" size={15} />} valor={`${n.carbohidratos} g`} etiqueta="Carbos" />
          <Dato icono={<IconoMacro macro="grasas" size={15} />} valor={`${n.grasas} g`} etiqueta="Grasas" />
        </div>
      </div>

      <h2 className="mb-2 mt-6 text-[18px] font-bold">Ingredientes</h2>
      <div className="tarjeta overflow-hidden">
        {receta.ingredientes.map((i, k) => (
          <div key={k} className={`flex items-center justify-between gap-3 px-4 py-3 ${k ? 'border-t border-black/[.05]' : ''}`}>
            <span className="text-[15px]">{i.nombre}</span>
            <span className="tabular shrink-0 text-[14px] text-gris">{i.cantidad}</span>
          </div>
        ))}
      </div>

      <h2 className="mb-2 mt-6 text-[18px] font-bold">Pasos</h2>
      <div className="flex flex-col gap-2">
        {receta.pasos.map((p, k) => {
          const hecho = hechos.has(k)
          return (
            <button
              key={k}
              type="button"
              onClick={() => setHechos((s) => (s.delete(k) ? new Set(s) : new Set(s).add(k)))}
              className="tarjeta flex gap-3 p-4 text-left"
            >
              <span className={`tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold transition-colors ${hecho ? 'bg-ok text-white' : 'bg-black text-white'}`}>
                {hecho ? <Check size={15} strokeWidth={3} /> : k + 1}
              </span>
              <span className={`flex-1 text-[15px] leading-snug ${hecho ? 'text-gris line-through' : ''}`}>
                {p.texto}
                {p.minutos > 0 && <span className="ml-1.5 whitespace-nowrap text-[13px] font-semibold text-carbos">· {p.minutos} min</span>}
              </span>
            </button>
          )
        })}
      </div>

      {receta.consejo && (
        <div className="mt-4 flex gap-3 rounded-[20px] bg-[#FFF8EC] p-4">
          <Lightbulb size={20} className="shrink-0 text-carbos" />
          <p className="text-[14px] leading-snug text-[#5a4a2a]">{receta.consejo}</p>
        </div>
      )}
      <p className="mt-4 text-center text-[12px] text-gris">Receta y valores nutricionales estimados por IA.</p>
    </div>
  )
}

function Pildora({ icono, texto }: { icono: ReactNode; texto: string }) {
  return (
    <span className="flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-[13px] font-semibold shadow-[0_2px_10px_rgba(0,0,0,.05)]">
      {icono}
      {texto}
    </span>
  )
}

function Dato({ icono, valor, etiqueta }: { icono: ReactNode; valor: string; etiqueta: string }) {
  return (
    <div>
      <div className="flex justify-center">{icono}</div>
      <p className="tabular mt-1 text-[16px] font-bold">{valor}</p>
      <p className="text-[11px] text-gris">{etiqueta}</p>
    </div>
  )
}

/** Modo cocina: un paso por pantalla, letra grande, temporizador y pantalla siempre encendida */
export function ModoCocina({ receta, onCerrar }: { receta: DatosReceta; onCerrar: () => void }) {
  const [paso, setPaso] = useState(0)
  const total = receta.pasos.length
  const actual = receta.pasos[paso]
  const fin = paso >= total

  // Mantener la pantalla encendida mientras se cocina (si el navegador lo permite)
  useEffect(() => {
    let bloqueo: WakeLockSentinel | null = null
    const pedir = async () => {
      try {
        bloqueo = (await navigator.wakeLock?.request('screen')) ?? null
      } catch {
        /* sin soporte o sin permiso */
      }
    }
    void pedir()
    const alVolver = () => document.visibilityState === 'visible' && void pedir()
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      document.removeEventListener('visibilitychange', alVolver)
      void bloqueo?.release()
    }
  }, [])

  return (
    <div className="anim-abajo fixed inset-0 z-[55] flex flex-col bg-white">
      <div className="pt-safe shrink-0 px-5">
        <div className="flex h-14 items-center gap-3">
          <button type="button" aria-label="Salir del modo cocina" onClick={onCerrar} className="presionable flex h-11 w-11 items-center justify-center rounded-full bg-[#F4F4F6]">
            <X size={22} />
          </button>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[.08]">
            <div className="h-full rounded-full bg-black transition-all duration-300" style={{ width: `${(Math.min(paso + 1, total) / total) * 100}%` }} />
          </div>
          <span className="tabular w-12 text-right text-[14px] font-semibold text-gris">{fin ? '✓' : `${paso + 1}/${total}`}</span>
        </div>
      </div>

      <div key={paso} className="anim-suave flex flex-1 flex-col justify-center overflow-y-auto px-7">
        {fin ? (
          <div className="text-center">
            <p className="text-[64px]">{receta.emoji}</p>
            <h2 className="mt-3 text-[30px] font-bold">¡Listo para comer!</h2>
            <p className="mt-2 text-[16px] text-gris">{receta.titulo}</p>
          </div>
        ) : (
          <>
            <p className="text-[15px] font-semibold uppercase tracking-wide text-gris">Paso {paso + 1}</p>
            <p className="mt-3 text-[28px] font-semibold leading-snug tracking-tight">{actual.texto}</p>
            {actual.minutos > 0 && <Temporizador key={paso} minutos={actual.minutos} />}
          </>
        )}
      </div>

      <div className="flex shrink-0 gap-3 px-5 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        <button
          type="button"
          disabled={paso === 0}
          onClick={() => setPaso((p) => p - 1)}
          aria-label="Paso anterior"
          className="presionable flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-black/10 disabled:opacity-30"
        >
          <ChevronLeft size={24} />
        </button>
        {fin ? (
          <button type="button" onClick={onCerrar} className="presionable h-14 flex-1 rounded-full bg-black text-[17px] font-semibold text-white">
            Terminar
          </button>
        ) : (
          <button type="button" onClick={() => setPaso((p) => p + 1)} className="presionable flex h-14 flex-1 items-center justify-center gap-1 rounded-full bg-black text-[17px] font-semibold text-white">
            {paso === total - 1 ? 'Terminar receta' : 'Siguiente'} <ChevronRight size={20} />
          </button>
        )}
      </div>
    </div>
  )
}

function Temporizador({ minutos }: { minutos: number }) {
  const [restante, setRestante] = useState(minutos * 60)
  const [andando, setAndando] = useState(false)
  const finRef = useRef(0)

  useEffect(() => {
    if (!andando) return
    finRef.current = Date.now() + restante * 1000
    const t = setInterval(() => {
      const r = Math.max(0, Math.round((finRef.current - Date.now()) / 1000))
      setRestante(r)
      if (r === 0) {
        setAndando(false)
        navigator.vibrate?.([300, 150, 300])
      }
    }, 250)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [andando])

  const mm = String(Math.floor(restante / 60)).padStart(2, '0')
  const ss = String(restante % 60).padStart(2, '0')
  const terminado = restante === 0
  return (
    <div className={`mt-8 flex items-center gap-4 rounded-[24px] p-4 ${terminado ? 'bg-[#EAF8EE]' : 'bg-[#F4F4F6]'}`}>
      <p className={`tabular flex-1 text-[40px] font-bold ${terminado ? 'text-ok' : ''}`}>{terminado ? '¡Tiempo!' : `${mm}:${ss}`}</p>
      {!terminado && (
        <button type="button" aria-label={andando ? 'Pausar' : 'Empezar temporizador'} onClick={() => setAndando(!andando)} className="presionable flex h-14 w-14 items-center justify-center rounded-full bg-black text-white">
          {andando ? <Pause size={22} /> : <Play size={22} />}
        </button>
      )}
      <button
        type="button"
        aria-label="Reiniciar temporizador"
        onClick={() => {
          setAndando(false)
          setRestante(minutos * 60)
        }}
        className="presionable flex h-14 w-14 items-center justify-center rounded-full bg-white"
      >
        <RotateCcw size={20} />
      </button>
    </div>
  )
}
