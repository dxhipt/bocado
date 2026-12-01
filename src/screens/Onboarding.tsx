import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Check, ChevronLeft, Rabbit, Turtle, Zap } from 'lucide-react'
import { BotonPrincipal, Logo } from '../components/ui'
import { SelectorAlturaPeso, SelectorNacimiento, TarjetasPlan } from '../components/SelectoresPerfil'
import { Regla } from '../components/Regla'
import { db, type Entrenos, type Metas, type Objetivo, type Sexo } from '../db'
import { calcularPlan, validarPesoObjetivo, pesoMinimoSaludable } from '../lib/plan'
import { edadDesde, fechaLargaConAno, claveDia } from '../lib/fechas'
import { decimal } from '../lib/formato'

type Paso = 'bienvenida' | 'sexo' | 'entrenos' | 'medidas' | 'nacimiento' | 'objetivo' | 'pesoObjetivo' | 'ritmo' | 'creando' | 'plan'

export default function Onboarding() {
  const [paso, setPaso] = useState<Paso>('bienvenida')
  const [direccion, setDireccion] = useState<1 | -1>(1)
  const [sexo, setSexo] = useState<Sexo | null>(null)
  const [entrenos, setEntrenos] = useState<Entrenos | null>(null)
  const [alturaCm, setAltura] = useState(170)
  const [pesoKg, setPeso] = useState(70)
  const [nacimiento, setNacimiento] = useState('1995-06-15')
  const [objetivo, setObjetivo] = useState<Objetivo | null>(null)
  const [pesoObjetivo, setPesoObjetivo] = useState(65)
  const [ritmo, setRitmo] = useState(0.5)
  const [metas, setMetas] = useState<Metas | null>(null)
  const [metasEditadas, setMetasEditadas] = useState(false)

  const pasos: Paso[] = useMemo(
    () =>
      objetivo === 'mantener'
        ? ['sexo', 'entrenos', 'medidas', 'nacimiento', 'objetivo', 'creando', 'plan']
        : ['sexo', 'entrenos', 'medidas', 'nacimiento', 'objetivo', 'pesoObjetivo', 'ritmo', 'creando', 'plan'],
    [objetivo],
  )
  const indice = pasos.indexOf(paso)

  const plan = useMemo(() => {
    if (!sexo || !entrenos || !objetivo) return null
    return calcularPlan({ sexo, entrenos, objetivo, alturaCm, pesoKg, edad: edadDesde(nacimiento), pesoObjetivo: objetivo === 'mantener' ? pesoKg : pesoObjetivo, ritmo })
  }, [sexo, entrenos, objetivo, alturaCm, pesoKg, nacimiento, pesoObjetivo, ritmo])

  const validacion = objetivo && objetivo !== 'mantener' ? validarPesoObjetivo(objetivo, pesoKg, pesoObjetivo, alturaCm) : null

  const ir = (p: Paso, dir: 1 | -1 = 1) => {
    setDireccion(dir)
    setPaso(p)
  }
  const siguiente = () => {
    if (paso === 'bienvenida') return ir('sexo')
    if (paso === 'objetivo' && objetivo && objetivo !== 'mantener') {
      // Propuesta inicial razonable
      const minimo = pesoMinimoSaludable(alturaCm)
      setPesoObjetivo(objetivo === 'perder' ? Math.max(minimo, Math.round(pesoKg - 5)) : Math.round(pesoKg + 5))
    }
    ir(pasos[indice + 1])
  }
  const atras = () => (indice <= 0 ? ir('bienvenida', -1) : ir(pasos[indice - 1], -1))

  useEffect(() => {
    if (paso === 'plan' && plan && !metasEditadas) {
      setMetas({ kcal: plan.kcal, proteina: plan.proteina, carbohidratos: plan.carbohidratos, grasas: plan.grasas })
    }
  }, [paso, plan, metasEditadas])

  const empezar = async () => {
    if (!sexo || !entrenos || !objetivo || !metas) return
    const ahora = Date.now()
    await db.transaction('rw', db.perfil, db.pesos, async () => {
      await db.perfil.put({
        id: 1,
        sexo,
        entrenos,
        alturaCm,
        pesoKg,
        nacimiento,
        objetivo,
        pesoObjetivo: objetivo === 'mantener' ? pesoKg : pesoObjetivo,
        ritmo,
        metas,
        modoMetas: metasEditadas ? 'manual' : 'auto',
        creado: ahora,
      })
      await db.pesos.add({ fecha: claveDia(), hora: ahora, kg: pesoKg })
    })
  }

  if (paso === 'bienvenida') return <Bienvenida onEmpezar={siguiente} />
  if (paso === 'creando') return <Creando onFin={() => ir('plan')} />

  let titulo = ''
  let subtitulo: string | null = null
  let contenido: ReactNode = null
  let puedeSeguir = true

  switch (paso) {
    case 'sexo':
      titulo = 'Elige tu sexo'
      subtitulo = 'Lo usaremos para calcular tu plan.'
      puedeSeguir = !!sexo
      contenido = (
        <Opciones
          valor={sexo}
          onCambio={setSexo}
          opciones={[
            { valor: 'hombre', titulo: 'Hombre' },
            { valor: 'mujer', titulo: 'Mujer' },
            { valor: 'otro', titulo: 'Otro' },
          ]}
        />
      )
      break
    case 'entrenos':
      titulo = '¿Cuántos entrenamientos haces a la semana?'
      subtitulo = 'Lo usaremos para ajustar tu plan.'
      puedeSeguir = !!entrenos
      contenido = (
        <Opciones
          valor={entrenos}
          onCambio={setEntrenos}
          opciones={[
            { valor: '0-2', titulo: '0–2', texto: 'De vez en cuando', icono: <Puntos n={1} /> },
            { valor: '3-5', titulo: '3–5', texto: 'Unos cuantos por semana', icono: <Puntos n={2} /> },
            { valor: '6+', titulo: '6+', texto: 'Atleta dedicado', icono: <Puntos n={3} /> },
          ]}
        />
      )
      break
    case 'medidas':
      titulo = 'Altura y peso'
      subtitulo = 'Lo usaremos para calcular tu plan.'
      contenido = (
        <div className="pt-8">
          <SelectorAlturaPeso alturaCm={alturaCm} pesoKg={pesoKg} onAltura={setAltura} onPeso={setPeso} />
        </div>
      )
      break
    case 'nacimiento': {
      const edad = edadDesde(nacimiento)
      titulo = '¿Cuándo naciste?'
      subtitulo = 'Lo usaremos para calcular tu plan.'
      puedeSeguir = edad >= 13
      contenido = (
        <div className="pt-8">
          <SelectorNacimiento valor={nacimiento} onCambio={setNacimiento} />
          <p className="mt-6 text-center text-[15px] text-gris">
            Tienes <span className="tabular font-semibold text-black">{edad}</span> años
          </p>
        </div>
      )
      break
    }
    case 'objetivo':
      titulo = '¿Cuál es tu objetivo?'
      subtitulo = 'Así podremos crear tu plan de calorías.'
      puedeSeguir = !!objetivo
      contenido = (
        <Opciones
          valor={objetivo}
          onCambio={setObjetivo}
          opciones={[
            { valor: 'perder', titulo: 'Perder peso' },
            { valor: 'mantener', titulo: 'Mantener' },
            { valor: 'ganar', titulo: 'Ganar peso' },
          ]}
        />
      )
      break
    case 'pesoObjetivo':
      titulo = '¿Qué peso quieres alcanzar?'
      puedeSeguir = !!validacion?.valido
      contenido = (
        <div className="flex flex-col items-center pt-16">
          <p className="text-[15px] font-medium text-gris">{objetivo === 'perder' ? 'Perder peso' : 'Ganar peso'}</p>
          <p className="tabular mt-2 text-[44px] font-extrabold tracking-tight">{decimal(pesoObjetivo)} kg</p>
          <div className="mt-6 w-full">
            <Regla min={30} max={250} valor={pesoObjetivo} onCambio={setPesoObjetivo} />
          </div>
          <p className={`mt-4 h-10 px-4 text-center text-[14px] ${validacion?.valido ? 'text-gris' : 'text-mal'}`}>
            {validacion?.valido
              ? `${objetivo === 'perder' ? 'Perderás' : 'Ganarás'} ${decimal(Math.abs(pesoKg - pesoObjetivo))} kg`
              : validacion?.mensaje}
          </p>
        </div>
      )
      break
    case 'ritmo': {
      const texto =
        ritmo <= 0.3
          ? { t: 'Lento y constante', d: 'Fácil de mantener, con poca hambre.' }
          : ritmo <= 0.6
            ? { t: 'Recomendado', d: 'El mejor equilibrio entre rapidez y constancia.' }
            : { t: 'Rápido', d: 'Cuesta más: más hambre y más difícil de mantener.' }
      titulo = '¿A qué ritmo quieres conseguirlo?'
      contenido = (
        <div className="flex flex-col items-center pt-14">
          <p className="text-[15px] font-medium text-gris">{objetivo === 'perder' ? 'Perder' : 'Ganar'} por semana</p>
          <p className="tabular mt-2 text-[44px] font-extrabold tracking-tight">{decimal(ritmo)} kg</p>
          <div className="relative mt-8 h-7 w-full text-gris">
            <Turtle size={28} className={`absolute left-0 ${ritmo <= 0.3 ? 'text-black' : ''}`} />
            <Rabbit size={28} className={`absolute -translate-x-1/2 ${ritmo > 0.3 && ritmo <= 0.6 ? 'text-black' : ''}`} style={{ left: 'calc(15px + (100% - 30px) * 4 / 9)' }} />
            <Zap size={28} className={`absolute right-0 ${ritmo > 0.6 ? 'text-black' : ''}`} />
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.1}
            value={ritmo}
            onChange={(e) => setRitmo(Math.round(Number(e.target.value) * 10) / 10)}
            className="deslizador mt-4 w-full"
          />
          <div className="relative mt-2 h-5 w-full text-[13px] text-gris">
            <span className="absolute left-0">0,1 kg</span>
            <span className="absolute -translate-x-1/2 font-semibold text-black" style={{ left: 'calc(15px + (100% - 30px) * 4 / 9)' }}>
              0,5 kg
            </span>
            <span className="absolute right-0">1,0 kg</span>
          </div>
          <div className="tarjeta mt-8 w-full px-5 py-4 text-center">
            <p className={`text-[16px] font-semibold ${ritmo > 0.6 ? 'text-carbos' : ''}`}>{texto.t}</p>
            <p className="mt-1 text-[14px] text-gris">{texto.d}</p>
          </div>
        </div>
      )
      break
    }
    case 'plan':
      titulo = '¡Enhorabuena! Tu plan está listo'
      contenido = plan && metas && (
        <div className="pb-4">
          {objetivo !== 'mantener' && plan.fechaObjetivo ? (
            <div className="mx-auto mt-2 w-fit rounded-full bg-white px-4 py-2 text-center text-[15px] shadow-[0_2px_12px_rgba(0,0,0,.05)]">
              Llegarás a <b className="tabular">{decimal(pesoObjetivo)} kg</b> el <b>{fechaLargaConAno(plan.fechaObjetivo)}</b>
            </div>
          ) : (
            <p className="mt-2 text-center text-[15px] text-gris">Mantendrás tu peso de {decimal(pesoKg)} kg</p>
          )}
          {plan.mensaje && <p className="mt-3 rounded-2xl bg-white/70 px-4 py-3 text-center text-[14px] leading-snug text-gris">{plan.mensaje}</p>}
          <p className="mb-3 mt-6 text-[17px] font-semibold">Recomendación diaria</p>
          <TarjetasPlan
            metas={metas}
            onCambio={(m) => {
              setMetas(m)
              setMetasEditadas(true)
            }}
          />
        </div>
      )
      break
  }

  return (
    <div className="fondo-app flex h-full flex-col">
      <div className="pt-safe shrink-0 px-5">
        <div className="flex h-14 items-center gap-4">
          <button type="button" onClick={atras} aria-label="Volver" className="presionable -ml-1 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,.06)]">
            <ChevronLeft size={24} />
          </button>
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-black/[.08]">
            <div className="h-full rounded-full bg-black transition-all duration-500" style={{ width: `${((indice + 1) / pasos.length) * 100}%` }} />
          </div>
        </div>
      </div>
      <div key={paso} className="scroll flex-1 px-6" style={{ animation: `${direccion > 0 ? 'aparecer-suave' : 'aparecer'} .35s ease both` }}>
        <h1 className="mt-6 text-[30px] font-bold leading-tight tracking-tight">{titulo}</h1>
        {subtitulo && <p className="mt-2 text-[16px] text-gris">{subtitulo}</p>}
        {contenido}
      </div>
      <div className="shrink-0 px-6 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        {paso === 'plan' ? (
          <BotonPrincipal onClick={empezar}>Empezar</BotonPrincipal>
        ) : (
          <BotonPrincipal onClick={siguiente} disabled={!puedeSeguir}>
            Continuar
          </BotonPrincipal>
        )}
      </div>
    </div>
  )
}

