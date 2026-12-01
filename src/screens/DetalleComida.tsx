import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Flame, Loader2, Minus, Pencil, Plus, Sparkles, Trash2, Utensils } from 'lucide-react'
import { db, obtenerAjustes, type Ingrediente } from '../db'
import { useNav } from '../nav'
import { BotonPrincipal, COLOR, Dialogo, Hoja, IconoMacro, NOMBRE_MACRO, Tarjeta, type Macro } from '../components/ui'
import { horaCorta } from '../lib/fechas'
import { decimal, entero } from '../lib/formato'
import { totalesComida } from '../lib/totales'
import { corregirAnalisis, ErrorIA } from '../lib/ia'

const VACIO: Ingrediente = { nombre: '', cantidad: '', kcal: 0, proteina: 0, carbohidratos: 0, grasas: 0 }

export default function DetalleComida({ id }: { id: number }) {
  const nav = useNav()
  const comida = useLiveQuery(() => db.comidas.get(id), [id])
  const [nombre, setNombre] = useState('')
  const [borrar, setBorrar] = useState(false)
  const [editando, setEditando] = useState<{ indice: number | null; item: Ingrediente } | null>(null)
  const [corrigiendo, setCorrigiendo] = useState(false)
  const [textoCorreccion, setTextoCorreccion] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [errorCorreccion, setErrorCorreccion] = useState<string | null>(null)

  useEffect(() => {
    if (comida) setNombre(comida.nombre)
  }, [comida?.nombre]) // eslint-disable-line react-hooks/exhaustive-deps

  if (comida === undefined) return <div className="fondo-app fixed inset-0 z-40" />
  if (comida === null) return null

  const t = totalesComida(comida)
  const actualizar = (cambios: Parameters<typeof db.comidas.update>[1]) => db.comidas.update(id, cambios)
  const cambiarRaciones = (d: number) => actualizar({ raciones: Math.max(0.5, Math.round((comida.raciones + d) * 2) / 2) })

  const guardarItem = () => {
    if (!editando) return
    const item = { ...editando.item, nombre: editando.item.nombre.trim() || 'Ingrediente' }
    const items = [...comida.items]
    if (editando.indice === null) items.push(item)
    else items[editando.indice] = item
    void actualizar({ items })
    setEditando(null)
  }

  const enviarCorreccion = async () => {
    if (!textoCorreccion.trim()) return
    setEnviando(true)
    setErrorCorreccion(null)
    try {
      const { apiKey, modelo } = await obtenerAjustes()
      const r = await corregirAnalisis(apiKey, modelo, { nombre: comida.nombre, items: comida.items }, textoCorreccion.trim(), comida.origen === 'foto' ? comida.foto : undefined, comida.descripcion)
      if (!r.es_comida) throw new ErrorIA(r.nota || 'La IA dice que eso no es comida.')
      await actualizar({ nombre: r.nombre, items: r.items, confianza: r.confianza, nota: r.nota })
      setCorrigiendo(false)
      setTextoCorreccion('')
      nav.aviso('Resultados corregidos')
    } catch (e) {
      setErrorCorreccion(e instanceof ErrorIA ? e.message : 'No se pudo corregir. Reinténtalo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="anim-derecha fixed inset-0 z-40 flex flex-col bg-white">
      <div className="scroll flex-1">
        {/* Foto */}
        <div className="relative h-[44vh] min-h-[280px] w-full bg-[#EEF0F4]">
          {comida.foto ? (
            <img src={comida.foto} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="fondo-app flex h-full w-full items-center justify-center">
              <Utensils size={56} className="text-gris-claro" />
            </div>
          )}
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/30 to-transparent" />
          <div className="pt-safe absolute inset-x-0 top-0">
            <div className="flex h-14 items-center justify-between px-4">
              <button type="button" aria-label="Volver" onClick={nav.cerrar} className="presionable flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-black backdrop-blur">
                <ChevronLeft size={24} />
              </button>
              <p className="text-[17px] font-semibold text-white drop-shadow">Nutrición</p>
              <button type="button" aria-label="Borrar" onClick={() => setBorrar(true)} className="presionable flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-black backdrop-blur">
                <Trash2 size={20} />
              </button>
            </div>
          </div>
        </div>

        {/* Hoja blanca */}
        <div className="relative -mt-8 rounded-t-[28px] bg-white px-5 pb-6 pt-5">
          <span className="tabular rounded-full bg-[#F4F4F6] px-3 py-1 text-[13px] font-medium text-[#555]">{horaCorta(comida.hora)}</span>
          <textarea
            ref={(el) => {
              if (el) {
                el.style.height = 'auto'
                el.style.height = `${el.scrollHeight}px`
              }
            }}
            rows={1}
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value.replace(/\n/g, ' '))
              e.target.style.height = 'auto'
              e.target.style.height = `${e.target.scrollHeight}px`
            }}
            onBlur={() => nombre.trim() && nombre !== comida.nombre && actualizar({ nombre: nombre.trim() })}
            className="mt-3 block w-full resize-none overflow-hidden bg-transparent font-bold leading-tight outline-none"
            style={{ fontSize: 24 }}
            aria-label="Nombre"
          />
          <div className="mt-3 flex items-center justify-between">
            <span className="text-[15px] font-medium text-[#555]">Ración</span>
            <div className="flex h-11 shrink-0 items-center gap-1 rounded-full border border-black/10 px-1">
              <button type="button" aria-label="Menos ración" onClick={() => cambiarRaciones(-0.5)} className="flex h-9 w-9 items-center justify-center rounded-full">
                <Minus size={18} />
              </button>
              <span className="tabular min-w-8 text-center text-[17px] font-semibold">{decimal(comida.raciones).replace(',0', '')}</span>
              <button type="button" aria-label="Más ración" onClick={() => cambiarRaciones(0.5)} className="flex h-9 w-9 items-center justify-center rounded-full">
                <Plus size={18} />
              </button>
            </div>
          </div>

          <div className="tarjeta mt-3 flex items-center gap-4 px-5 py-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F4F6]">
              <Flame size={24} fill="#000" />
            </div>
            <div>
              <p className="text-[14px] text-[#555]">Calorías</p>
              <p className="tabular text-[32px] font-extrabold leading-none tracking-tight">{entero(t.kcal)}</p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-3">
            {(['proteina', 'carbohidratos', 'grasas'] as Macro[]).map((m) => (
              <div key={m} className="tarjeta px-3 py-3">
                <p className="flex items-center gap-1 text-[12px] text-[#555]">
                  <IconoMacro macro={m} size={14} /> {m === 'carbohidratos' ? 'Carbos' : NOMBRE_MACRO[m]}
                </p>
                <p className="tabular mt-1 text-[20px] font-bold" style={{ color: '#111' }}>
                  {t[m]} g
                </p>
                <div className="mt-2 h-1 rounded-full" style={{ background: COLOR[m], opacity: 0.85 }} />
              </div>
            ))}
          </div>

          {comida.nota && (
            <p className="mt-4 rounded-2xl bg-[#F7F7F9] px-4 py-3 text-[13px] leading-snug text-[#555]">
              {comida.confianza && <b className="mr-1">Confianza {comida.confianza}.</b>}
              {comida.nota}
            </p>
          )}

          <div className="mb-2 mt-6 flex items-center justify-between">
            <h2 className="text-[18px] font-bold">Ingredientes</h2>
            <button type="button" onClick={() => setEditando({ indice: null, item: { ...VACIO } })} className="presionable flex h-9 items-center gap-1 rounded-full bg-[#F4F4F6] px-3 text-[14px] font-semibold">
              <Plus size={16} /> Añadir
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {comida.items.length === 0 && <p className="py-4 text-center text-[14px] text-gris">Sin ingredientes</p>}
            {comida.items.map((it, i) => (
              <Tarjeta key={i} onClick={() => setEditando({ indice: i, item: { ...it } })} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold">{it.nombre}</p>
                  <p className="truncate text-[13px] text-gris">
                    {it.cantidad}
                    {comida.raciones !== 1 && ` × ${decimal(comida.raciones).replace(',0', '')}`}
                  </p>
                </div>
                <p className="tabular text-[15px] font-semibold">{entero(it.kcal * comida.raciones)} kcal</p>
                <Pencil size={14} className="text-gris-claro" />
              </Tarjeta>
            ))}
          </div>
        </div>
      </div>

      {/* Botones */}
      <div className="flex shrink-0 gap-3 border-t border-black/[.04] bg-white px-5 pt-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}>
        <BotonPrincipal variante="blanco" className="flex-[1.5] whitespace-nowrap !text-[15px]" onClick={() => setCorrigiendo(true)}>
          <Sparkles size={17} /> Corregir resultados
        </BotonPrincipal>
        <BotonPrincipal className="flex-1 !text-[15px]" onClick={nav.cerrar}>
          Hecho
        </BotonPrincipal>
      </div>

      {/* Editar ingrediente */}
      <Hoja abierta={!!editando} onCerrar={() => setEditando(null)} titulo={editando?.indice === null ? 'Añadir ingrediente' : 'Editar ingrediente'}>
        {editando && (
          <div className="flex flex-col gap-3">
            <Campo etiqueta="Nombre" valor={editando.item.nombre} onCambio={(v) => setEditando({ ...editando, item: { ...editando.item, nombre: v } })} />
            <Campo etiqueta="Cantidad (por ración)" valor={editando.item.cantidad} placeholder="p. ej. 150 g" onCambio={(v) => setEditando({ ...editando, item: { ...editando.item, cantidad: v } })} />
            <div className="grid grid-cols-2 gap-3">
              {(['kcal', 'proteina', 'carbohidratos', 'grasas'] as const).map((k) => (
                <Campo
                  key={k}
                  etiqueta={k === 'kcal' ? 'kcal' : `${NOMBRE_MACRO[k]} (g)`}
                  valor={String(editando.item[k]).replace('.', ',')}
                  numerico
                  onCambio={(v) => setEditando({ ...editando, item: { ...editando.item, [k]: Number(v.replace(',', '.')) || 0 } })}
                />
              ))}
            </div>
            <div className="mt-2 flex gap-3">
              {editando.indice !== null && (
                <button
                  type="button"
                  aria-label="Borrar ingrediente"
                  onClick={() => {
                    void actualizar({ items: comida.items.filter((_, i) => i !== editando.indice) })
                    setEditando(null)
                  }}
                  className="presionable flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#FFF0EF] text-mal"
                >
                  <Trash2 size={20} />
                </button>
              )}
              <BotonPrincipal onClick={guardarItem}>Guardar</BotonPrincipal>
            </div>
          </div>
        )}
      </Hoja>

      {/* Corregir con IA */}
      <Hoja abierta={corrigiendo} onCerrar={() => !enviando && setCorrigiendo(false)} titulo="Corregir resultados">
        <p className="mb-3 text-center text-[14px] text-gris">Cuéntale a la IA qué ha fallado y rehará el análisis.</p>
        <textarea
          value={textoCorreccion}
          onChange={(e) => setTextoCorreccion(e.target.value)}
          placeholder="Era medio plato y sin aceite"
          rows={3}
          className="w-full resize-none rounded-2xl bg-[#F4F4F6] p-4 text-[16px] outline-none"
        />
        {errorCorreccion && <p className="mt-2 text-center text-[14px] text-mal">{errorCorreccion}</p>}
        <BotonPrincipal className="mt-3" disabled={!textoCorreccion.trim() || enviando} onClick={enviarCorreccion}>
          {enviando ? (
            <>
              <Loader2 size={18} style={{ animation: 'girar 1s linear infinite' }} /> Corrigiendo…
            </>
          ) : (
            'Enviar corrección'
          )}
        </BotonPrincipal>
      </Hoja>

      <Dialogo
        abierto={borrar}
        titulo="¿Borrar esta comida?"
        texto="Se eliminará de tu registro."
        confirmar="Borrar"
        peligroso
        onCancelar={() => setBorrar(false)}
        onConfirmar={async () => {
          await db.comidas.delete(id)
          nav.cerrar()
        }}
      />
    </div>
  )
}

function Campo({ etiqueta, valor, onCambio, numerico, placeholder }: { etiqueta: string; valor: string; onCambio: (v: string) => void; numerico?: boolean; placeholder?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-medium text-gris">{etiqueta}</span>
      <input
        value={valor}
        placeholder={placeholder}
        inputMode={numerico ? 'decimal' : 'text'}
        onFocus={(e) => numerico && valor === '0' && e.target.select()}
        onChange={(e) => onCambio(numerico ? e.target.value.replace(/[^\d.,]/g, '') : e.target.value)}
        className="tabular h-12 w-full rounded-2xl bg-[#F4F4F6] px-4 text-[16px] outline-none"
      />
    </label>
  )
}
