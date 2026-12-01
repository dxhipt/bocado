import { useEffect, useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { db, type Perfil } from '../db'
import { usePerfil } from '../hooks'
import { useNav } from '../nav'
import { BotonPrincipal, Cabecera, Hoja, Pantalla, Segmentos } from '../components/ui'
import { SelectorAlturaPeso, SelectorNacimiento } from '../components/SelectoresPerfil'
import { Regla } from '../components/Regla'
import { MESES, desdeClave, edadDesde } from '../lib/fechas'
import { decimal, entero } from '../lib/formato'
import { validarPesoObjetivo } from '../lib/plan'
import { metasDePlan, planDePerfil } from '../lib/perfil'

type Campo = 'sexo' | 'entrenos' | 'medidas' | 'nacimiento' | 'objetivo' | 'pesoObjetivo' | 'ritmo'

const TXT_SEXO = { hombre: 'Hombre', mujer: 'Mujer', otro: 'Otro' }
const TXT_ENTRENOS = { '0-2': '0–2 por semana', '3-5': '3–5 por semana', '6+': '6+ por semana' }
const TXT_OBJETIVO = { perder: 'Perder peso', mantener: 'Mantener', ganar: 'Ganar peso' }

export default function DatosPersonales() {
  const nav = useNav()
  const perfil = usePerfil()
  const [borrador, setBorrador] = useState<Perfil | null>(null)
  const [campo, setCampo] = useState<Campo | null>(null)

  useEffect(() => {
    if (perfil && !borrador) setBorrador(perfil)
  }, [perfil, borrador])

  if (!borrador) return null
  const b = borrador
  const set = (c: Partial<Perfil>) => setBorrador({ ...b, ...c })
  const validacion = b.objetivo !== 'mantener' ? validarPesoObjetivo(b.objetivo, b.pesoKg, b.pesoObjetivo, b.alturaCm) : null
  const plan = planDePerfil(b)
  const nac = desdeClave(b.nacimiento)

  const guardar = async (recalcular: boolean) => {
    await db.perfil.put({ ...b, ...(recalcular ? { metas: metasDePlan(plan), modoMetas: 'auto' as const } : {}) })
    nav.aviso(recalcular ? 'Datos guardados y plan recalculado' : 'Datos guardados')
    nav.cerrar()
  }

  return (
    <Pantalla>
      <Cabecera titulo="Datos personales" onAtras={nav.cerrar} />
      <div className="scroll flex-1 px-5 pb-4">
        <div className="tarjeta overflow-hidden">
          <Fila titulo="Sexo" valor={TXT_SEXO[b.sexo]} onClick={() => setCampo('sexo')} />
          <Fila titulo="Entrenamientos" valor={TXT_ENTRENOS[b.entrenos]} onClick={() => setCampo('entrenos')} />
          <Fila titulo="Altura" valor={`${b.alturaCm} cm`} onClick={() => setCampo('medidas')} />
          <Fila titulo="Peso actual" valor={`${decimal(b.pesoKg)} kg`} onClick={() => setCampo('medidas')} />
          <Fila titulo="Fecha de nacimiento" valor={`${nac.getDate()} ${MESES[nac.getMonth()].slice(0, 3)} ${nac.getFullYear()} · ${edadDesde(b.nacimiento)} años`} onClick={() => setCampo('nacimiento')} />
          <Fila titulo="Objetivo" valor={TXT_OBJETIVO[b.objetivo]} onClick={() => setCampo('objetivo')} />
          {b.objetivo !== 'mantener' && (
            <>
              <Fila titulo="Peso objetivo" valor={`${decimal(b.pesoObjetivo)} kg`} aviso={!validacion?.valido} onClick={() => setCampo('pesoObjetivo')} />
              <Fila titulo="Ritmo" valor={`${decimal(b.ritmo)} kg/semana`} onClick={() => setCampo('ritmo')} ultima />
            </>
          )}
        </div>
        {validacion && !validacion.valido && <p className="mt-3 text-center text-[14px] text-mal">{validacion.mensaje}</p>}

        <div className="tarjeta mt-4 p-5">
          <p className="text-[15px] font-semibold">Plan con estos datos</p>
          <p className="tabular mt-1 text-[14px] text-gris">
            {entero(plan.kcal)} kcal · {plan.proteina} g proteína · {plan.carbohidratos} g carbos · {plan.grasas} g grasas
          </p>
          {plan.mensaje && <p className="mt-2 text-[13px] text-gris">{plan.mensaje}</p>}
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2 px-5 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        <BotonPrincipal disabled={!!validacion && !validacion.valido} onClick={() => guardar(true)}>
          Guardar y recalcular plan
        </BotonPrincipal>
        <BotonPrincipal variante="blanco" disabled={!!validacion && !validacion.valido} onClick={() => guardar(false)}>
          Guardar sin recalcular
        </BotonPrincipal>
      </div>

      <Hoja abierta={campo !== null} onCerrar={() => setCampo(null)}>
        <div className="pb-2">
          {campo === 'sexo' && (
            <Segmentos valor={b.sexo} onCambio={(v) => set({ sexo: v })} opciones={[{ valor: 'hombre', texto: 'Hombre' }, { valor: 'mujer', texto: 'Mujer' }, { valor: 'otro', texto: 'Otro' }]} />
          )}
          {campo === 'entrenos' && (
            <Segmentos valor={b.entrenos} onCambio={(v) => set({ entrenos: v })} opciones={[{ valor: '0-2', texto: '0–2' }, { valor: '3-5', texto: '3–5' }, { valor: '6+', texto: '6+' }]} />
          )}
          {campo === 'medidas' && (
            <SelectorAlturaPeso
              alturaCm={b.alturaCm}
              pesoKg={b.pesoKg}
              onAltura={(a) => setBorrador((x) => x && { ...x, alturaCm: a })}
              onPeso={(f) => setBorrador((x) => x && { ...x, pesoKg: f(x.pesoKg) })}
            />
          )}
          {campo === 'nacimiento' && <SelectorNacimiento valor={b.nacimiento} onCambio={(v) => set({ nacimiento: v })} />}
          {campo === 'objetivo' && (
            <Segmentos
              valor={b.objetivo}
              onCambio={(v) => set({ objetivo: v })}
              opciones={[{ valor: 'perder', texto: 'Perder' }, { valor: 'mantener', texto: 'Mantener' }, { valor: 'ganar', texto: 'Ganar' }]}
            />
          )}
          {campo === 'pesoObjetivo' && (
            <Bloque>
              <p className="tabular text-center text-[36px] font-extrabold">{decimal(b.pesoObjetivo)} kg</p>
              <Regla min={30} max={250} valor={b.pesoObjetivo} onCambio={(v) => set({ pesoObjetivo: v })} />
              {validacion && !validacion.valido && <p className="text-center text-[14px] text-mal">{validacion.mensaje}</p>}
            </Bloque>
          )}
          {campo === 'ritmo' && (
            <Bloque>
              <p className="tabular text-center text-[36px] font-extrabold">{decimal(b.ritmo)} kg/semana</p>
              <input type="range" min={0.1} max={1} step={0.1} value={b.ritmo} onChange={(e) => set({ ritmo: Math.round(Number(e.target.value) * 10) / 10 })} className="deslizador w-full" />
            </Bloque>
          )}
          <BotonPrincipal className="mt-5" onClick={() => setCampo(null)}>
            Listo
          </BotonPrincipal>
        </div>
      </Hoja>
    </Pantalla>
  )
}

function Bloque({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>
}

export function Fila({ titulo, valor, onClick, ultima, aviso }: { titulo: string; valor?: string; onClick?: () => void; ultima?: boolean; aviso?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-[54px] w-full items-center gap-3 px-5 text-left active:bg-black/[.03] ${ultima ? '' : 'border-b border-black/[.05]'}`}>
      <span className="flex-1 text-[16px]">{titulo}</span>
      {valor && <span className={`tabular text-[15px] ${aviso ? 'text-mal' : 'text-gris'}`}>{valor}</span>}
      <ChevronRight size={18} className="text-gris-claro" />
    </button>
  )
}
