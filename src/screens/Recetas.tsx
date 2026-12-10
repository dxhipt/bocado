import { useLiveQuery } from 'dexie-react-hooks'
import { ChefHat, Clock, Flame, Sparkles } from 'lucide-react'
import { db } from '../db'
import { useAjustes } from '../hooks'
import { useNav } from '../nav'
import { Tarjeta } from '../components/ui'
import { tieneClave } from '../lib/ia'
import { entero } from '../lib/formato'

export default function Recetas() {
  const nav = useNav()
  const ajustes = useAjustes()
  // Sin orderBy (Safari en iOS falla con cursores): se ordenan en memoria, las más nuevas primero
  const recetas = useLiveQuery(async () => (await db.recetas.toArray()).sort((a, b) => b.creada - a.creada), [])

  const nueva = () => nav.abrir(tieneClave(ajustes) ? { tipo: 'nuevaReceta' } : { tipo: 'sinClave' })

  return (
    <div className="scroll h-full" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 120px)' }}>
      <div className="pt-safe px-5">
        <h1 className="flex h-14 items-center text-[28px] font-bold tracking-tight">Recetas</h1>

        <button
          type="button"
          onClick={nueva}
          className="presionable mt-2 flex w-full items-center gap-4 rounded-[24px] bg-black p-5 text-left text-white shadow-[0_8px_24px_rgba(0,0,0,.18)]"
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15">
            <Sparkles size={26} />
          </span>
          <span>
            <span className="block text-[18px] font-bold">Crear una receta</span>
            <span className="block text-[14px] leading-snug text-white/70">Dime o enséñame qué tienes y te preparo algo rico y saludable, paso a paso.</span>
          </span>
        </button>

        <h2 className="mb-3 mt-7 text-[20px] font-bold tracking-tight">Mis recetas</h2>
        {recetas && recetas.length === 0 && (
          <Tarjeta className="flex flex-col items-center px-6 py-8 text-center">
            <ChefHat size={32} className="text-gris-claro" />
            <p className="mt-3 text-[15px] text-gris">Aún no has guardado ninguna receta.</p>
          </Tarjeta>
        )}
        <div className="flex flex-col gap-3">
          {recetas?.map((r) => (
            <Tarjeta key={r.id} onClick={() => r.id != null && nav.abrir({ tipo: 'receta', id: r.id })} className="flex items-center gap-3 p-2.5 pr-4">
              <div className="flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-[#F4F4F6] text-[38px]">
                {r.miniatura ? <img src={r.miniatura} alt="" className="h-full w-full object-cover" /> : r.emoji}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-semibold">{r.titulo}</p>
                <p className="mt-1 line-clamp-1 text-[13px] text-gris">{r.descripcion}</p>
                <div className="tabular mt-1.5 flex gap-3 text-[13px] font-medium text-[#555]">
                  <span className="flex items-center gap-1">
                    <Flame size={13} fill="#000" /> {entero(r.nutricion.kcal)} kcal/ración
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={13} /> {r.minutos} min
                  </span>
                </div>
              </div>
            </Tarjeta>
          ))}
        </div>
      </div>
    </div>
  )
}
