import { useEffect, useState } from 'react'
import { Dialogo } from './ui'

/** Diálogo para editar un número a mano (kcal, gramos, ml…) */
export function EditarNumero({
  abierto,
  titulo,
  valor,
  unidad,
  decimales = false,
  onGuardar,
  onCerrar,
}: {
  abierto: boolean
  titulo: string
  valor: number
  unidad: string
  decimales?: boolean
  onGuardar: (v: number) => void
  onCerrar: () => void
}) {
  const [texto, setTexto] = useState(String(valor))
  useEffect(() => {
    if (abierto) setTexto(String(valor).replace('.', ','))
  }, [abierto, valor])
  const numero = Number(texto.replace(',', '.'))
  const valido = texto.trim() !== '' && Number.isFinite(numero) && numero >= 0
  return (
    <Dialogo
      abierto={abierto}
      titulo={titulo}
      confirmar="Guardar"
      onCancelar={onCerrar}
      onConfirmar={() => {
        if (!valido) return
        onGuardar(decimales ? Math.round(numero * 10) / 10 : Math.round(numero))
        onCerrar()
      }}
    >
      <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-black/[.04] px-4">
        <input
          autoFocus
          inputMode={decimales ? 'decimal' : 'numeric'}
          value={texto}
          onChange={(e) => setTexto(e.target.value.replace(/[^\d.,]/g, ''))}
          className="tabular h-14 w-full bg-transparent text-center text-[28px] font-bold outline-none"
        />
        <span className="text-[17px] text-gris">{unidad}</span>
      </div>
    </Dialogo>
  )
}
