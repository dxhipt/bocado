import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { BarChart3, ChefHat, Dumbbell, House, PencilLine, Plus, ScanLine, Settings, Scale } from 'lucide-react'
import { usePerfil, useAjustes } from './hooks'
import { NavContext, type Nav, type Pestana, type Ruta } from './nav'
import { Aviso, Hoja } from './components/ui'
import { claveDia } from './lib/fechas'
import { reanudarPendientes } from './lib/analisis'
import { tieneClave } from './lib/ia'
import Onboarding from './screens/Onboarding'
import Inicio from './screens/Inicio'
const Progreso = lazy(() => import('./screens/Progreso'))
import AjustesPantalla from './screens/Ajustes'
import Escanear from './screens/Escanear'
import DetalleComida from './screens/DetalleComida'
import Describir from './screens/Describir'
import RegistrarEjercicio from './screens/RegistrarEjercicio'
import RegistrarPeso from './screens/RegistrarPeso'
import SinClave from './screens/SinClave'
import DatosPersonales from './screens/DatosPersonales'
import Recetas from './screens/Recetas'
import NuevaReceta from './screens/NuevaReceta'
import DetalleReceta from './screens/DetalleReceta'

export default function App() {
  const perfil = usePerfil()
  const ajustes = useAjustes()
  const [pestana, setPestana] = useState<Pestana>('inicio')
  const [pila, setPila] = useState<Ruta[]>([])
  const [menu, setMenu] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [dia, setDia] = useState(claveDia())

  useEffect(() => {
    void reanudarPendientes()
  }, [])

  // Si la app vuelve a primer plano otro día, salta a hoy
  useEffect(() => {
    const f = () => {
      if (document.visibilityState === 'visible') setDia((d) => (d < claveDia() ? claveDia() : d))
    }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])

  const cerrarAviso = useCallback(() => setAviso(null), [])

  const nav: Nav = useMemo(
    () => ({
      abrir: (r) => setPila((p) => [...p, r]),
      cerrar: () => setPila((p) => p.slice(0, -1)),
      reemplazar: (r) => setPila((p) => [...p.slice(0, -1), r]),
      irAPestana: (t) => {
        setPila([])
        setPestana(t)
      },
      aviso: (m) => setAviso(m),
      dia,
      setDia,
    }),
    [dia],
  )

  if (perfil === undefined) return <div className="fondo-app h-full" />
  if (perfil === null) return <Onboarding />

  const elegir = (accion: 'foto' | 'describir' | 'ejercicio' | 'peso') => {
    setMenu(false)
    if ((accion === 'foto' || accion === 'describir') && !tieneClave(ajustes)) return nav.abrir({ tipo: 'sinClave' })
    if (accion === 'foto') nav.abrir({ tipo: 'escanear' })
    if (accion === 'describir') nav.abrir({ tipo: 'describir' })
    if (accion === 'ejercicio') nav.abrir({ tipo: 'ejercicio' })
    if (accion === 'peso') nav.abrir({ tipo: 'peso' })
  }

  return (
    <NavContext.Provider value={nav}>
      <div className="fondo-app relative h-full overflow-hidden">
        <div key={pestana} className="anim-aparecer h-full">
          {pestana === 'inicio' && <Inicio />}
          {pestana === 'progreso' && (
            <Suspense fallback={null}>
              <Progreso />
            </Suspense>
          )}
          {pestana === 'recetas' && <Recetas />}
          {pestana === 'ajustes' && <AjustesPantalla />}
        </div>

        <BarraPestanas pestana={pestana} onCambio={setPestana} onMas={() => setMenu(true)} />

        <Hoja abierta={menu} onCerrar={() => setMenu(false)}>
          <div className="grid grid-cols-2 gap-3 pb-2">
            <OpcionMenu icono={<ScanLine size={28} />} texto="Escanear comida" onClick={() => elegir('foto')} />
            <OpcionMenu icono={<PencilLine size={28} />} texto="Describir comida" onClick={() => elegir('describir')} />
            <OpcionMenu icono={<Dumbbell size={28} />} texto="Registrar ejercicio" onClick={() => elegir('ejercicio')} />
            <OpcionMenu icono={<Scale size={28} />} texto="Registrar peso" onClick={() => elegir('peso')} />
          </div>
        </Hoja>

        {pila.map((r, i) => (
          <div key={i + r.tipo} className="contents">
            {r.tipo === 'escanear' && <Escanear modoInicial={r.modo} />}
            {r.tipo === 'detalle' && <DetalleComida id={r.id} />}
            {r.tipo === 'describir' && <Describir />}
            {r.tipo === 'ejercicio' && <RegistrarEjercicio />}
            {r.tipo === 'peso' && <RegistrarPeso />}
            {r.tipo === 'sinClave' && <SinClave />}
            {r.tipo === 'datos' && <DatosPersonales />}
            {r.tipo === 'nuevaReceta' && <NuevaReceta />}
            {r.tipo === 'receta' && <DetalleReceta id={r.id} />}
          </div>
        ))}

        <Aviso mensaje={aviso} onCerrar={cerrarAviso} />
      </div>
    </NavContext.Provider>
  )
}

function OpcionMenu({ icono, texto, onClick }: { icono: ReactNode; texto: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="presionable flex h-32 flex-col items-center justify-center gap-3 rounded-[22px] bg-[#F4F4F6] text-[15px] font-semibold">
      {icono}
      {texto}
    </button>
  )
}

function BarraPestanas({ pestana, onCambio, onMas }: { pestana: Pestana; onCambio: (p: Pestana) => void; onMas: () => void }) {
  const item = (p: Pestana, texto: string, Icono: typeof House) => (
    <button
      type="button"
      onClick={() => onCambio(p)}
      className={`flex h-14 w-[68px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${pestana === p ? 'text-black' : 'text-gris-claro'}`}
    >
      <Icono size={24} strokeWidth={pestana === p ? 2.3 : 1.8} />
      {texto}
    </button>
  )
  return (
    <>
      <nav
        className="absolute inset-x-0 bottom-0 z-30 border-t border-black/[.04] bg-white/90 backdrop-blur-xl"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 8px)' }}
      >
        <div className="flex h-16 items-center pl-2">
          {item('inicio', 'Inicio', House)}
          {item('progreso', 'Progreso', BarChart3)}
          {item('recetas', 'Recetas', ChefHat)}
          {item('ajustes', 'Ajustes', Settings)}
        </div>
      </nav>
      <button
        type="button"
        onClick={onMas}
        aria-label="Registrar"
        className="presionable absolute right-5 z-30 flex h-16 w-16 items-center justify-center rounded-full bg-black text-white shadow-[0_8px_24px_rgba(0,0,0,.25)]"
        style={{ bottom: 'calc(max(env(safe-area-inset-bottom), 8px) + 30px)' }}
      >
        <Plus size={32} strokeWidth={2.4} />
      </button>
    </>
  )
}
