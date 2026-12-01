import { useLayoutEffect, useRef } from 'react'

const PASO_PX = 8 // píxeles por cada 0,1 kg

/** Regla horizontal deslizable con precisión de 0,1 */
export function Regla({ min, max, valor, onCambio }: { min: number; max: number; valor: number; onCambio: (v: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const pasos = Math.round((max - min) * 10)
  const ultimo = useRef(valor)

  useLayoutEffect(() => {
    const el = ref.current
    if (el) el.scrollLeft = Math.round((valor - min) * 10) * PASO_PX
    // Solo al montar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const alDesplazar = () => {
    const el = ref.current
    if (!el) return
    const i = Math.max(0, Math.min(pasos, Math.round(el.scrollLeft / PASO_PX)))
    const v = Math.round((min + i / 10) * 10) / 10
    if (v !== ultimo.current) {
      ultimo.current = v
      onCambio(v)
    }
  }

  const etiquetas = []
  for (let kg = Math.ceil(min); kg <= max; kg += 1) etiquetas.push(kg)

  return (
    <div className="relative w-full select-none">
      <div className="pointer-events-none absolute left-1/2 top-0 z-10 h-16 w-[3px] -translate-x-1/2 rounded-full bg-black" />
      <div
        ref={ref}
        onScroll={alDesplazar}
        className="sin-barra overflow-x-scroll"
        style={{
          maskImage: 'linear-gradient(90deg, transparent, #000 25%, #000 75%, transparent)',
          WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 25%, #000 75%, transparent)',
        }}
      >
        {/* El relleno del 50 % (respecto al contenedor) centra el primer y el último valor */}
        <div style={{ padding: '0 50%', width: 'max-content' }}>
          <div className="relative h-24" style={{ width: pasos * PASO_PX + 2 }}>
            <div
              className="absolute left-0 top-0 h-10 w-full"
              style={{ backgroundImage: `repeating-linear-gradient(90deg, #C7C7CC 0 1.5px, transparent 1.5px ${PASO_PX}px)` }}
            />
            <div
              className="absolute left-0 top-0 h-14 w-full"
              style={{ backgroundImage: `repeating-linear-gradient(90deg, #8A8A8E 0 2px, transparent 2px ${PASO_PX * 10}px)` }}
            />
            {etiquetas.map((kg) => (
              <span key={kg} className="tabular absolute top-16 -translate-x-1/2 text-[13px] text-gris" style={{ left: (kg - min) * 10 * PASO_PX + 1 }}>
                {kg}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
