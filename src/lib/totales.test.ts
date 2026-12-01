import { describe, expect, it } from 'vitest'
import { calcularRachas, estadoDia, sumarItems } from './totales'
import { kcalEjercicio } from './ejercicio'

describe('totales', () => {
  it('suma items y escala por raciones', () => {
    const t = sumarItems(
      [
        { nombre: 'a', cantidad: '', kcal: 100, proteina: 10, carbohidratos: 5, grasas: 2 },
        { nombre: 'b', cantidad: '', kcal: 50, proteina: 1, carbohidratos: 10, grasas: 1 },
      ],
      1.5,
    )
    expect(t).toEqual({ kcal: 225, proteina: 17, carbohidratos: 23, grasas: 5 })
  })

  it('estado del día ±10 %', () => {
    expect(estadoDia(2000, 2000, true)).toBe('ok')
    expect(estadoDia(2210, 2000, true)).toBe('pasado')
    expect(estadoDia(1790, 2000, true)).toBe('bajo')
    expect(estadoDia(0, 2000, false)).toBe('vacio')
  })

  it('rachas', () => {
    const hoy = new Date(2026, 5, 10)
    const dias = new Set(['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-04', '2026-06-08', '2026-06-09'])
    expect(calcularRachas(dias, hoy)).toEqual({ actual: 2, mejor: 4 })
    dias.add('2026-06-10')
    expect(calcularRachas(dias, hoy).actual).toBe(3)
  })

  it('kcal de ejercicio con MET', () => {
    // correr medio 9,8 MET × 80 kg × 0,5 h = 392
    expect(kcalEjercicio('correr', 'media', 30, 80)).toBe(392)
  })
})
