import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Barcode, Camera, Image as ImageIcon, Loader2, ScanLine, X, Zap, ZapOff } from 'lucide-react'
import { useNav } from '../nav'
import { registrarFoto } from '../lib/analisis'
import { capturarVideo } from '../lib/imagen'
import { buscarCodigo, cantidadPropuesta, type ProductoOFF } from '../lib/openfoodfacts'

/** Botones rápidos de cantidad: envase entero, ración del fabricante y valores típicos */
function opcionesCantidad(p: ProductoOFF): { texto: string; valor: number }[] {
  const u = p.unidad
  const lista: { texto: string; valor: number }[] = []
  if (p.envase) lista.push({ texto: `Envase (${entero(p.envase)} ${u})`, valor: p.envase })
  if (p.racion && p.racion !== p.envase && p.racion !== 100) lista.push({ texto: `Ración (${entero(p.racion)} ${u})`, valor: p.racion })
  const tipicos = u === 'ml' ? [100, 200, 250, 330, 500] : [30, 50, 100, 150, 250]
  for (const v of tipicos) if (!lista.some((o) => o.valor === v)) lista.push({ texto: `${v} ${u}`, valor: v })
  return lista.slice(0, 6)
}
import { db } from '../db'
import { claveDia } from '../lib/fechas'
import { BotonPrincipal, Hoja } from '../components/ui'
import { entero } from '../lib/formato'

type Modo = 'foto' | 'barras'

