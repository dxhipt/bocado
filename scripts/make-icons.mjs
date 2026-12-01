// Genera los iconos PNG de Bocado (círculo negro con un mordisco) sin dependencias.
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc32 = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

// Geometría en unidades 0..100 (igual que public/icon.svg)
const inside = (x, y) => {
  const c = (cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r
  const body = c(50, 52, 30)
  const bite = c(74, 28, 12) || c(82, 44, 10)
  const chips = c(38, 42, 4) || c(56, 62, 4) || c(36, 64, 3)
  return body && !bite && !chips
}

function png(size) {
  const ss = 4
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0
    for (let px = 0; px < size; px++) {
      let hits = 0
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) {
          const x = ((px + (sx + 0.5) / ss) / size) * 100
          const y = ((py + (sy + 0.5) / ss) / size) * 100
          if (inside(x, y)) hits++
        }
      const v = Math.round(255 * (1 - hits / (ss * ss)))
      const o = py * (size * 4 + 1) + 1 + px * 4
      raw[o] = raw[o + 1] = raw[o + 2] = v
      raw[o + 3] = 255
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync('public', { recursive: true })
writeFileSync('public/pwa-192.png', png(192))
writeFileSync('public/pwa-512.png', png(512))
writeFileSync('public/apple-touch-icon.png', png(180))
console.log('Iconos generados en public/')
