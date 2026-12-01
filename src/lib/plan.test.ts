import { describe, expect, it } from 'vitest'
import { calcularPlan, metabolismoBasal, pesoMinimoSaludable, validarPesoObjetivo, repartirMacros } from './plan'

const hoy = new Date(2026, 0, 1)

describe('calcularPlan', () => {
  it('caso obligatorio: hombre 30 años, 180 cm, 85 kg, 3–5 entrenos, 78 kg a 0,5 kg/sem', () => {
    const p = calcularPlan({
      sexo: 'hombre', edad: 30, alturaCm: 180, pesoKg: 85, entrenos: '3-5',
      objetivo: 'perder', pesoObjetivo: 78, ritmo: 0.5, hoy,
    })
    expect(p.basal).toBe(1830)
    expect(p.gasto).toBeCloseTo(2837, -1)
    expect(p.kcal).toBe(2290)
    expect(p.proteina).toBe(170)
    expect(p.grasas).toBe(69)
    expect(p.carbohidratos).toBe(247)
    expect(p.semanas).toBe(14)
    expect(p.recortado).toBe(false)
    expect(p.mensaje).toBeNull()
    expect(p.fechaObjetivo!.getTime()).toBe(hoy.getTime() + 14 * 7 * 86400000)
  })

  it('basal de mujer y de "otro"', () => {
    expect(metabolismoBasal('mujer', 60, 165, 30)).toBeCloseTo(600 + 1031.25 - 150 - 161)
    expect(metabolismoBasal('otro', 60, 165, 30)).toBeCloseTo(600 + 1031.25 - 150 - 78)
  })

  it('mantener = gasto, sin fecha', () => {
    const p = calcularPlan({
      sexo: 'hombre', edad: 30, alturaCm: 180, pesoKg: 85, entrenos: '3-5',
      objetivo: 'mantener', pesoObjetivo: 85, ritmo: 0.5, hoy,
    })
    expect(p.kcal).toBe(2840)
    expect(p.proteina).toBe(136) // 1,6 g/kg
    expect(p.semanas).toBeNull()
    expect(p.fechaObjetivo).toBeNull()
  })

  it('ganar suma el ajuste y usa 1,8 g/kg', () => {
    const p = calcularPlan({
      sexo: 'hombre', edad: 30, alturaCm: 180, pesoKg: 70, entrenos: '6+',
      objetivo: 'ganar', pesoObjetivo: 75, ritmo: 0.25, hoy,
    })
    const gasto = (700 + 1125 - 150 + 5) * 1.725
    expect(p.kcal).toBe(Math.round((gasto + 275) / 10) * 10)
    expect(p.proteina).toBe(126)
    expect(p.semanas).toBe(20)
  })

  it('el déficit nunca supera el 25 % del gasto', () => {
    const p = calcularPlan({
      sexo: 'hombre', edad: 30, alturaCm: 180, pesoKg: 85, entrenos: '3-5',
      objetivo: 'perder', pesoObjetivo: 75, ritmo: 1.0, hoy,
    })
    // gasto 2836,5 → déficit máx 709,1 → 2127,4 → 2130
    expect(p.kcal).toBe(2130)
    expect(p.recortado).toBe(true)
    expect(p.ritmoReal).toBeCloseTo((2836.5 * 0.25 * 7) / 7700, 5)
    expect(p.semanas).toBeCloseTo(10 / p.ritmoReal, 5)
    expect(p.mensaje).toMatch(/ajustado tu ritmo/)
  })

  it('nunca baja de 1.200 kcal en mujer', () => {
    const p = calcularPlan({
      sexo: 'mujer', edad: 60, alturaCm: 152, pesoKg: 55, entrenos: '0-2',
      objetivo: 'perder', pesoObjetivo: 50, ritmo: 1.0, hoy,
    })
    expect(p.kcal).toBe(1200)
    expect(p.recortado).toBe(true)
  })

  it('nunca baja de 1.500 kcal en hombre ni de 1.350 en "otro"', () => {
    const base = { edad: 70, alturaCm: 160, pesoKg: 60, entrenos: '0-2' as const, objetivo: 'perder' as const, pesoObjetivo: 55, ritmo: 1.0, hoy }
    expect(calcularPlan({ ...base, sexo: 'hombre' }).kcal).toBe(1500)
    expect(calcularPlan({ ...base, sexo: 'otro' }).kcal).toBe(1350)
  })

  it('si el gasto ya está por debajo del mínimo, no hay déficit ni fecha', () => {
    const p = calcularPlan({
      sexo: 'mujer', edad: 80, alturaCm: 150, pesoKg: 45, entrenos: '0-2',
      objetivo: 'perder', pesoObjetivo: 43, ritmo: 0.5, hoy,
    })
    expect(p.kcal).toBe(1200)
    expect(p.ritmoReal).toBe(0)
    expect(p.fechaObjetivo).toBeNull()
    expect(p.mensaje).toMatch(/no es seguro/)
  })

  it('con IMC > 30 la proteína se calcula sobre el peso de IMC 27', () => {
    // 180 cm, 110 kg → IMC 34 → base 27 × 3,24 = 87,48 kg → 175 g
    const m = repartirMacros(2500, 'perder', 110, 180)
    expect(m.proteina).toBe(175)
  })
})

describe('peso objetivo', () => {
  it('IMC mínimo 18,5', () => {
    expect(pesoMinimoSaludable(180)).toBe(60)
    const v = validarPesoObjetivo('perder', 70, 55, 180)
    expect(v.valido).toBe(false)
    expect(v.mensaje).toMatch(/60,0 kg/)
  })

  it('perder exige un objetivo menor y ganar uno mayor', () => {
    expect(validarPesoObjetivo('perder', 80, 82, 180).valido).toBe(false)
    expect(validarPesoObjetivo('ganar', 80, 78, 180).valido).toBe(false)
    expect(validarPesoObjetivo('perder', 80, 75, 180).valido).toBe(true)
    expect(validarPesoObjetivo('ganar', 80, 85, 180).valido).toBe(true)
  })
})
