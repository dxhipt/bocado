import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Flame, Trophy } from 'lucide-react'
import { db } from '../db'
import { useAjustes, usePerfil } from '../hooks'
import { useNav } from '../nav'
import { BotonPrincipal, Segmentos, Tarjeta, COLOR } from '../components/ui'
import { DIAS_CORTOS, MESES, claveDia, desdeClave, lunesDe, sumarDias } from '../lib/fechas'
import { decimal, entero } from '../lib/formato'
import { imc } from '../lib/plan'
import { calcularRachas, inicioHistorial, kcalQuemadas, leerDiasConRegistro, objetivoDia, totalesDia } from '../lib/totales'

type Rango = '90' | '180' | '365' | 'todo'

export default function Progreso() {
  const perfil = usePerfil()
  const ajustes = useAjustes()
  const { abrir } = useNav()
  const [rango, setRango] = useState<Rango>('90')
  const [semanaAtras, setSemanaAtras] = useState<'esta' | 'pasada'>('esta')

  // Sin orderBy (evita cursores en Safari de iOS): se ordena en memoria
  const pesos = useLiveQuery(async () => (await db.pesos.toArray()).sort((a, b) => a.hora - b.hora), []) ?? []
  const lunes = sumarDias(lunesDe(new Date()), semanaAtras === 'esta' ? 0 : -7)
  const desde = claveDia(lunes)
  const hasta = claveDia(sumarDias(lunes, 6))
  const comidas = useLiveQuery(() => db.comidas.where('fecha').between(desde, hasta, true, true).toArray(), [desde, hasta]) ?? []
  const ejercicios = useLiveQuery(() => db.ejercicios.where('fecha').between(desde, hasta, true, true).toArray(), [desde, hasta]) ?? []
  const creado = perfil?.creado
  const diasConRegistro = useLiveQuery(async () => (creado ? leerDiasConRegistro(inicioHistorial(creado)) : undefined), [creado])
  const rachas = useMemo(() => (diasConRegistro ? calcularRachas(diasConRegistro) : { actual: 0, mejor: 0 }), [diasConRegistro])

  const datosPeso = useMemo(() => {
    const limite = rango === 'todo' ? 0 : Date.now() - Number(rango) * 86400000
    // Un punto por día (el último registro del día)
    const porDia = new Map<string, number>()
    for (const p of pesos) if (p.hora >= limite) porDia.set(p.fecha, p.kg)
    return [...porDia.entries()].map(([fecha, kg]) => ({ fecha, kg }))
  }, [pesos, rango])

  if (!perfil) return null

  const hoy = claveDia()
  const barras = DIAS_CORTOS.map((nombre, i) => {
    const clave = claveDia(sumarDias(lunes, i))
    const cs = comidas.filter((c) => c.fecha === clave)
    const t = totalesDia(cs)
    return { nombre, clave, kcal: t.kcal, proteina: t.proteina, futuro: clave > hoy, hay: cs.some((c) => c.estado === 'listo'), objetivo: objetivoDia(perfil.metas, kcalQuemadas(ejercicios.filter((e) => e.fecha === clave)), ajustes.sumarEjercicio) }
  })
  const conDatos = barras.filter((b) => b.hay)
  const mediaKcal = conDatos.length ? conDatos.reduce((a, b) => a + b.kcal, 0) / conDatos.length : 0
  const mediaProt = conDatos.length ? conDatos.reduce((a, b) => a + b.proteina, 0) / conDatos.length : 0

  // Progreso hacia el objetivo
  const pesoInicial = pesos[0]?.kg ?? perfil.pesoKg
  const total = Math.abs(perfil.pesoObjetivo - pesoInicial)
  const hecho = perfil.objetivo === 'mantener' ? 1 : total > 0 ? Math.max(0, Math.min(1, (perfil.objetivo === 'perder' ? pesoInicial - perfil.pesoKg : perfil.pesoKg - pesoInicial) / total)) : 1

  const valorImc = imc(perfil.pesoKg, perfil.alturaCm)
  const categoriaImc = valorImc < 18.5 ? { t: 'Bajo peso', c: COLOR.grasas } : valorImc < 25 ? { t: 'Saludable', c: COLOR.ok } : valorImc < 30 ? { t: 'Sobrepeso', c: COLOR.carbohidratos } : { t: 'Obesidad', c: COLOR.mal }
  const posImc = Math.max(0, Math.min(1, (valorImc - 15) / (40 - 15)))

  const pesosY = datosPeso.map((d) => d.kg).concat(perfil.objetivo !== 'mantener' ? [perfil.pesoObjetivo] : [])
  const minY = Math.floor(Math.min(...pesosY, perfil.pesoKg) - 1)
  const maxY = Math.ceil(Math.max(...pesosY, perfil.pesoKg) + 1)
  const maxBarra = Math.max(...barras.map((b) => Math.max(b.kcal, b.objetivo))) * 1.1

  return (
    <div className="scroll h-full" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 120px)' }}>
      <div className="pt-safe px-5">
        <h1 className="flex h-14 items-center text-[28px] font-bold tracking-tight">Progreso</h1>

        {/* Peso */}
        <Tarjeta className="mt-2 p-5">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[14px] text-[#555]">Peso actual</p>
              <p className="tabular text-[34px] font-extrabold leading-tight tracking-tight">{decimal(perfil.pesoKg)} kg</p>
            </div>
            <div className="text-right">
              <p className="text-[14px] text-[#555]">Objetivo</p>
              <p className="tabular text-[20px] font-bold">{perfil.objetivo === 'mantener' ? 'Mantener' : `${decimal(perfil.pesoObjetivo)} kg`}</p>
            </div>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-black/[.07]">
            <div className="h-full rounded-full bg-black transition-all duration-700" style={{ width: `${hecho * 100}%` }} />
          </div>
          <p className="tabular mt-2 text-[13px] text-gris">
            {perfil.objetivo === 'mantener' ? 'Manteniendo tu peso' : `${Math.round(hecho * 100)} % del camino · empezaste en ${decimal(pesoInicial)} kg`}
          </p>
          <BotonPrincipal className="mt-4" onClick={() => abrir({ tipo: 'peso' })}>
            Registrar peso
          </BotonPrincipal>
        </Tarjeta>

        {/* Gráfica de peso */}
        <Tarjeta className="mt-4 p-5">
          <p className="text-[17px] font-semibold">Evolución del peso</p>
          <div className="mt-3">
            <Segmentos
              valor={rango}
              onCambio={setRango}
              opciones={[
                { valor: '90', texto: '90 días' },
                { valor: '180', texto: '6 meses' },
                { valor: '365', texto: '1 año' },
                { valor: 'todo', texto: 'Todo' },
              ]}
            />
          </div>
          <div className="mt-4 h-52">
            {datosPeso.length < 2 ? (
              <div className="flex h-full items-center justify-center text-center text-[14px] text-gris">Registra tu peso al menos dos días para ver la gráfica</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={datosPeso} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradPeso" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#000" stopOpacity={0.12} />
                      <stop offset="100%" stopColor="#000" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#F0F0F3" />
                  <XAxis dataKey="fecha" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: COLOR.gris }} tickFormatter={(f: string) => { const d = desdeClave(f); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}` }} minTickGap={24} />
                  <YAxis domain={[minY, maxY]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: COLOR.gris }} width={44} allowDecimals={false} />
                  {perfil.objetivo !== 'mantener' && <ReferenceLine y={perfil.pesoObjetivo} stroke={COLOR.ok} strokeDasharray="4 4" strokeWidth={1.5} />}
                  <Tooltip
                    cursor={{ stroke: '#C7C7CC', strokeWidth: 1 }}
                    contentStyle={{ borderRadius: 14, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,.12)', fontSize: 13 }}
                    labelFormatter={(f) => { const d = desdeClave(String(f)); return `${d.getDate()} de ${MESES[d.getMonth()]}` }}
                    formatter={(v) => [`${decimal(Number(v))} kg`, 'Peso']}
                  />
                  <Area type="monotone" dataKey="kg" stroke="#000" strokeWidth={2} fill="url(#gradPeso)" dot={{ r: 3, fill: '#000', strokeWidth: 0 }} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
          {perfil.objetivo !== 'mantener' && datosPeso.length >= 2 && (
            <p className="mt-2 flex items-center gap-2 text-[12px] text-gris">
              <span className="inline-block h-0 w-4 border-t-[1.5px] border-dashed border-ok" /> Peso objetivo
            </p>
          )}
        </Tarjeta>

        {/* IMC */}
        <Tarjeta className="mt-4 p-5">
          <div className="flex items-center justify-between">
            <p className="text-[17px] font-semibold">Tu IMC</p>
            <span className="rounded-full px-3 py-1 text-[13px] font-semibold text-white" style={{ background: categoriaImc.c }}>
              {categoriaImc.t}
            </span>
          </div>
          <p className="tabular mt-1 text-[34px] font-extrabold tracking-tight">{decimal(valorImc)}</p>
          <div className="relative mt-3">
            <div className="flex h-3 gap-[2px] overflow-hidden rounded-full">
              <div style={{ flex: 3.5, background: COLOR.grasas }} />
              <div style={{ flex: 6.5, background: COLOR.ok }} />
              <div style={{ flex: 5, background: COLOR.carbohidratos }} />
              <div style={{ flex: 10, background: COLOR.mal }} />
            </div>
            <div className="absolute -top-1.5 h-6 w-1.5 -translate-x-1/2 rounded-full bg-black ring-2 ring-white" style={{ left: `${posImc * 100}%` }} />
          </div>
          <div className="tabular relative mt-2 h-4 text-[11px] text-gris">
            {[18.5, 25, 30].map((v) => (
              <span key={v} className="absolute -translate-x-1/2" style={{ left: `${((v - 15) / 25) * 100}%` }}>
                {String(v).replace('.', ',')}
              </span>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[#555]">
            {[
              ['Bajo peso', COLOR.grasas],
              ['Saludable', COLOR.ok],
              ['Sobrepeso', COLOR.carbohidratos],
              ['Obesidad', COLOR.mal],
            ].map(([t, c]) => (
              <span key={t} className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ background: c }} /> {t}
              </span>
            ))}
          </div>
        </Tarjeta>

        {/* Calorías por día */}
        <Tarjeta className="mt-4 p-5">
          <p className="text-[17px] font-semibold">Calorías por día</p>
          <div className="mt-3">
            <Segmentos valor={semanaAtras} onCambio={setSemanaAtras} opciones={[{ valor: 'esta', texto: 'Esta semana' }, { valor: 'pasada', texto: 'Semana pasada' }]} />
          </div>
          <div className="mt-4 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barras} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="28%">
                <CartesianGrid vertical={false} stroke="#F0F0F3" />
                <XAxis dataKey="nombre" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: COLOR.gris }} />
                <YAxis domain={[0, Math.max(500, Math.ceil(maxBarra / 500) * 500)]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: COLOR.gris }} width={44} tickFormatter={(v: number) => entero(v)} />
                <ReferenceLine y={perfil.metas.kcal} stroke={COLOR.ok} strokeDasharray="4 4" strokeWidth={1.5} />
                <Tooltip
                  cursor={{ fill: 'rgba(0,0,0,.04)' }}
                  contentStyle={{ borderRadius: 14, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,.12)', fontSize: 13 }}
                  formatter={(v) => [`${entero(Number(v))} kcal`, 'Consumidas']}
                />
                <Bar dataKey="kcal" fill="#000" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 flex items-center gap-2 text-[12px] text-gris">
            <span className="inline-block h-0 w-4 border-t-[1.5px] border-dashed border-ok" /> Objetivo: {entero(perfil.metas.kcal)} kcal
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#F7F7F9] px-4 py-3">
              <p className="text-[12px] text-[#555]">Media de calorías</p>
              <p className="tabular text-[22px] font-bold">{conDatos.length ? entero(mediaKcal) : '—'}</p>
            </div>
            <div className="rounded-2xl bg-[#F7F7F9] px-4 py-3">
              <p className="text-[12px] text-[#555]">Media de proteína</p>
              <p className="tabular text-[22px] font-bold">{conDatos.length ? `${Math.round(mediaProt)} g` : '—'}</p>
            </div>
          </div>
        </Tarjeta>

        {/* Rachas */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Tarjeta className="p-5">
            <Flame size={24} color={COLOR.carbohidratos} fill={COLOR.carbohidratos} />
            <p className="tabular mt-2 text-[30px] font-extrabold leading-none">{rachas.actual}</p>
            <p className="mt-1 text-[13px] text-[#555]">{rachas.actual === 1 ? 'día de racha' : 'días de racha'}</p>
          </Tarjeta>
          <Tarjeta className="p-5">
            <Trophy size={24} color="#000" />
            <p className="tabular mt-2 text-[30px] font-extrabold leading-none">{rachas.mejor}</p>
            <p className="mt-1 text-[13px] text-[#555]">mejor racha</p>
          </Tarjeta>
        </div>
      </div>
    </div>
  )
}
