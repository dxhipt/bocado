import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Flame, GlassWater, Minus, Plus, Trash2 } from 'lucide-react'
import { db, type Ejercicio } from '../db'
import { useAjustes, usePerfil } from '../hooks'
import { useNav } from '../nav'
import { Anillo, COLOR, Hoja, IconoMacro, Logo, NOMBRE_MACRO, Tarjeta, type Macro } from '../components/ui'
import { IconoEjercicio, TarjetaComida, TarjetaEjercicio } from '../components/TarjetasRegistro'
import { INICIALES_DIA, claveDia, desdeClave, lunesDe, sumarDias, fechaLarga } from '../lib/fechas'
import { calcularRachas, estadoDia, kcalQuemadas, objetivoDia, totalesDia } from '../lib/totales'
import { entero } from '../lib/formato'
import { NOMBRE_INTENSIDAD } from '../lib/ejercicio'

export default function Inicio() {
  const perfil = usePerfil()
  const ajustes = useAjustes()
  const { dia, setDia, abrir } = useNav()
  const hoy = claveDia()
  const [semana, setSemana] = useState(() => lunesDe(desdeClave(dia)))
  const [ejercicioAbierto, setEjercicioAbierto] = useState<Ejercicio | null>(null)

  const desde = claveDia(semana)
  const hasta = claveDia(sumarDias(semana, 6))

  const comidasSemana = useLiveQuery(() => db.comidas.where('fecha').between(desde, hasta, true, true).toArray(), [desde, hasta]) ?? []
  const ejerciciosSemana = useLiveQuery(() => db.ejercicios.where('fecha').between(desde, hasta, true, true).toArray(), [desde, hasta]) ?? []
  const agua = useLiveQuery(() => db.agua.get(dia), [dia])
  const diasConRegistro = useLiveQuery(async () => {
    const [a, b] = await Promise.all([db.comidas.orderBy('fecha').uniqueKeys(), db.ejercicios.orderBy('fecha').uniqueKeys()])
    return new Set([...a, ...b].map(String))
  }, [])

  const racha = useMemo(() => (diasConRegistro ? calcularRachas(diasConRegistro).actual : 0), [diasConRegistro])

  if (!perfil) return null
  const metas = perfil.metas

  const comidasDia = comidasSemana.filter((c) => c.fecha === dia)
  const ejerciciosDia = ejerciciosSemana.filter((e) => e.fecha === dia)
  const consumido = totalesDia(comidasDia)
  const quemadas = kcalQuemadas(ejerciciosDia)
  const objetivo = objetivoDia(metas, quemadas, ajustes.sumarEjercicio)
  const restantes = objetivo - consumido.kcal

  const recientes = [
    ...comidasDia.map((c) => ({ tipo: 'comida' as const, hora: c.hora, c })),
    ...ejerciciosDia.map((e) => ({ tipo: 'ejercicio' as const, hora: e.hora, e })),
  ].sort((a, b) => b.hora - a.hora)

  const mlAgua = agua?.ml ?? 0
  const cambiarAgua = async (delta: number) => {
    const actual = (await db.agua.get(dia))?.ml ?? 0
    await db.agua.put({ fecha: dia, ml: Math.max(0, actual + delta) })
  }

  return (
    <div className="scroll h-full" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 120px)' }}>
      <div className="pt-safe px-5">
        {/* Cabecera */}
        <div className="flex h-14 items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Logo size={30} />
            <span className="text-[24px] font-bold tracking-tight">Bocado</span>
          </div>
          <div className="flex h-9 items-center gap-1 rounded-full bg-white px-3 shadow-[0_2px_12px_rgba(0,0,0,.06)]">
            <span className="text-[15px]">🔥</span>
            <span className="tabular text-[15px] font-semibold">{racha}</span>
          </div>
        </div>

        {/* Tira semanal */}
        <TiraSemanal
          semana={semana}
          onSemana={setSemana}
          dia={dia}
          hoy={hoy}
          onDia={setDia}
          datos={(clave) => {
            const cs = comidasSemana.filter((c) => c.fecha === clave)
            const es = ejerciciosSemana.filter((e) => e.fecha === clave)
            const kcal = totalesDia(cs).kcal
            const obj = objetivoDia(metas, kcalQuemadas(es), ajustes.sumarEjercicio)
            return { kcal, objetivo: obj, hay: cs.some((c) => c.estado === 'listo') }
          }}
        />
        {dia !== hoy && (
          <button type="button" onClick={() => { setDia(hoy); setSemana(lunesDe(new Date())) }} className="mx-auto mt-1 block text-[13px] font-semibold text-gris">
            Viendo el {fechaLarga(desdeClave(dia))} · Volver a hoy
          </button>
        )}
      </div>

      {/* Carrusel */}
      <Carrusel
        paginas={[
          <div key="p1" className="flex h-full flex-col gap-3">
            <Tarjeta className="flex flex-1 items-center justify-between px-6 py-5">
              <div>
                <p className={`tabular text-[44px] font-extrabold leading-none tracking-tight ${restantes < 0 ? 'text-mal' : ''}`}>{entero(Math.abs(restantes))}</p>
                <p className="mt-2 text-[15px] font-medium text-[#555]">{restantes < 0 ? 'Calorías de más' : 'Calorías restantes'}</p>
              </div>
              <Anillo valor={consumido.kcal / Math.max(1, objetivo)} size={104} grosor={9} color={restantes < 0 ? COLOR.mal : '#000'}>
                <Flame size={26} fill="#000" />
              </Anillo>
            </Tarjeta>
            <div className="grid grid-cols-3 gap-3">
              {(['proteina', 'carbohidratos', 'grasas'] as Macro[]).map((m) => (
                <TarjetaMacro key={m} macro={m} consumido={consumido[m]} meta={metas[m]} />
              ))}
            </div>
          </div>,
          <div key="p2" className="flex h-full flex-col gap-3">
            <Tarjeta className="flex flex-1 gap-4 px-5 py-4">
              <div className="flex flex-col justify-center">
                <p className="flex items-center gap-1 text-[15px] font-semibold">
                  <Flame size={16} fill="#000" /> Calorías quemadas
                </p>
                <p className="tabular mt-1 text-[36px] font-extrabold leading-none tracking-tight">{entero(quemadas)}</p>
                <p className="mt-1 text-[12px] text-gris">{ajustes.sumarEjercicio ? 'Se suman a tu objetivo' : 'No se suman a tu objetivo'}</p>
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
                {ejerciciosDia.length === 0 && <p className="text-right text-[13px] text-gris">Sin ejercicio registrado</p>}
                {ejerciciosDia.slice(0, 3).map((e) => (
                  <div key={e.id} className="flex items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black text-white">
                      <IconoEjercicio tipo={e.tipo} size={15} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold">{e.nombre}</p>
                      <p className="tabular text-[13px] text-[#555]">+{entero(e.kcal)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Tarjeta>
            <Tarjeta className="flex items-center gap-3 px-4 py-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#EAF2FC]">
                <GlassWater size={28} color={COLOR.grasas} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold">Agua</p>
                <p className="tabular text-[17px] font-bold">
                  {entero(mlAgua)} ml <span className="text-[14px] font-medium text-gris">({Math.round(mlAgua / ajustes.vasoMl)} {Math.round(mlAgua / ajustes.vasoMl) === 1 ? 'vaso' : 'vasos'})</span>
                </p>
                <p className="tabular text-[12px] text-gris">Objetivo: {entero(ajustes.aguaObjetivoMl)} ml</p>
              </div>
              <button type="button" aria-label="Quitar vaso" onClick={() => cambiarAgua(-ajustes.vasoMl)} className="presionable flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-black">
                <Minus size={20} />
              </button>
              <button type="button" aria-label="Añadir vaso" onClick={() => cambiarAgua(ajustes.vasoMl)} className="presionable flex h-11 w-11 items-center justify-center rounded-full bg-black text-white">
                <Plus size={20} />
              </button>
            </Tarjeta>
          </div>,
        ]}
      />

      {/* Registrado recientemente */}
      <div className="px-5">
        <h2 className="mb-3 mt-5 text-[20px] font-bold tracking-tight">Registrado recientemente</h2>
        {recientes.length === 0 ? (
          <Tarjeta className="px-6 py-8 text-center">
            <p className="text-[15px] text-gris">Toca + para registrar tu primera comida</p>
          </Tarjeta>
        ) : (
          <div className="flex flex-col gap-3">
            {recientes.map((r) =>
              r.tipo === 'comida' ? (
                <div key={`c${r.c.id}`} className="anim-suave">
                  <TarjetaComida comida={r.c} onAbrir={() => r.c.id != null && abrir({ tipo: 'detalle', id: r.c.id })} />
                </div>
              ) : (
                <div key={`e${r.e.id}`} className="anim-suave">
                  <TarjetaEjercicio ejercicio={r.e} onAbrir={() => setEjercicioAbierto(r.e)} />
                </div>
              ),
            )}
          </div>
        )}
      </div>

      <Hoja abierta={!!ejercicioAbierto} onCerrar={() => setEjercicioAbierto(null)} titulo={ejercicioAbierto?.nombre}>
        {ejercicioAbierto && (
          <div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Dato titulo="kcal" valor={entero(ejercicioAbierto.kcal)} />
              <Dato titulo="minutos" valor={String(ejercicioAbierto.minutos)} />
              <Dato titulo="intensidad" valor={NOMBRE_INTENSIDAD[ejercicioAbierto.intensidad]} />
            </div>
            {ejercicioAbierto.descripcion && <p className="mt-3 text-center text-[14px] text-gris">"{ejercicioAbierto.descripcion}"</p>}
            <button
              type="button"
              onClick={async () => {
                if (ejercicioAbierto.id != null) await db.ejercicios.delete(ejercicioAbierto.id)
                setEjercicioAbierto(null)
              }}
              className="presionable mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[#FFF0EF] text-[17px] font-semibold text-mal"
            >
              <Trash2 size={18} /> Borrar ejercicio
            </button>
          </div>
        )}
      </Hoja>
    </div>
  )
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="rounded-2xl bg-[#F4F4F6] py-3">
      <p className="tabular text-[20px] font-bold">{valor}</p>
      <p className="text-[12px] text-gris">{titulo}</p>
    </div>
  )
}

function TarjetaMacro({ macro, consumido, meta }: { macro: Macro; consumido: number; meta: number }) {
  const resto = meta - consumido
  const pasado = resto < 0
  return (
    <Tarjeta className="flex flex-col px-3 pb-4 pt-3.5">
      <p className={`tabular text-[20px] font-bold leading-tight ${pasado ? 'text-mal' : ''}`}>{Math.abs(Math.round(resto))} g</p>
      <p className="mt-0.5 text-[12px] leading-tight text-[#555]">
        {NOMBRE_MACRO[macro]} {pasado ? <span className="text-mal">de más</span> : 'restantes'}
      </p>
      <div className="mt-3 flex justify-center">
        <Anillo valor={consumido / Math.max(1, meta)} size={68} grosor={6} color={pasado ? COLOR.mal : COLOR[macro]}>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F7F7F9]">
            <IconoMacro macro={macro} size={17} />
          </span>
        </Anillo>
      </div>
    </Tarjeta>
  )
}

function Carrusel({ paginas }: { paginas: ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [actual, setActual] = useState(0)
  return (
    <div className="mt-3">
      <div
        ref={ref}
        onScroll={() => {
          const el = ref.current
          if (el) setActual(Math.round(el.scrollLeft / el.clientWidth))
        }}
        className="sin-barra flex overflow-x-auto"
        style={{ scrollSnapType: 'x mandatory', overscrollBehaviorX: 'contain' }}
      >
        {paginas.map((p, i) => (
          <div key={i} className="w-full shrink-0 px-5 py-1" style={{ scrollSnapAlign: 'center', scrollSnapStop: 'always' }}>
            {p}
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-center gap-1.5">
        {paginas.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Página ${i + 1}`}
            onClick={() => ref.current?.scrollTo({ left: i * ref.current.clientWidth, behavior: 'smooth' })}
            className={`h-[7px] rounded-full transition-all ${actual === i ? 'w-[7px] bg-black' : 'w-[7px] bg-black/15'}`}
          />
        ))}
      </div>
    </div>
  )
}

function TiraSemanal({
  semana,
  onSemana,
  dia,
  hoy,
  onDia,
  datos,
}: {
  semana: Date
  onSemana: (d: Date) => void
  dia: string
  hoy: string
  onDia: (d: string) => void
  datos: (clave: string) => { kcal: number; objetivo: number; hay: boolean }
}) {
  const toque = useRef<{ x: number; y: number } | null>(null)
  const [anim, setAnim] = useState<'izq' | 'der' | null>(null)
  const cambiar = (n: number) => {
    const nueva = sumarDias(semana, 7 * n)
    if (n > 0 && claveDia(nueva) > hoy) return // no ir a semanas futuras
    setAnim(n > 0 ? 'der' : 'izq')
    onSemana(nueva)
  }
  return (
    <div
      onTouchStart={(e) => (toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        if (!toque.current) return
        const dx = e.changedTouches[0].clientX - toque.current.x
        const dy = e.changedTouches[0].clientY - toque.current.y
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) cambiar(dx < 0 ? 1 : -1)
        toque.current = null
      }}
      className="mt-2 overflow-hidden"
    >
      <div
        key={claveDia(semana)}
        className="flex justify-between"
        style={anim ? { animation: `${anim === 'der' ? 'entrar-derecha' : 'entrar-izquierda'} .3s cubic-bezier(.32,.72,0,1)` } : undefined}
      >
        {INICIALES_DIA.map((inicial, i) => {
          const fecha = sumarDias(semana, i)
          const clave = claveDia(fecha)
          const futuro = clave > hoy
          const esHoy = clave === hoy
          const sel = clave === dia
          const d = futuro ? null : datos(clave)
          const estado = d ? estadoDia(d.kcal, d.objetivo, d.hay) : 'vacio'
          let anillo: ReactNode
          const tam = 40
          if (futuro) {
            anillo = <Anillo valor={0} size={tam} grosor={1.5} pista="#E5E5EA" />
          } else if (estado === 'ok') {
            anillo = <Anillo valor={1} size={tam} grosor={2} color={COLOR.ok} />
          } else if (estado === 'pasado') {
            anillo = <Anillo valor={1} size={tam} grosor={2} color={COLOR.mal} />
          } else if (estado === 'bajo') {
            anillo = <Anillo valor={d!.kcal / Math.max(1, d!.objetivo)} size={tam} grosor={2} color="#000" pista="#D9D9DE" />
          } else {
            anillo = <Anillo valor={0} size={tam} grosor={1.6} pista="#B9B9BF" discontinuo />
          }
          return (
            <button
              key={clave}
              type="button"
              disabled={futuro}
              onClick={() => onDia(clave)}
              className={`flex w-[46px] flex-col items-center gap-1 rounded-[16px] py-1.5 transition-colors ${sel ? 'bg-white shadow-[0_2px_12px_rgba(0,0,0,.06)]' : ''}`}
            >
              <div className="relative">
                {anillo}
                <span
                  className={`absolute inset-0 flex items-center justify-center text-[14px] ${futuro ? 'text-gris-claro' : esHoy ? 'font-bold' : 'font-medium text-[#555]'}`}
                >
                  {inicial}
                </span>
              </div>
              <span className={`tabular text-[14px] ${futuro ? 'text-gris-claro' : esHoy || sel ? 'font-bold' : 'font-medium text-[#555]'}`}>{fecha.getDate()}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
