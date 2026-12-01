import { describe, expect, it } from 'vitest'
import { cantidadPropuesta, leerCantidad } from './openfoodfacts'

describe('Open Food Facts', () => {
  it('lee cantidades con distintas unidades', () => {
    expect(leerCantidad('500 ml')).toEqual({ cantidad: 500, unidad: 'ml' })
    expect(leerCantidad('50 cl')).toEqual({ cantidad: 500, unidad: 'ml' })
    expect(leerCantidad('1,5 L')).toEqual({ cantidad: 1500, unidad: 'ml' })
    expect(leerCantidad('330ml')).toEqual({ cantidad: 330, unidad: 'ml' })
    expect(leerCantidad('1 kg')).toEqual({ cantidad: 1000, unidad: 'g' })
    expect(leerCantidad('pack')).toBeUndefined()
  })

  it('propone el envase entero si es individual', () => {
    expect(cantidadPropuesta({ envase: 500, racion: 100 })).toBe(500) // botella de 500 ml
    expect(cantidadPropuesta({ envase: 1500, racion: 250 })).toBe(250) // botella grande: la ración
    expect(cantidadPropuesta({ envase: 1500, racion: 100 })).toBe(100)
    expect(cantidadPropuesta({})).toBe(100)
  })
})
