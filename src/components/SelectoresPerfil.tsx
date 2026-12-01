import { useMemo, useState } from 'react'
import { Flame } from 'lucide-react'
import { Rueda } from './Rueda'
import { Anillo, COLOR, IconoMacro, NOMBRE_MACRO, Tarjeta, type Macro } from './ui'
import { EditarNumero } from './EditarNumero'
import { MESES, diasEnMes } from '../lib/fechas'
import { entero } from '../lib/formato'
import type { Metas } from '../db'

const rango = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
const ALTURAS = rango(120, 220)
const KG = rango(30, 250)
const DECIMALES = rango(0, 9)

export function SelectorAlturaPeso({
  alturaCm,
  pesoKg,
  onAltura,
  onPeso,
}: {
  alturaCm: number
  pesoKg: number
  onAltura: (cm: number) => void
  /** Recibe una función para no pisar cambios simultáneos de las dos ruedas del peso */
  onPeso: (f: (kg: number) => number) => void
}) {
  const kgEntero = Math.floor(pesoKg + 1e-9)
  const dec = Math.round((pesoKg - kgEntero) * 10)
  const redondear = (n: number) => Math.round(n * 10) / 10
  return (
    <div className="flex gap-4">
      <div className="flex-1">
        <p className="mb-2 text-center text-[17px] font-semibold">Altura</p>
        <Rueda opciones={ALTURAS} valor={alturaCm} onCambio={onAltura} formato={(v) => `${v} cm`} />
      </div>
      <div className="flex-1">
        <p className="mb-2 text-center text-[17px] font-semibold">Peso</p>
        <div className="flex">
          <Rueda opciones={KG} valor={kgEntero} onCambio={(v) => onPeso((kg) => redondear(v + (kg - Math.floor(kg + 1e-9))))} formato={(v) => `${v}`} />
          <Rueda opciones={DECIMALES} valor={dec} onCambio={(v) => onPeso((kg) => redondear(Math.floor(kg + 1e-9) + v / 10))} formato={(v) => `,${v} kg`} ancho="w-20" />
        </div>
      </div>
    </div>
  )
}

export function SelectorNacimiento({ valor, onCambio }: { valor: string; onCambio: (v: string) => void }) {
  const [a, m, d] = valor.split('-').map(Number)
  const anoActual = new Date().getFullYear()
  const anos = useMemo(() => rango(anoActual - 100, anoActual - 13), [anoActual])
  const dias = useMemo(() => rango(1, diasEnMes(m - 1, a)), [m, a])
  const poner = (ano: number, mes: number, dia: number) => {
    const dMax = diasEnMes(mes - 1, ano)
    onCambio(`${ano}-${String(mes).padStart(2, '0')}-${String(Math.min(dia, dMax)).padStart(2, '0')}`)
  }
  return (
    <div className="flex">
      <Rueda opciones={dias} valor={Math.min(d, dias.length)} onCambio={(v) => poner(a, m, v)} ancho="w-16" />
      <Rueda opciones={rango(1, 12)} valor={m} onCambio={(v) => poner(a, v, d)} formato={(v) => MESES[v - 1]} />
      <Rueda opciones={anos} valor={a} onCambio={(v) => poner(v, m, d)} ancho="w-24" />
    </div>
  )
}

/** Tarjetas de calorías + macros con anillo, editables con un toque */
export function TarjetasPlan({ metas, onCambio }: { metas: Metas; onCambio: (m: Metas) => void }) {
  const [editando, setEditando] = useState<keyof Metas | null>(null)
  const macros: Macro[] = ['proteina', 'carbohidratos', 'grasas']
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Tarjeta onClick={() => setEditando('kcal')} className="p-4">
          <p className="flex items-center gap-1.5 text-[15px] font-semibold">Calorías</p>
          <div className="mt-3 flex justify-center">
            <Anillo valor={1} size={96} grosor={8}>
              <div className="text-center">
                <Flame size={16} className="mx-auto" fill="#000" />
                <p className="tabular text-[20px] font-bold leading-tight">{entero(metas.kcal)}</p>
              </div>
            </Anillo>
          </div>
        </Tarjeta>
        {macros.map((k) => (
          <Tarjeta key={k} onClick={() => setEditando(k)} className="p-4">
            <p className="flex items-center gap-1.5 text-[15px] font-semibold">
              <IconoMacro macro={k} /> {NOMBRE_MACRO[k]}
            </p>
            <div className="mt-3 flex justify-center">
              <Anillo valor={1} size={96} grosor={8} color={COLOR[k]}>
                <p className="tabular text-[20px] font-bold">{metas[k]} g</p>
              </Anillo>
            </div>
          </Tarjeta>
        ))}
      </div>
      <p className="mt-3 text-center text-[13px] text-gris">Toca una tarjeta para ajustarla</p>
      <EditarNumero
        abierto={editando !== null}
        titulo={editando === 'kcal' ? 'Calorías diarias' : editando ? NOMBRE_MACRO[editando] : ''}
        valor={editando ? metas[editando] : 0}
        unidad={editando === 'kcal' ? 'kcal' : 'g'}
        onCerrar={() => setEditando(null)}
        onGuardar={(v) => editando && onCambio({ ...metas, [editando]: v })}
      />
    </>
  )
}
