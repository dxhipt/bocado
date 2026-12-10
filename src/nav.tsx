import { createContext, useContext } from 'react'

export type Ruta =
  | { tipo: 'escanear'; modo?: 'foto' | 'barras' }
  | { tipo: 'detalle'; id: number }
  | { tipo: 'describir' }
  | { tipo: 'ejercicio' }
  | { tipo: 'peso' }
  | { tipo: 'sinClave' }
  | { tipo: 'datos' }
  | { tipo: 'nuevaReceta' }
  | { tipo: 'receta'; id: number }

export interface Nav {
  abrir: (r: Ruta) => void
  cerrar: () => void
  reemplazar: (r: Ruta) => void
  irAPestana: (p: Pestana) => void
  aviso: (m: string) => void
  dia: string // día seleccionado en Inicio (AAAA-MM-DD)
  setDia: (d: string) => void
}

export type Pestana = 'inicio' | 'progreso' | 'recetas' | 'ajustes'

export const NavContext = createContext<Nav>(null as unknown as Nav)
export const useNav = () => useContext(NavContext)
