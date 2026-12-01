const nf0 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: true })
const nf1 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Entero con separador de miles español (incluye 4 cifras: 2.290) */
export function entero(n: number): string {
  const r = Math.round(n)
  if (Math.abs(r) >= 1000 && Math.abs(r) < 10000) {
    // Intl en es-ES no agrupa números de 4 cifras; lo forzamos
    const s = String(Math.abs(r))
    return (r < 0 ? '-' : '') + s.slice(0, s.length - 3) + '.' + s.slice(-3)
  }
  return nf0.format(r)
}

export function decimal(n: number): string {
  return nf1.format(n)
}

export function kg(n: number): string {
  return `${decimal(n)} kg`
}
