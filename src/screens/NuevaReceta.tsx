import { useRef, useState, type ReactNode } from 'react'
import { Camera, Check, ChefHat, Image as ImageIcon, Loader2, Minus, Plus, Sparkles, X } from 'lucide-react'
import { useNav } from '../nav'
import { useAjustes } from '../hooks'
import { db } from '../db'
import { BotonPrincipal, Cabecera, Pantalla } from '../components/ui'
import { ModoCocina, VistaReceta } from '../components/VistaReceta'
import { prepararFoto } from '../lib/imagen'
import { crearReceta, ErrorIA, identificarIngredientes, type RecetaGenerada } from '../lib/ia'

type Paso = 'entrada' | 'extras' | 'resultado'

export default function NuevaReceta() {
  const nav = useNav()
  const ajustes = useAjustes()
  const inputCamara = useRef<HTMLInputElement>(null)
  const inputGaleria = useRef<HTMLInputElement>(null)

  const [paso, setPaso] = useState<Paso>('entrada')
  const [cargando, setCargando] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Paso 1: lo que tienes
  const [texto, setTexto] = useState('')
  const [foto, setFoto] = useState<{ foto: string; miniatura: string } | null>(null)

  // Paso 2: ingredientes y extras
  const [ingredientes, setIngredientes] = useState<string[]>([])
  const [nuevo, setNuevo] = useState('')
  const [sugerencias, setSugerencias] = useState<{ nombre: string; motivo: string }[]>([])
  const [elegidas, setElegidas] = useState<Set<string>>(new Set())
  const [raciones, setRaciones] = useState(2)
  const [preferencias, setPreferencias] = useState('')

  // Paso 3: receta
  const [receta, setReceta] = useState<RecetaGenerada | null>(null)
  const [cocinando, setCocinando] = useState(false)
  const [guardadaId, setGuardadaId] = useState<number | null>(null)

  const fallo = (e: unknown) => setError(e instanceof ErrorIA ? e.message : 'Algo ha fallado. Reinténtalo.')

  const elegirFoto = async (archivo?: File) => {
    if (!archivo) return
    try {
      setFoto(await prepararFoto(archivo))
    } catch {
      setError('No se pudo leer la foto.')
    }
  }

  const analizar = async () => {
    setError(null)
    setCargando(foto ? 'Mirando tus ingredientes…' : 'Pensando ideas…')
    try {
      const r = await identificarIngredientes(ajustes, { foto: foto?.foto, texto })
      if (!r.ingredientes.length) throw new ErrorIA(r.nota || 'No he reconocido ingredientes. Prueba a escribirlos.')
      setIngredientes(r.ingredientes)
      setSugerencias(r.sugerencias)
      setElegidas(new Set())
      setPaso('extras')
    } catch (e) {
      fallo(e)
    } finally {
      setCargando(null)
    }
  }

  const generar = async () => {
    setError(null)
    setCargando('Creando tu receta…')
    try {
      setReceta(await crearReceta(ajustes, { ingredientes, extras: [...elegidas], raciones, preferencias }))
      setGuardadaId(null)
      setPaso('resultado')
    } catch (e) {
      fallo(e)
    } finally {
      setCargando(null)
    }
  }

  const guardar = async () => {
    if (!receta || guardadaId) return
    const id = (await db.recetas.add({ ...receta, creada: Date.now(), miniatura: foto?.miniatura })) as number
    setGuardadaId(id)
    nav.aviso('Receta guardada')
  }

  const anadirIngrediente = () => {
    const v = nuevo.trim()
    if (v && !ingredientes.some((i) => i.toLowerCase() === v.toLowerCase())) setIngredientes([...ingredientes, v])
    setNuevo('')
  }

  const atras = () => {
    if (cargando) return
    setError(null)
    if (paso === 'resultado') setPaso('extras')
    else if (paso === 'extras') setPaso('entrada')
    else nav.cerrar()
  }

  return (
    <Pantalla>
      <Cabecera titulo={paso === 'resultado' ? 'Tu receta' : 'Nueva receta'} onAtras={atras} />
      <div className="scroll flex-1 px-5 pb-6">
        {paso === 'entrada' && (
          <>
            <h2 className="text-[26px] font-bold leading-tight tracking-tight">¿Qué tienes para cocinar?</h2>
            <p className="mt-1 text-[15px] text-gris">Escribe los ingredientes, haz una foto de lo que tienes, o las dos cosas.</p>
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Pechuga de pollo, calabacín, arroz, un tomate…"
              rows={4}
              className="tarjeta mt-5 w-full resize-none p-4 text-[17px] leading-snug outline-none placeholder:text-gris-claro"
            />
            {foto ? (
              <div className="relative mt-3 overflow-hidden rounded-[22px]">
                <img src={foto.miniatura} alt="" className="h-44 w-full object-cover" />
                <button type="button" aria-label="Quitar foto" onClick={() => setFoto(null)} className="presionable absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white">
                  <X size={18} />
                </button>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <BotonFoto icono={<Camera size={24} />} texto="Hacer foto" onClick={() => inputCamara.current?.click()} />
                <BotonFoto icono={<ImageIcon size={24} />} texto="Galería" onClick={() => inputGaleria.current?.click()} />
              </div>
            )}
            <input ref={inputCamara} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void elegirFoto(e.target.files?.[0]); e.target.value = '' }} />
            <input ref={inputGaleria} type="file" accept="image/*" className="hidden" onChange={(e) => { void elegirFoto(e.target.files?.[0]); e.target.value = '' }} />
          </>
        )}

        {paso === 'extras' && (
          <>
            <h2 className="text-[24px] font-bold leading-tight tracking-tight">Tus ingredientes</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {ingredientes.map((i) => (
                <span key={i} className="flex h-9 items-center gap-1 rounded-full bg-black pl-3.5 pr-1.5 text-[14px] font-semibold text-white">
                  {i}
                  <button type="button" aria-label={`Quitar ${i}`} onClick={() => setIngredientes(ingredientes.filter((x) => x !== i))} className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
                    <X size={13} />
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                value={nuevo}
                onChange={(e) => setNuevo(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && anadirIngrediente()}
                placeholder="Añadir otro ingrediente"
                className="h-11 min-w-0 flex-1 rounded-full bg-white px-4 text-[16px] shadow-[0_2px_10px_rgba(0,0,0,.05)] outline-none"
              />
              <button type="button" aria-label="Añadir ingrediente" onClick={anadirIngrediente} className="presionable flex h-11 w-11 items-center justify-center rounded-full bg-black text-white">
                <Plus size={20} />
              </button>
            </div>

            <h2 className="mt-7 text-[20px] font-bold tracking-tight">¿Le añadimos algo?</h2>
            <p className="mt-1 text-[14px] text-gris">Condimentos y extras para que quede más rico y saludable. Toca los que quieras.</p>
            <div className="mt-3 flex flex-col gap-2">
              {sugerencias.map((s) => {
                const sel = elegidas.has(s.nombre)
                return (
                  <button
                    key={s.nombre}
                    type="button"
                    onClick={() => setElegidas((x) => { const n = new Set(x); if (!n.delete(s.nombre)) n.add(s.nombre); return n })}
                    className={`presionable flex items-center gap-3 rounded-[18px] px-4 py-3 text-left transition-colors ${sel ? 'bg-black text-white' : 'bg-white shadow-[0_2px_10px_rgba(0,0,0,.04)]'}`}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-[1.5px] ${sel ? 'border-white bg-white text-black' : 'border-black/20'}`}>
                      {sel && <Check size={14} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold">{s.nombre}</span>
                      {s.motivo && <span className={`block text-[13px] leading-snug ${sel ? 'text-white/70' : 'text-gris'}`}>{s.motivo}</span>}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="tarjeta mt-6 flex items-center justify-between px-4 py-3">
              <span className="text-[16px] font-semibold">Raciones</span>
              <div className="flex items-center gap-3">
                <button type="button" aria-label="Menos raciones" onClick={() => setRaciones((r) => Math.max(1, r - 1))} className="presionable flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-black">
                  <Minus size={18} />
                </button>
                <span className="tabular w-6 text-center text-[20px] font-bold">{raciones}</span>
                <button type="button" aria-label="Más raciones" onClick={() => setRaciones((r) => Math.min(12, r + 1))} className="presionable flex h-10 w-10 items-center justify-center rounded-full bg-black text-white">
                  <Plus size={18} />
                </button>
              </div>
            </div>
            <input
              value={preferencias}
              onChange={(e) => setPreferencias(e.target.value)}
              placeholder="¿Alguna preferencia? (al horno, rápido, sin gluten…)"
              className="tarjeta mt-3 h-12 w-full px-4 text-[16px] outline-none placeholder:text-gris-claro"
            />
          </>
        )}

        {paso === 'resultado' && receta && <VistaReceta receta={{ ...receta, miniatura: foto?.miniatura }} />}

        {error && <p className="mt-4 rounded-2xl bg-[#FFF0EF] px-4 py-3 text-center text-[14px] text-mal">{error}</p>}
      </div>

      <div className="flex shrink-0 flex-col gap-2 px-5 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        {paso === 'entrada' && (
          <BotonPrincipal onClick={analizar} disabled={!!cargando || (!texto.trim() && !foto)}>
            {cargando ? <Cargando texto={cargando} /> : 'Continuar'}
          </BotonPrincipal>
        )}
        {paso === 'extras' && (
          <BotonPrincipal onClick={generar} disabled={!!cargando || !ingredientes.length}>
            {cargando ? <Cargando texto={cargando} /> : (<><Sparkles size={18} /> Crear receta</>)}
          </BotonPrincipal>
        )}
        {paso === 'resultado' && (
          <>
            <BotonPrincipal onClick={() => setCocinando(true)}>
              <ChefHat size={19} /> Cocinar paso a paso
            </BotonPrincipal>
            <div className="flex gap-2">
              <BotonPrincipal variante="blanco" className="flex-1 !text-[15px]" onClick={generar} disabled={!!cargando}>
                {cargando ? <Cargando texto="Creando…" /> : 'Otra idea'}
              </BotonPrincipal>
              <BotonPrincipal variante="blanco" className="flex-1 !text-[15px]" onClick={guardar} disabled={!!guardadaId}>
                {guardadaId ? (<><Check size={17} /> Guardada</>) : 'Guardar receta'}
              </BotonPrincipal>
            </div>
          </>
        )}
      </div>

      {cocinando && receta && <ModoCocina receta={{ ...receta, miniatura: foto?.miniatura }} onCerrar={() => setCocinando(false)} />}
    </Pantalla>
  )
}

function BotonFoto({ icono, texto, onClick }: { icono: ReactNode; texto: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="presionable flex h-24 flex-col items-center justify-center gap-2 rounded-[22px] bg-white text-[15px] font-semibold shadow-[0_2px_12px_rgba(0,0,0,.04)]">
      {icono}
      {texto}
    </button>
  )
}

function Cargando({ texto }: { texto: string }) {
  return (
    <>
      <Loader2 size={19} style={{ animation: 'girar 1s linear infinite' }} /> {texto}
    </>
  )
}
