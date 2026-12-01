import { useState } from 'react'
import { Loader2, RotateCw } from 'lucide-react'
import { useNav } from '../nav'
import { BotonPrincipal, Cabecera, Pantalla } from '../components/ui'
import { registrarTexto } from '../lib/analisis'
import { ErrorIA } from '../lib/ia'

export default function Describir() {
  const nav = useNav()
  const [texto, setTexto] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const analizar = async () => {
    if (!texto.trim()) return
    setCargando(true)
    setError(null)
    try {
      const id = await registrarTexto(texto.trim(), nav.dia)
      nav.reemplazar({ tipo: 'detalle', id })
    } catch (e) {
      setError(e instanceof ErrorIA ? e.message : 'No se pudo analizar. Reinténtalo.')
      setCargando(false)
    }
  }

  return (
    <Pantalla>
      <Cabecera titulo="Describir comida" onAtras={cargando ? undefined : nav.cerrar} />
      <div className="scroll flex-1 px-5 pt-2">
        <h2 className="text-[26px] font-bold leading-tight tracking-tight">¿Qué has comido?</h2>
        <p className="mt-1 text-[15px] text-gris">Descríbelo con tus palabras: cantidades, cómo estaba hecho, la bebida…</p>
        <textarea
          autoFocus
          value={texto}
          disabled={cargando}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="2 huevos fritos, una tostada con aceite y un café con leche"
          rows={7}
          className="tarjeta mt-5 w-full resize-none p-5 text-[17px] leading-snug outline-none placeholder:text-gris-claro"
        />
        {error && (
          <div className="mt-4 rounded-2xl bg-[#FFF0EF] px-4 py-3 text-center text-[14px] text-mal">
            {error}
          </div>
        )}
      </div>
      <div className="shrink-0 px-5 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        <BotonPrincipal onClick={analizar} disabled={!texto.trim() || cargando}>
          {cargando ? (
            <>
              <Loader2 size={20} style={{ animation: 'girar 1s linear infinite' }} /> Analizando…
            </>
          ) : error ? (
            <>
              <RotateCw size={18} /> Reintentar
            </>
          ) : (
            'Analizar'
          )}
        </BotonPrincipal>
      </div>
    </Pantalla>
  )
}
