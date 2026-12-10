import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChefHat, Trash2, Utensils } from 'lucide-react'
import { db } from '../db'
import { useNav } from '../nav'
import { BotonPrincipal, Cabecera, Dialogo, Pantalla } from '../components/ui'
import { ModoCocina, VistaReceta } from '../components/VistaReceta'
import { claveDia } from '../lib/fechas'
import { entero } from '../lib/formato'

export default function DetalleReceta({ id }: { id: number }) {
  const nav = useNav()
  const receta = useLiveQuery(() => db.recetas.get(id), [id])
  const [cocinando, setCocinando] = useState(false)
  const [borrar, setBorrar] = useState(false)

  if (!receta) return <Pantalla><Cabecera onAtras={nav.cerrar} /></Pantalla>

  /** Registra una ración de la receta como comida de hoy (o del día que estés viendo en Inicio) */
  const registrarRacion = async () => {
    const n = receta.nutricion
    await db.comidas.add({
      fecha: nav.dia || claveDia(),
      hora: Date.now(),
      nombre: receta.titulo,
      items: [{ nombre: receta.titulo, cantidad: '1 ración', kcal: n.kcal, proteina: n.proteina, carbohidratos: n.carbohidratos, grasas: n.grasas }],
      raciones: 1,
      estado: 'listo',
      origen: 'receta',
      miniatura: receta.miniatura,
      foto: receta.miniatura,
      nota: 'Una ración de una receta guardada (valores estimados).',
    })
    nav.aviso(`Registrada: ${entero(n.kcal)} kcal`)
  }

  return (
    <Pantalla>
      <Cabecera
        titulo="Receta"
        onAtras={nav.cerrar}
        derecha={
          <button type="button" aria-label="Borrar receta" onClick={() => setBorrar(true)} className="presionable flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,.06)]">
            <Trash2 size={19} />
          </button>
        }
      />
      <div className="scroll flex-1 px-5 pb-6">
        <VistaReceta receta={receta} />
      </div>
      <div className="flex shrink-0 flex-col gap-2 px-5 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        <BotonPrincipal onClick={() => setCocinando(true)}>
          <ChefHat size={19} /> Cocinar paso a paso
        </BotonPrincipal>
        <BotonPrincipal variante="blanco" className="!text-[15px]" onClick={registrarRacion}>
          <Utensils size={17} /> Me he comido una ración
        </BotonPrincipal>
      </div>

      {cocinando && <ModoCocina receta={receta} onCerrar={() => setCocinando(false)} />}
      <Dialogo
        abierto={borrar}
        titulo="¿Borrar esta receta?"
        texto="Se eliminará de tus recetas guardadas."
        confirmar="Borrar"
        peligroso
        onCancelar={() => setBorrar(false)}
        onConfirmar={async () => {
          await db.recetas.delete(id)
          nav.cerrar()
          nav.aviso('Receta borrada')
        }}
      />
    </Pantalla>
  )
}
