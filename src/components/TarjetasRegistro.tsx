import type { ReactNode } from 'react'
import { AlertCircle, Bike, Dumbbell, Flame, Footprints, PersonStanding, RotateCw, Timer, Trash2, Zap, ImageOff } from 'lucide-react'
import type { Comida, Ejercicio, TipoEjercicio } from '../db'
import { db } from '../db'
import { horaCorta } from '../lib/fechas'
import { entero } from '../lib/formato'
import { totalesComida } from '../lib/totales'
import { NOMBRE_INTENSIDAD } from '../lib/ejercicio'
import { ejecutarAnalisis, useProgreso } from '../lib/analisis'
import { Anillo, IconoMacro, Tarjeta } from './ui'

function PildoraHora({ ts }: { ts: number }) {
  return <span className="tabular shrink-0 rounded-full bg-[#F4F4F6] px-2.5 py-1 text-[12px] font-medium text-[#555]">{horaCorta(ts)}</span>
}

function Miniatura({ src, oscura, children }: { src?: string; oscura?: boolean; children?: ReactNode }) {
  return (
    <div className="relative h-[104px] w-[104px] shrink-0 overflow-hidden rounded-[18px] bg-[#F1F1F4]">
      {src ? (
        <img src={src} alt="" className={`h-full w-full object-cover ${oscura ? 'brightness-[.55]' : ''}`} />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-gris-claro">
          <ImageOff size={28} />
        </div>
      )}
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  )
}

export function TarjetaComida({ comida, onAbrir }: { comida: Comida; onAbrir: () => void }) {
  const progreso = useProgreso(comida.id)

  if (comida.estado === 'analizando') {
    return (
      <Tarjeta className="flex gap-3 p-2.5 pr-4">
        <Miniatura src={comida.miniatura} oscura>
          <Anillo valor={progreso / 100} size={56} grosor={5} color="#fff" pista="rgba(255,255,255,.3)">
            <span className="tabular text-[13px] font-bold text-white">{Math.round(progreso)}%</span>
          </Anillo>
        </Miniatura>
        <div className="flex flex-1 flex-col justify-center gap-2.5 py-1">
          <p className="text-[15px] font-semibold">Analizando…</p>
          <div className="esqueleto h-3 w-4/5" />
          <div className="esqueleto h-3 w-3/5" />
          <div className="flex gap-2">
            <div className="esqueleto h-3 w-10" />
            <div className="esqueleto h-3 w-10" />
            <div className="esqueleto h-3 w-10" />
          </div>
        </div>
      </Tarjeta>
    )
  }

  if (comida.estado === 'error' || comida.estado === 'no-comida') {
    const esError = comida.estado === 'error'
    return (
      <Tarjeta className="flex gap-3 p-2.5 pr-4">
        <Miniatura src={comida.miniatura} />
        <div className="flex min-w-0 flex-1 flex-col justify-center py-1">
          <p className="flex items-center gap-1.5 text-[15px] font-semibold">
            <AlertCircle size={16} className={esError ? 'text-mal' : 'text-carbos'} />
            {esError ? 'No se pudo analizar' : 'No parece comida'}
          </p>
          <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-gris">{esError ? comida.error : comida.nota || 'Prueba con otra foto.'}</p>
          <div className="mt-2.5 flex gap-2">
            {esError && (
              <button
                type="button"
                onClick={() => comida.id != null && ejecutarAnalisis(comida.id)}
                className="presionable flex h-9 items-center gap-1.5 rounded-full bg-black px-4 text-[14px] font-semibold text-white"
              >
                <RotateCw size={14} /> Reintentar
              </button>
            )}
            <button
              type="button"
              aria-label="Borrar"
              onClick={() => comida.id != null && db.comidas.delete(comida.id)}
              className="presionable flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F4F6]"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </Tarjeta>
    )
  }

  const t = totalesComida(comida)
  return (
    <Tarjeta onClick={onAbrir} className="flex gap-3 p-2.5 pr-4">
      <Miniatura src={comida.miniatura} />
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 py-1">
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-[15px] font-semibold">{comida.nombre}</p>
          <PildoraHora ts={comida.hora} />
        </div>
        <p className="tabular flex items-center gap-1 text-[16px] font-bold">
          <Flame size={17} fill="#000" /> {entero(t.kcal)} kcal
        </p>
        <div className="tabular flex gap-3 text-[13px] font-medium text-[#555]">
          <span className="flex items-center gap-1">
            <IconoMacro macro="proteina" size={14} />
            {t.proteina} g
          </span>
          <span className="flex items-center gap-1">
            <IconoMacro macro="carbohidratos" size={14} />
            {t.carbohidratos} g
          </span>
          <span className="flex items-center gap-1">
            <IconoMacro macro="grasas" size={14} />
            {t.grasas} g
          </span>
        </div>
      </div>
    </Tarjeta>
  )
}

export function IconoEjercicio({ tipo, size = 22 }: { tipo: TipoEjercicio; size?: number }) {
  if (tipo === 'correr') return <Zap size={size} />
  if (tipo === 'caminar') return <Footprints size={size} />
  if (tipo === 'pesas') return <Dumbbell size={size} />
  if (tipo === 'bici') return <Bike size={size} />
  return <PersonStanding size={size} />
}

export function TarjetaEjercicio({ ejercicio, onAbrir }: { ejercicio: Ejercicio; onAbrir: () => void }) {
  return (
    <Tarjeta onClick={onAbrir} className="flex items-center gap-3 p-4">
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#F4F4F6]">
        <IconoEjercicio tipo={ejercicio.tipo} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-[15px] font-semibold">{ejercicio.nombre}</p>
          <PildoraHora ts={ejercicio.hora} />
        </div>
        <p className="tabular flex items-center gap-1 text-[16px] font-bold">
          <Flame size={17} fill="#000" /> {entero(ejercicio.kcal)} kcal
        </p>
        <div className="flex gap-4 text-[13px] font-medium text-[#555]">
          <span className="flex items-center gap-1">
            <Zap size={13} /> Intensidad: {NOMBRE_INTENSIDAD[ejercicio.intensidad]}
          </span>
          <span className="tabular flex items-center gap-1">
            <Timer size={13} /> {ejercicio.minutos} min
          </span>
        </div>
      </div>
    </Tarjeta>
  )
}
