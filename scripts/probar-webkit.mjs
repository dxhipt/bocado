// Recorre el onboarding en WebKit (motor de Safari) emulando un iPhone y muestra los errores.
// Uso: node scripts/probar-webkit.mjs [url]
import { webkit, devices } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5173/'
const browser = await webkit.launch()
const page = await browser.newPage({ ...devices['iPhone 13'] })
// Simula el fallo de Safari en iOS: abrir cualquier cursor de IndexedDB lanza UnknownError
await page.addInitScript(() => {
  const romper = (proto, metodo) => {
    proto[metodo] = function () {
      throw new DOMException('Unable to open cursor', 'UnknownError')
    }
  }
  romper(IDBObjectStore.prototype, 'openCursor')
  romper(IDBObjectStore.prototype, 'openKeyCursor')
  romper(IDBIndex.prototype, 'openCursor')
  romper(IDBIndex.prototype, 'openKeyCursor')
})
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.log(`[consola ${m.type()}]`, m.text()))
page.on('pageerror', (e) => console.log('[ERROR DE PÁGINA]', e.message, '\n', e.stack))

const pulsar = async (texto) => {
  await page.getByRole('button', { name: texto, exact: false }).first().click()
  await page.waitForTimeout(500)
}

await page.goto(url)
await page.waitForTimeout(1500)
await pulsar('Empezar')
await pulsar('Hombre')
await pulsar('Continuar')
await pulsar('3–5')
await pulsar('Continuar')
await pulsar('Continuar') // medidas
await pulsar('Continuar') // nacimiento
await pulsar('Perder peso')
await pulsar('Continuar')
await pulsar('Continuar') // peso objetivo
await pulsar('Continuar') // ritmo
await page.waitForTimeout(4500) // creando plan
console.log('--- Plan ---\n', (await page.innerText('body')).slice(0, 200))
await pulsar('Empezar')
await page.waitForTimeout(2500)
console.log('--- Tras Empezar ---\n', (await page.innerText('body')).slice(0, 300) || '(PANTALLA VACÍA)')
await pulsar('Progreso')
await page.waitForTimeout(2000)
console.log('--- Progreso ---\n', (await page.innerText('body')).slice(0, 200))
await pulsar('Recetas')
await page.waitForTimeout(1000)
console.log('--- Recetas ---\n', (await page.innerText('body')).slice(0, 120))
await pulsar('Ajustes')
await page.waitForTimeout(1000)
console.log('--- Ajustes ---\n', (await page.innerText('body')).slice(0, 120))
await page.screenshot({ path: process.env.CAPTURA ?? 'webkit.png' })
await browser.close()