export default function Escanear({ modoInicial = 'foto' }: { modoInicial?: Modo }) {
  const nav = useNav()
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const inputCamara = useRef<HTMLInputElement>(null)
  const inputGaleria = useRef<HTMLInputElement>(null)
  const [modo, setModo] = useState<Modo>(modoInicial)
  const [camara, setCamara] = useState<'cargando' | 'ok' | 'no'>('cargando')
  const [linterna, setLinterna] = useState(false)
  const [flash, setFlash] = useState(false)
  // Código de barras
  const [buscando, setBuscando] = useState(false)
  const [producto, setProducto] = useState<ProductoOFF | null>(null)
  const [errorBarras, setErrorBarras] = useState<string | null>(null)
  const [gramos, setGramos] = useState('100')
  const ultimoCodigo = useRef<string | null>(null)

  // Arrancar la cámara trasera
  useEffect(() => {
    let cancelado = false
    ;(async () => {
      if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) return setCamara('no')
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
          audio: false,
        })
        if (cancelado) return s.getTracks().forEach((t) => t.stop())
        stream.current = s
        if (video.current) {
          video.current.srcObject = s
          await video.current.play().catch(() => {})
        }
        setCamara('ok')
      } catch {
        if (!cancelado) setCamara('no')
      }
    })()
    return () => {
      cancelado = true
      stream.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const alCodigo = useCallback(async (codigo: string) => {
    if (ultimoCodigo.current === codigo) return
    ultimoCodigo.current = codigo
    setBuscando(true)
    setErrorBarras(null)
    try {
      const p = await buscarCodigo(codigo)
      if (p) {
        setProducto(p)
        setGramos(String(cantidadPropuesta(p)))
      } else {
        setErrorBarras(`No encontramos el código ${codigo} en Open Food Facts.`)
        setTimeout(() => (ultimoCodigo.current = null), 2500)
      }
    } catch {
      setErrorBarras('No se pudo consultar el producto. Revisa tu conexión.')
      ultimoCodigo.current = null
    } finally {
      setBuscando(false)
    }
  }, [])

  // Lector de códigos de barras (se carga solo al usarlo)
  useEffect(() => {
    if (modo !== 'barras' || camara !== 'ok' || !video.current || producto) return
    let controles: { stop: () => void } | null = null
    let parado = false
    ;(async () => {
      const { BrowserMultiFormatReader } = await import('@zxing/browser')
      if (parado || !video.current) return
      const lector = new BrowserMultiFormatReader()
      controles = await lector.decodeFromVideoElement(video.current, (r) => {
        if (r) void alCodigo(r.getText())
      })
      if (parado) controles.stop()
    })()
    return () => {
      parado = true
      controles?.stop()
    }
  }, [modo, camara, producto, alCodigo])

  const alternarLinterna = async () => {
    const pista = stream.current?.getVideoTracks()[0]
    if (!pista) return
    try {
      await pista.applyConstraints({ advanced: [{ torch: !linterna } as MediaTrackConstraintSet] })
      setLinterna(!linterna)
    } catch {
      nav.aviso('La linterna no está disponible')
    }
  }

  const enviar = (origen: Blob | string) => {
    void registrarFoto(origen).catch(() => nav.aviso('No se pudo leer la imagen'))
    nav.setDia(claveDia())
    nav.irAPestana('inicio')
  }

  const disparar = () => {
    if (camara !== 'ok' || !video.current) return inputCamara.current?.click()
    setFlash(true)
    const dataUrl = capturarVideo(video.current)
    setTimeout(() => enviar(dataUrl), 120)
  }

  const alArchivo = async (archivo: File | undefined) => {
    if (!archivo) return
    if (modo === 'barras') {
      const url = URL.createObjectURL(archivo)
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser')
        const r = await new BrowserMultiFormatReader().decodeFromImageUrl(url)
        ultimoCodigo.current = null
        await alCodigo(r.getText())
      } catch {
        setErrorBarras('No se ha encontrado ningún código en la foto.')
      } finally {
        URL.revokeObjectURL(url)
      }
      return
    }
    enviar(archivo)
  }

  const guardarProducto = async () => {
    if (!producto) return
    const g = Math.max(1, Number(gramos.replace(',', '.')) || 100)
    const f = g / 100
    const ahora = Date.now()
    const id = (await db.comidas.add({
      fecha: claveDia(),
      hora: ahora,
      nombre: producto.marca ? `${producto.nombre} (${producto.marca})` : producto.nombre,
      items: [
        {
          nombre: producto.nombre,
          cantidad: `${entero(g)} ${producto.unidad}`,
          kcal: Math.round(producto.kcal * f),
          proteina: Math.round(producto.proteina * f * 10) / 10,
          carbohidratos: Math.round(producto.carbohidratos * f * 10) / 10,
          grasas: Math.round(producto.grasas * f * 10) / 10,
        },
      ],
      raciones: 1,
      estado: 'listo',
      origen: 'barras',
      miniatura: producto.imagen,
      foto: producto.imagen,
      nota: `Código ${producto.codigo} · datos de Open Food Facts`,
    })) as number
    nav.setDia(claveDia())
    nav.reemplazar({ tipo: 'detalle', id })
  }

  return (
    <div className="anim-abajo fixed inset-0 z-40 bg-black text-white">
      <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
      {flash && <div className="absolute inset-0 bg-white" style={{ animation: 'aparecer .12s ease reverse' }} />}

      {camara === 'no' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-10 text-center">
          <Camera size={44} className="text-white/60" />
          <p className="mt-4 text-[17px] font-semibold">Cámara no disponible aquí</p>
          <p className="mt-2 text-[14px] text-white/60">
            Toca el botón para hacer la foto con la cámara del iPhone o elige una de la galería.
          </p>
        </div>
      )}

      {/* Barra superior */}
      <div className="pt-safe absolute inset-x-0 top-0">
        <div className="flex h-14 items-center justify-between px-4">
          <button type="button" aria-label="Cerrar" onClick={nav.cerrar} className="presionable flex h-11 w-11 items-center justify-center rounded-full bg-black/40 backdrop-blur">
            <X size={22} />
          </button>
          <p className="text-[17px] font-semibold">{modo === 'barras' ? 'Código de barras' : 'Escanear comida'}</p>
          <button
            type="button"
            aria-label="Linterna"
            onClick={alternarLinterna}
            className={`presionable flex h-11 w-11 items-center justify-center rounded-full bg-black/40 backdrop-blur ${camara === 'ok' ? '' : 'invisible'}`}
          >
            {linterna ? <Zap size={20} fill="#fff" /> : <ZapOff size={20} />}
          </button>
        </div>
      </div>

      {/* Esquinas de encuadre */}
      {camara !== 'no' && <Encuadre ancho={modo === 'barras' ? 300 : 280} alto={modo === 'barras' ? 170 : 340} />}
      {modo === 'barras' && (buscando || errorBarras) && (
        <div className="absolute inset-x-6 top-[22%] flex justify-center">
          <div className="flex items-center gap-2 rounded-full bg-black/70 px-4 py-2.5 text-[14px] backdrop-blur">
            {buscando ? (
              <>
                <Loader2 size={16} style={{ animation: 'girar 1s linear infinite' }} /> Buscando producto…
              </>
            ) : (
              errorBarras
            )}
          </div>
        </div>
      )}

      {/* Controles inferiores */}
      <div className="absolute inset-x-0 bottom-0" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 18px)' }}>
        <div className="mb-6 flex justify-center gap-2 px-4">
          <PildoraModo activo={modo === 'foto'} icono={<ScanLine size={18} />} texto="Escanear comida" onClick={() => setModo('foto')} />
          <PildoraModo activo={modo === 'barras'} icono={<Barcode size={18} />} texto="Código de barras" onClick={() => { setModo('barras'); setErrorBarras(null); ultimoCodigo.current = null }} />
          <PildoraModo activo={false} icono={<ImageIcon size={18} />} texto="Galería" onClick={() => inputGaleria.current?.click()} />
        </div>
        <div className="flex items-center justify-center">
          {modo === 'foto' || camara === 'no' ? (
            <button type="button" aria-label="Hacer foto" onClick={disparar} className="presionable flex h-[78px] w-[78px] items-center justify-center rounded-full border-4 border-white/50">
              <span className="h-[62px] w-[62px] rounded-full bg-white" />
            </button>
          ) : (
            <p className="h-[78px] text-[14px] text-white/70">Apunta al código de barras</p>
          )}
        </div>
      </div>

      <input ref={inputCamara} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void alArchivo(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={inputGaleria} type="file" accept="image/*" className="hidden" onChange={(e) => { void alArchivo(e.target.files?.[0]); e.target.value = '' }} />

      <Hoja
        abierta={!!producto}
        onCerrar={() => {
          setProducto(null)
          ultimoCodigo.current = null
        }}
        titulo="¿Cuánto vas a tomar?"
      >
        {producto && (
          <div className="text-black">
            <div className="flex items-center gap-3">
              {producto.imagen && <img src={producto.imagen} alt="" className="h-16 w-16 rounded-2xl object-contain" />}
              <div className="min-w-0">
                <p className="truncate text-[17px] font-semibold">{producto.nombre}</p>
                {producto.marca && <p className="text-[14px] text-gris">{producto.marca}</p>}
                <p className="tabular text-[13px] text-gris">
                  {entero(producto.kcal)} kcal por 100 {producto.unidad}
                  {producto.envase ? ` · envase de ${entero(producto.envase)} ${producto.unidad}` : ''}
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center gap-2 rounded-2xl bg-black/[.04] px-4">
              <input
                inputMode="decimal"
                value={gramos}
                onChange={(e) => setGramos(e.target.value.replace(/[^\d.,]/g, ''))}
                className="tabular h-14 w-full bg-transparent text-[24px] font-bold outline-none"
                aria-label="Cantidad"
              />
              <span className="text-[17px] text-gris">{producto.unidad === 'ml' ? 'ml' : 'gramos'}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {opcionesCantidad(producto).map((o) => (
                <button
                  key={o.texto}
                  type="button"
                  onClick={() => setGramos(String(o.valor))}
                  className={`presionable h-9 grow rounded-full px-3 text-[14px] font-semibold ${Number(gramos.replace(',', '.')) === o.valor ? 'bg-black text-white' : 'bg-[#F4F4F6]'}`}
                >
                  {o.texto}
                </button>
              ))}
            </div>
            <p className="tabular mt-5 text-center text-[32px] font-extrabold leading-none">
              {entero((producto.kcal * (Number(gramos.replace(',', '.')) || 0)) / 100)} <span className="text-[17px] font-semibold text-gris">kcal</span>
            </p>
            <p className="mt-1 text-center text-[12px] text-gris">Datos de Open Food Facts. Si no coinciden con la etiqueta, podrás corregirlos después.</p>
            <BotonPrincipal className="mt-4" onClick={guardarProducto}>
              Añadir
            </BotonPrincipal>
          </div>
        )}
      </Hoja>
    </div>
  )
}

function PildoraModo({ activo, icono, texto, onClick }: { activo: boolean; icono: ReactNode; texto: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`presionable flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold backdrop-blur ${activo ? 'bg-white text-black' : 'bg-black/45 text-white'}`}
    >
      {icono}
      {texto}
    </button>
  )
}

function Encuadre({ ancho, alto }: { ancho: number; alto: number }) {
  const esquina = 'absolute h-10 w-10 border-white'
  return (
    <div className="pointer-events-none absolute left-1/2 top-[45%] -translate-x-1/2 -translate-y-1/2 transition-all duration-300" style={{ width: ancho, height: alto }}>
      <span className={`${esquina} left-0 top-0 rounded-tl-[22px] border-l-4 border-t-4`} />
      <span className={`${esquina} right-0 top-0 rounded-tr-[22px] border-r-4 border-t-4`} />
      <span className={`${esquina} bottom-0 left-0 rounded-bl-[22px] border-b-4 border-l-4`} />
      <span className={`${esquina} bottom-0 right-0 rounded-br-[22px] border-b-4 border-r-4`} />
    </div>
  )
}
