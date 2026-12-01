import { useState } from 'react'
import { Flame, Loader2, Minus, Plus, Sparkles } from 'lucide-react'
import { useNav } from '../nav'
import { usePerfil, useAjustes } from '../hooks'
import { db, type Intensidad, type TipoEjercicio } from '../db'
import { BotonPrincipal, Cabecera, Pantalla, Segmentos } from '../components/ui'
import { IconoEjercicio } from '../components/TarjetasRegistro'
import { NOMBRE_EJERCICIO, kcalEjercicio } from '../lib/ejercicio'
import { estimarEjercicio, ErrorIA } from '../lib/ia'
import { entero } from '../lib/formato'

const TIPOS: TipoEjercicio[] = ['correr', 'caminar', 'pesas', 'bici', 'otro']

export default function RegistrarEjercicio() {
  const nav = useNav()
  const perfil = usePerfil()
  const ajustes = useAjustes()
  const [tipo, setTipo] = useState<TipoEjercicio>('correr')
  const [intensidad, setIntensidad] = useState<Intensidad>('media')
  const [minutos, setMinutos] = useState(30)
  const [conIA, setConIA] = useState(false)
  const [descripcion, setDescripcion] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!perfil) return null
  const kcal = kcalEjercicio(tipo, intensidad, minutos, perfil.pesoKg)
  const usarIA = conIA || tipo === 'otro'
  const hayClave = !!ajustes.apiKey

  const guardar = async () => {
    const ahora = Date.now()
    if (usarIA && hayClave && descripcion.trim()) {
      setCargando(true)
      setError(null)
      try {
        const r = await estimarEjercicio(ajustes.apiKey, ajustes.modelo, descripcion.trim(), perfil.pesoKg)
        await db.ejercicios.add({ fecha: nav.dia, hora: ahora, tipo: tipo === 'otro' ? 'otro' : tipo, nombre: r.nombre, intensidad: r.intensidad, minutos: r.minutos, kcal: r.kcal, descripcion: descripcion.trim() })
        nav.aviso(`Ejercicio registrado: ${entero(r.kcal)} kcal`)
        nav.cerrar()
      } catch (e) {
        setError(e instanceof ErrorIA ? e.message : 'No se pudo estimar. Reinténtalo.')
        setCargando(false)
      }
      return
    }
    await db.ejercicios.add({ fecha: nav.dia, hora: ahora, tipo, nombre: NOMBRE_EJERCICIO[tipo], intensidad, minutos, kcal })
    nav.aviso(`Ejercicio registrado: ${entero(kcal)} kcal`)
    nav.cerrar()
  }

  return (
    <Pantalla>
      <Cabecera titulo="Registrar ejercicio" onAtras={nav.cerrar} />
      <div className="scroll flex-1 px-5 pb-4">
        <div className="grid grid-cols-5 gap-2">
          {TIPOS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTipo(t)}
              className={`presionable flex h-[78px] flex-col items-center justify-center gap-1.5 rounded-[18px] text-[12px] font-semibold transition-colors ${tipo === t ? 'bg-black text-white' : 'bg-white shadow-[0_2px_12px_rgba(0,0,0,.04)]'}`}
            >
              <IconoEjercicio tipo={t} size={22} />
              {NOMBRE_EJERCICIO[t]}
            </button>
          ))}
        </div>

        {tipo !== 'otro' && hayClave && (
          <div className="mt-4">
            <Segmentos
              valor={conIA ? 'ia' : 'rapido'}
              onCambio={(v) => setConIA(v === 'ia')}
              opciones={[
                { valor: 'rapido', texto: 'Rápido' },
                { valor: 'ia', texto: 'Describir' },
              ]}
            />
          </div>
        )}

        {usarIA && hayClave ? (
          <>
            <p className="mb-2 mt-6 text-[17px] font-semibold">Describe tu ejercicio</p>
            <textarea
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="45 minutos de pádel bastante intenso"
              rows={4}
              className="tarjeta w-full resize-none p-4 text-[16px] outline-none placeholder:text-gris-claro"
            />
            <p className="mt-2 flex items-center gap-1 text-[13px] text-gris">
              <Sparkles size={14} /> La IA estimará las calorías quemadas.
            </p>
          </>
        ) : (
          <>
            {usarIA && !hayClave && <p className="mt-4 rounded-2xl bg-white px-4 py-3 text-[13px] text-gris">Sin clave de API no se puede describir con IA; se usará una estimación general.</p>}
            <p className="mb-2 mt-6 text-[17px] font-semibold">Intensidad</p>
            <Segmentos
              valor={intensidad}
              onCambio={setIntensidad}
              opciones={[
                { valor: 'baja', texto: 'Baja' },
                { valor: 'media', texto: 'Media' },
                { valor: 'alta', texto: 'Alta' },
              ]}
            />
            <p className="mb-2 mt-6 text-[17px] font-semibold">Duración</p>
            <div className="tarjeta flex items-center justify-between px-4 py-3">
              <button type="button" aria-label="Menos" onClick={() => setMinutos((m) => Math.max(5, m - 5))} className="presionable flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-black">
                <Minus size={20} />
              </button>
              <p className="tabular text-[28px] font-bold">
                {minutos} <span className="text-[16px] font-medium text-gris">min</span>
              </p>
              <button type="button" aria-label="Más" onClick={() => setMinutos((m) => Math.min(600, m + 5))} className="presionable flex h-11 w-11 items-center justify-center rounded-full bg-black text-white">
                <Plus size={20} />
              </button>
            </div>
            <div className="mt-2 flex gap-2">
              {[15, 30, 45, 60, 90].map((m) => (
                <button key={m} type="button" onClick={() => setMinutos(m)} className={`presionable h-9 flex-1 rounded-full text-[14px] font-semibold ${minutos === m ? 'bg-black text-white' : 'bg-white'}`}>
                  {m}
                </button>
              ))}
            </div>
            <div className="tarjeta mt-6 flex items-center justify-center gap-2 py-5">
              <Flame size={22} fill="#000" />
              <p className="tabular text-[28px] font-extrabold">{entero(kcal)}</p>
              <p className="text-[15px] text-gris">kcal quemadas</p>
            </div>
          </>
        )}
        {error && <p className="mt-4 rounded-2xl bg-[#FFF0EF] px-4 py-3 text-center text-[14px] text-mal">{error}</p>}
      </div>
      <div className="shrink-0 px-5 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        <BotonPrincipal onClick={guardar} disabled={cargando || (usarIA && hayClave && !descripcion.trim())}>
          {cargando ? (
            <>
              <Loader2 size={20} style={{ animation: 'girar 1s linear infinite' }} /> Estimando…
            </>
          ) : (
            'Añadir'
          )}
        </BotonPrincipal>
      </div>
    </Pantalla>
  )
}