function Opciones<T extends string>({
  opciones,
  valor,
  onCambio,
}: {
  opciones: { valor: T; titulo: string; texto?: string; icono?: ReactNode }[]
  valor: T | null
  onCambio: (v: T) => void
}) {
  return (
    <div className="flex flex-col gap-3 pt-12">
      {opciones.map((o) => {
        const sel = valor === o.valor
        return (
          <button
            key={o.valor}
            type="button"
            onClick={() => onCambio(o.valor)}
            className={`presionable flex min-h-[68px] items-center gap-4 rounded-[20px] px-5 py-4 text-left transition-colors duration-200 ${sel ? 'bg-black text-white' : 'bg-white text-black shadow-[0_2px_12px_rgba(0,0,0,.04)]'}`}
          >
            {o.icono && <span className={`flex h-10 w-10 items-center justify-center rounded-full ${sel ? 'bg-white text-black' : 'bg-[#F4F4F6]'}`}>{o.icono}</span>}
            <span>
              <span className="block text-[17px] font-semibold">{o.titulo}</span>
              {o.texto && <span className={`block text-[14px] ${sel ? 'text-white/70' : 'text-gris'}`}>{o.texto}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Puntos({ n }: { n: number }) {
  return (
    <span className="flex flex-col items-center gap-[3px]">
      {Array.from({ length: n }).map((_, i) => (
        <span key={i} className="h-[5px] w-[5px] rounded-full bg-current" />
      ))}
    </span>
  )
}

function Bienvenida({ onEmpezar }: { onEmpezar: () => void }) {
  return (
    <div className="fondo-app flex h-full flex-col">
      <div className="pt-safe flex flex-1 flex-col items-center justify-center px-8 text-center">
        <div className="anim-suave flex h-24 w-24 items-center justify-center rounded-[28px] bg-white shadow-[0_8px_30px_rgba(0,0,0,.08)]">
          <Logo size={64} />
        </div>
        <h1 className="anim-suave mt-6 text-[40px] font-extrabold tracking-tight" style={{ animationDelay: '.08s' }}>
          Bocado
        </h1>
        <p className="anim-suave mt-3 text-[18px] leading-snug text-gris" style={{ animationDelay: '.16s' }}>
          Cuenta calorías con una foto.
          <br />
          Sin complicaciones.
        </p>
      </div>
      <div className="px-6" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        <BotonPrincipal onClick={onEmpezar}>Empezar</BotonPrincipal>
      </div>
    </div>
  )
}

const PASOS_CREANDO = ['Calculando tu metabolismo', 'Estimando tu gasto diario', 'Ajustando calorías a tu objetivo', 'Repartiendo los macros']

function Creando({ onFin }: { onFin: () => void }) {
  const [p, setP] = useState(0)
  useEffect(() => {
    const inicio = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const x = Math.min(1, (t - inicio) / 3000)
      setP(Math.round((1 - Math.pow(1 - x, 2)) * 100))
      if (x < 1) raf = requestAnimationFrame(tick)
      else setTimeout(onFin, 350)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="fondo-app pt-safe flex h-full flex-col items-center justify-center px-8">
      <p className="tabular text-[64px] font-extrabold tracking-tight">{p}%</p>
      <p className="mt-2 text-[22px] font-bold">Creando tu plan…</p>
      <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-black/[.08]">
        <div className="h-full rounded-full" style={{ width: `${p}%`, background: 'linear-gradient(90deg,#E5534B,#E8A33D,#4A90E2)' }} />
      </div>
      <div className="tarjeta mt-10 w-full p-5">
        <p className="mb-3 text-[15px] font-semibold">Preparando tu plan</p>
        {PASOS_CREANDO.map((t, i) => {
          const hecho = p >= (i + 1) * 24
          return (
            <div key={t} className="flex items-center gap-3 py-1.5 text-[15px]">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors duration-300 ${hecho ? 'bg-black text-white' : 'bg-black/[.06]'}`}>
                {hecho && <Check size={14} strokeWidth={3} />}
              </span>
              <span className={hecho ? '' : 'text-gris'}>{t}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
