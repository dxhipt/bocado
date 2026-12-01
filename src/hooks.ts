import { useLiveQuery } from 'dexie-react-hooks'
import { AJUSTES_INICIALES, db, type Ajustes, type Perfil } from './db'

/** undefined = cargando, null = no existe */
export function usePerfil(): Perfil | null | undefined {
  return useLiveQuery(async () => (await db.perfil.get(1)) ?? null, [])
}

/** undefined mientras carga */
export function useAjustesCargados(): Ajustes | undefined {
  return useLiveQuery(async () => ({ ...AJUSTES_INICIALES, ...((await db.ajustes.get(1)) ?? {}) }), [])
}

export function useAjustes(): Ajustes {
  return useAjustesCargados() ?? AJUSTES_INICIALES
}
