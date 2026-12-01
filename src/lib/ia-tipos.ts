/** Error con mensaje ya listo para mostrar al usuario */
export class ErrorIA extends Error {
  reintentable: boolean
  constructor(mensaje: string, reintentable = true) {
    super(mensaje)
    this.reintentable = reintentable
  }
}

/** Trozo de contenido que se envía a la IA, independiente del proveedor */
export type Parte = { tipo: 'imagen'; dataUrl: string } | { tipo: 'texto'; texto: string }
