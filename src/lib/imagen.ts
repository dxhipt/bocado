/** Carga un File/Blob/dataURL como imagen respetando la orientación EXIF */
async function cargar(origen: Blob | string): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof origen !== 'string' && 'createImageBitmap' in window) {
    try {
      return await createImageBitmap(origen, { imageOrientation: 'from-image' })
    } catch {
      /* seguimos con <img> */
    }
  }
  const url = typeof origen === 'string' ? origen : URL.createObjectURL(origen)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return img
  } finally {
    if (typeof origen !== 'string') URL.revokeObjectURL(url)
  }
}

function aJpeg(fuente: CanvasImageSource, w: number, h: number, maxLado: number, calidad: number): string {
  const escala = Math.min(1, maxLado / Math.max(w, h))
  const cw = Math.round(w * escala)
  const ch = Math.round(h * escala)
  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(fuente, 0, 0, cw, ch)
  return canvas.toDataURL('image/jpeg', calidad)
}

export interface FotoPreparada {
  foto: string // ≤ 1568 px, JPEG 0,85
  miniatura: string // ~400 px
}

export async function prepararFoto(origen: Blob | string): Promise<FotoPreparada> {
  const img = await cargar(origen)
  const w = 'naturalWidth' in img ? img.naturalWidth : img.width
  const h = 'naturalHeight' in img ? img.naturalHeight : img.height
  const foto = aJpeg(img, w, h, 1568, 0.85)
  const miniatura = aJpeg(img, w, h, 400, 0.8)
  if ('close' in img) img.close()
  return { foto, miniatura }
}

/** Captura un fotograma de un <video> como data URL JPEG a máxima resolución */
export function capturarVideo(video: HTMLVideoElement): string {
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  canvas.getContext('2d')!.drawImage(video, 0, 0)
  return canvas.toDataURL('image/jpeg', 0.92)
}

export function base64DeDataUrl(dataUrl: string): string {
  return dataUrl.slice(dataUrl.indexOf(',') + 1)
}
