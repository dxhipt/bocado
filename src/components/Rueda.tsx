import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const ALTO = 44
const VISIBLES = 5

/** Selector tipo rueda de iOS hecho con scroll-snap */
export function Rueda<T extends string | number>({
  opciones,
  valor,
  onCambio,
  formato = (v) => String(v),
  ancho = 'flex-1',
}: {
  opciones: T[]
  valor: T
  onCambio: (v: T) => void
  formato?: (v: T) => string
  ancho?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const temporizador = useRef<number>(0)
  const indice = Math.max(0, opciones.indexOf(valor))
  const [scroll, setScroll] = useState(indice * ALTO)

  useLayoutEffect(() => {
    const el = ref.current
    if (el && Math.abs(el.scrollTop - indice * ALTO) > 2) {
      el.scrollTop = indice * ALTO
      setScroll(indice * ALTO)
    }
    // Solo al montar o si cambian las opciones (p. ej. días del mes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opciones.length])

  useEffect(() => () => clearTimeout(temporizador.current), [])

  const alDesplazar = () => {
    const el = ref.current
    if (!el) return
    setScroll(el.scrollTop)
    clearTimeout(temporizador.current)
    temporizador.current = window.setTimeout(() => {
      const i = Math.max(0, Math.min(opciones.length - 1, Math.round(el.scrollTop / ALTO)))
      if (opciones[i] !== valor) onCambio(opciones[i])
    }, 90)
  }

  return (
    <div className={`relative ${ancho}`} style={{ height: ALTO * VISIBLES }}>
      <div className="pointer-events-none absolute inset-x-1 rounded-xl bg-black/[.05]" style={{ top: ALTO * 2, height: ALTO }} />
      <div
        ref={ref}
        onScroll={alDesplazar}
        className="sin-barra relative h-full overflow-y-scroll"
        style={{
          scrollSnapType: 'y mandatory',
          maskImage: 'linear-gradient(transparent, #000 35%, #000 65%, transparent)',
          WebkitMaskImage: 'linear-gradient(transparent, #000 35%, #000 65%, transparent)',
        }}
      >
        <div style={{ height: ALTO * 2 }} />
        {opciones.map((o, i) => {
          const distancia = Math.abs(i * ALTO - scroll) / ALTO
          return (
            <div
              key={String(o)}
              onClick={() => ref.current?.scrollTo({ top: i * ALTO, behavior: 'smooth' })}
              className="tabular flex items-center justify-center text-[22px]"
              style={{
                height: ALTO,
                scrollSnapAlign: 'center',
                scrollSnapStop: 'always',
                fontWeight: distancia < 0.5 ? 600 : 400,
                opacity: Math.max(0.25, 1 - distancia * 0.3),
                transform: `scale(${Math.max(0.85, 1 - distancia * 0.05)})`,
              }}
            >
              {formato(o)}
            </div>
          )
        })}
        <div style={{ height: ALTO * 2 }} />
      </div>
    </div>
  )
}
