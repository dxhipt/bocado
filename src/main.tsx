import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { LimiteErrores } from './components/Fallo'
import { pedirAlmacenamientoPersistente } from './db'

registerSW({ immediate: true })
void pedirAlmacenamientoPersistente()

if (import.meta.env.DEV && new URLSearchParams(location.search).has('demo')) {
  void import('./lib/demo').then((m) => m.cargarDemo())
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LimiteErrores>
      <App />
    </LimiteErrores>
  </StrictMode>,
)
