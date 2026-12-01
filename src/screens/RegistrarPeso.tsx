import { useState } from 'react'
import { db } from '../db'
import { usePerfil } from '../hooks'
import { useNav } from '../nav'
import { BotonPrincipal, Cabecera, Dialogo, Pantalla } from '../components/ui'
import { Regla } from '../components/Regla'
import { claveDia } from '../lib/fechas'
import { decimal, entero } from '../lib/formato'
import { metasDePlan, planDePerfil } from '../lib/perfil'

export default function RegistrarPeso() {
  const nav = useNav()
  const perfil = usePerfil()
  const [kg, setKg] = useState<number | null>(null)
  const [ofrecer, setOfrecer] = useState(false)

  if (!perfil) return null
  const valor = kg ?? perfil.pesoKg
  const diferencia = valor - perfil.pesoKg
  const nuevoPlan = planDePerfil({ ...perfil, pesoKg: valor })

  const guardar = async () => {
    const ahora = Date.now()
    await db.pesos.add({ fecha: claveDia(), hora: ahora, kg: valor })
    await db.perfil.update(1, { pesoKg: valor })
    if (nuevoPlan.kcal !== perfil.metas.kcal || nuevoPlan.proteina !== perfil.metas.proteina) setOfrecer(true)
    else {
      nav.aviso('Peso registrado')
      nav.cerrar()
    }
  }

  return (
    <Pantalla>
      <Cabecera titulo="Registrar peso" onAtras={nav.cerrar} />
      <div className="flex flex-1 flex-col items-center justify-center px-5">
        <p className="text-[15px] font-medium text-gris">Peso de hoy</p>
        <p className="tabular mt-2 text-[52px] font-extrabold tracking-tight">{decimal(valor)} kg</p>
        <p className={`tabular h-6 text-[15px] ${Math.abs(diferencia) < 0.05 ? 'text-gris' : 'text-black'}`}>
          {Math.abs(diferencia) < 0.05 ? 'Igual que la última vez' : `${diferencia > 0 ? '+' : '−'}${decimal(Math.abs(diferencia))} kg desde la última vez`}
        </p>
        <div className="mt-8 w-full">
          <Regla min={30} max={250} valor={valor} onCambio={setKg} />
        </div>
      </div>
      <div className="shrink-0 px-5 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' }}>
        <BotonPrincipal onClick={guardar}>Guardar</BotonPrincipal>
      </div>
      <Dialogo
        abierto={ofrecer}
        titulo="¿Recalcular tu plan?"
        texto={`Con tu nuevo peso, tu objetivo pasaría de ${entero(perfil.metas.kcal)} a ${entero(nuevoPlan.kcal)} kcal y ${nuevoPlan.proteina} g de proteína al día.`}
        confirmar="Recalcular"
        cancelar="Mantener el plan actual"
        onCancelar={() => {
          nav.aviso('Peso registrado')
          nav.cerrar()
        }}
        onConfirmar={async () => {
          await db.perfil.update(1, { metas: metasDePlan(nuevoPlan), modoMetas: 'auto' })
          nav.aviso('Plan actualizado')
          nav.cerrar()
        }}
      />
    </Pantalla>
  )
}
