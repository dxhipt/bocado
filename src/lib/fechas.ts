export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const INICIALES_DIA = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
export const DIAS_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

const dos = (n: number) => String(n).padStart(2, '0')

/** Clave AAAA-MM-DD en hora local */
export function claveDia(d: Date = new Date()): string {
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
}

export function desdeClave(clave: string): Date {
  const [a, m, d] = clave.split('-').map(Number)
  return new Date(a, m - 1, d)
}

export function sumarDias(d: Date, n: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

/** Lunes de la semana de d (semana española: lunes a domingo) */
export function lunesDe(d: Date): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dia = (r.getDay() + 6) % 7
  r.setDate(r.getDate() - dia)
  return r
}

export function edadDesde(nacimiento: string, hoy: Date = new Date()): number {
  const n = desdeClave(nacimiento)
  let edad = hoy.getFullYear() - n.getFullYear()
  const m = hoy.getMonth() - n.getMonth()
  if (m < 0 || (m === 0 && hoy.getDate() < n.getDate())) edad--
  return edad
}

export function fechaLarga(d: Date): string {
  return `${d.getDate()} de ${MESES[d.getMonth()]}`
}

export function fechaLargaConAno(d: Date): string {
  const hoy = new Date()
  return d.getFullYear() === hoy.getFullYear() ? fechaLarga(d) : `${fechaLarga(d)} de ${d.getFullYear()}`
}

export function horaCorta(ts: number): string {
  const d = new Date(ts)
  return `${dos(d.getHours())}:${dos(d.getMinutes())}`
}

export function diasEnMes(mes: number, ano: number): number {
  return new Date(ano, mes + 1, 0).getDate()
}
