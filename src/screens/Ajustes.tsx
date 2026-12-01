import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Download, Eye, EyeOff, Upload, Trash2, RefreshCw } from 'lucide-react'
import { AJUSTES_INICIALES, db, guardarAjustes, MODELO_POR_DEFECTO } from '../db'
import { useAjustesCargados, usePerfil } from '../hooks'
import { useNav } from '../nav'
import { Dialogo, Interruptor, Segmentos, Tarjeta } from '../components/ui'
import { TarjetasPlan } from '../components/SelectoresPerfil'
import { EditarNumero } from '../components/EditarNumero'
import { Fila } from './DatosPersonales'
import { decimal, entero } from '../lib/formato'
import { edadDesde, claveDia } from '../lib/fechas'
import { metasDePlan, planDePerfil } from '../lib/perfil'
import { borrarTodo, descargar, exportar, importar } from '../lib/backup'

const MODELOS = [
  { id: 'claude-sonnet-5-5', texto: 'Sonnet 5.5', nota: 'Recomendado' },
  { id: 'claude-opus-5-5', texto: 'Opus 5.5', nota: 'Más preciso, más caro' },
  { id: 'claude-haiku-5-5', texto: 'Haiku 5.5', nota: 'Más rápido y barato' },
]

export default function Ajustes() {
  const nav = useNav()
  const perfil = usePerfil()
  const cargados = useAjustesCargados()
  const ajustes = cargados ?? AJUSTES_INICIALES
  const [clave, setClave] = useState('')
  const [verClave, setVerClave] = useState(false)
  const [modelo, setModelo] = useState('')
  const [editarAgua, setEditarAgua] = useState<'objetivo' | 'vaso' | null>(null)
  const [conFotos, setConFotos] = useState(true)
  const [conClave, setConClave] = useState(false)
  const [archivoImportar, setArchivoImportar] = useState<File | null>(null)
  const [confirmarBorrar, setConfirmarBorrar] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputImportar = useRef<HTMLInputElement>(null)
  const cargado = useRef(false)

  useEffect(() => {
    if (!cargado.current && cargados) {
      setClave(cargados.apiKey)
      setModelo(cargados.modelo)
      cargado.current = true
    }
  }, [cargados])

  if (!perfil) return null
  const plan = planDePerfil(perfil)

  const guardarClave = async () => {
    const limpia = clave.trim()
    if (limpia === ajustes.apiKey) return
    await guardarAjustes({ apiKey: limpia })
    nav.aviso(limpia ? 'Clave guardada en este iPhone' : 'Clave eliminada')
  }
  const guardarModelo = async (m: string) => {
    const limpio = m.trim() || MODELO_POR_DEFECTO
    setModelo(limpio)
    if (limpio !== ajustes.modelo) {
      await guardarAjustes({ modelo: limpio })
      nav.aviso('Modelo guardado')
    }
  }

  return (
    <div className="scroll h-full" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 120px)' }}>
      <div className="pt-safe px-5">
        <h1 className="flex h-14 items-center text-[28px] font-bold tracking-tight">Ajustes</h1>

        <Seccion titulo="Datos personales">
          <Tarjeta className="overflow-hidden">
            <Fila
              titulo="Tus datos"
              valor={`${edadDesde(perfil.nacimiento)} años · ${perfil.alturaCm} cm · ${decimal(perfil.pesoKg)} kg`}
              onClick={() => nav.abrir({ tipo: 'datos' })}
              ultima
            />
          </Tarjeta>
        </Seccion>

        <Seccion titulo="Objetivos de nutrición">
          <Segmentos
            valor={perfil.modoMetas}
            onCambio={async (v) => {
              if (v === 'auto') await db.perfil.update(1, { modoMetas: 'auto', metas: metasDePlan(plan) })
              else await db.perfil.update(1, { modoMetas: 'manual' })
            }}
            opciones={[
              { valor: 'auto', texto: 'Automático' },
              { valor: 'manual', texto: 'Manual' },
            ]}
          />
          <div className="mt-3">
            {perfil.modoMetas === 'auto' ? (
              <Tarjeta className="p-5">
                <div className="grid grid-cols-4 gap-2 text-center">
                  <Meta valor={entero(perfil.metas.kcal)} etiqueta="kcal" />
                  <Meta valor={`${perfil.metas.proteina} g`} etiqueta="Proteína" color="text-proteina" />
                  <Meta valor={`${perfil.metas.carbohidratos} g`} etiqueta="Carbos" color="text-carbos" />
                  <Meta valor={`${perfil.metas.grasas} g`} etiqueta="Grasas" color="text-grasas" />
                </div>
                <p className="mt-3 text-center text-[13px] text-gris">Calculado con tus datos personales.</p>
                {plan.kcal !== perfil.metas.kcal && (
                  <button
                    type="button"
                    onClick={() => db.perfil.update(1, { metas: metasDePlan(plan) })}
                    className="presionable mx-auto mt-3 flex h-10 items-center gap-2 rounded-full bg-black px-4 text-[14px] font-semibold text-white"
                  >
                    <RefreshCw size={15} /> Recalcular ({entero(plan.kcal)} kcal)
                  </button>
                )}
              </Tarjeta>
            ) : (
              <TarjetasPlan metas={perfil.metas} onCambio={(m) => db.perfil.update(1, { metas: m })} />
            )}
          </div>
        </Seccion>

        <Seccion titulo="IA">
          <Tarjeta className="p-5">
            <label className="block text-[14px] font-medium text-[#555]">Clave de API de Anthropic</label>
            <div className="mt-2 flex items-center gap-2 rounded-2xl bg-[#F4F4F6] pl-4 pr-1">
              <input
                type={verClave ? 'text' : 'password'}
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                onBlur={guardarClave}
                placeholder="sk-ant-…"
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className="h-12 min-w-0 flex-1 bg-transparent font-mono text-[16px] outline-none"
              />
              <button type="button" aria-label={verClave ? 'Ocultar' : 'Mostrar'} onClick={() => setVerClave(!verClave)} className="flex h-11 w-11 items-center justify-center text-gris">
                {verClave ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            <p className="mt-2 text-[12px] leading-snug text-gris">Consíguela en console.anthropic.com → API Keys. Se guarda solo en este iPhone. El uso de la API se paga aparte de la suscripción de Claude.</p>

            <label className="mt-5 block text-[14px] font-medium text-[#555]">Modelo</label>
            <div className="mt-2 flex flex-col gap-2">
              {MODELOS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => guardarModelo(m.id)}
                  className={`flex h-12 items-center justify-between rounded-2xl px-4 text-left transition-colors ${modelo === m.id ? 'bg-black text-white' : 'bg-[#F4F4F6]'}`}
                >
                  <span className="text-[15px] font-semibold">{m.texto}</span>
                  <span className={`text-[12px] ${modelo === m.id ? 'text-white/70' : 'text-gris'}`}>{m.nota}</span>
                </button>
              ))}
              <input
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                onBlur={() => guardarModelo(modelo)}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className="h-11 rounded-2xl border border-black/[.06] px-4 font-mono text-[16px] text-[#555] outline-none"
                aria-label="ID del modelo"
              />
            </div>
          </Tarjeta>
        </Seccion>

        <Seccion titulo="Ejercicio">
          <Tarjeta className="flex items-center gap-3 p-5">
            <div className="flex-1">
              <p className="text-[16px]">Sumar calorías quemadas</p>
              <p className="mt-0.5 text-[13px] leading-snug text-gris">Añade al objetivo diario las kcal del ejercicio registrado.</p>
            </div>
            <Interruptor activo={ajustes.sumarEjercicio} onCambio={(v) => guardarAjustes({ sumarEjercicio: v })} />
          </Tarjeta>
        </Seccion>

        <Seccion titulo="Agua">
          <Tarjeta className="overflow-hidden">
            <Fila titulo="Objetivo diario" valor={`${entero(ajustes.aguaObjetivoMl)} ml`} onClick={() => setEditarAgua('objetivo')} />
            <Fila titulo="Tamaño del vaso" valor={`${entero(ajustes.vasoMl)} ml`} onClick={() => setEditarAgua('vaso')} ultima />
          </Tarjeta>
        </Seccion>

        <Seccion titulo="Copia de seguridad">
          <Tarjeta className="p-5">
            <p className="text-[14px] leading-snug text-[#555]">
              Tus datos viven <b>solo en este iPhone</b>, dentro de la app. Si borras la app o los datos de Safari, se pierden. Haz una copia de vez en cuando y guárdala en Archivos o iCloud Drive.
            </p>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-[15px]">Incluir fotos</span>
              <Interruptor activo={conFotos} onCambio={setConFotos} />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[15px]">Incluir clave de API</span>
              <Interruptor activo={conClave} onCambio={setConClave} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => descargar(await exportar(conFotos, conClave), `bocado-${claveDia()}.json`)}
                className="presionable flex h-12 items-center justify-center gap-2 rounded-full bg-black text-[15px] font-semibold text-white"
              >
                <Download size={18} /> Exportar
              </button>
              <button
                type="button"
                onClick={() => inputImportar.current?.click()}
                className="presionable flex h-12 items-center justify-center gap-2 rounded-full border border-black/10 bg-white text-[15px] font-semibold"
              >
                <Upload size={18} /> Importar
              </button>
            </div>
            <input
              ref={inputImportar}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                setArchivoImportar(e.target.files?.[0] ?? null)
                e.target.value = ''
              }}
            />
          </Tarjeta>
        </Seccion>

        <Seccion titulo="Zona peligrosa">
          <button
            type="button"
            onClick={() => setConfirmarBorrar(true)}
            className="presionable flex h-14 w-full items-center justify-center gap-2 rounded-[20px] bg-white text-[16px] font-semibold text-mal shadow-[0_4px_24px_rgba(0,0,0,.05)]"
          >
            <Trash2 size={18} /> Borrar todos los datos
          </button>
        </Seccion>

        <p className="mt-8 px-4 text-center text-[12px] leading-snug text-gris">
          Las cifras son estimaciones orientativas, no consejo médico.
          <br />
          Bocado 1.0
        </p>
      </div>

      <EditarNumero
        abierto={editarAgua !== null}
        titulo={editarAgua === 'objetivo' ? 'Objetivo de agua' : 'Tamaño del vaso'}
        valor={editarAgua === 'objetivo' ? ajustes.aguaObjetivoMl : ajustes.vasoMl}
        unidad="ml"
        onCerrar={() => setEditarAgua(null)}
        onGuardar={(v) => guardarAjustes(editarAgua === 'objetivo' ? { aguaObjetivoMl: Math.max(250, v) } : { vasoMl: Math.max(50, v) })}
      />

      <Dialogo
        abierto={!!archivoImportar}
        titulo="¿Restaurar esta copia?"
        texto="Se sustituirán todos los datos actuales de la app por los de la copia."
        confirmar="Restaurar"
        peligroso
        onCancelar={() => setArchivoImportar(null)}
        onConfirmar={async () => {
          const f = archivoImportar
          setArchivoImportar(null)
          if (!f) return
          try {
            await importar(f)
            nav.aviso('Copia restaurada')
          } catch (e) {
            setError((e as Error).message)
          }
        }}
      />
      <Dialogo abierto={!!error} titulo="No se pudo importar" texto={error ?? ''} cancelar={null} onConfirmar={() => setError(null)} onCancelar={() => setError(null)} />
      <Dialogo
        abierto={confirmarBorrar}
        titulo="¿Borrar todos los datos?"
        texto="Se eliminarán tu perfil, comidas, pesos, fotos y la clave de API de este iPhone. No se puede deshacer."
        confirmar="Borrar todo"
        peligroso
        onCancelar={() => setConfirmarBorrar(false)}
        onConfirmar={borrarTodo}
      />
    </div>
  )
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-gris">{titulo}</h2>
      {children}
    </section>
  )
}

function Meta({ valor, etiqueta, color = '' }: { valor: string; etiqueta: string; color?: string }) {
  return (
    <div>
      <p className={`tabular text-[18px] font-bold ${color}`}>{valor}</p>
      <p className="text-[11px] text-gris">{etiqueta}</p>
    </div>
  )
}
