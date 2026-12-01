import { Component, useEffect, useState, type ReactNode } from 'react'

function PantallaError({ error }: { error: string }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <div className="fondo-app pt-safe fixed inset-0 z-[100] flex flex-col overflow-y-auto px-6 pb-10">
      <h1 className="mt-10 text-[24px] font-bold">Algo ha fallado</h1>
      <p className="mt-2 text-[15px] text-gris">Tus datos están a salvo. Haz una captura de esta pantalla y envíala para poder arreglarlo.</p>
      <pre className="mt-5 whitespace-pre-wrap break-words rounded-2xl bg-white p-4 font-mono text-[12px] leading-snug text-[#333] shadow-[0_4px_24px_rgba(0,0,0,.05)]">{error}</pre>
      <button type="button" onClick={() => location.reload()} className="mt-5 h-14 rounded-full bg-black text-[17px] font-semibold text-white">
        Reintentar
      </button>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(error)
            setCopiado(true)
          } catch {
            /* sin portapapeles */
          }
        }}
        className="mt-2 h-12 rounded-full text-[16px] font-semibold"
      >
        {copiado ? 'Copiado' : 'Copiar el error'}
      </button>
    </div>
  )
}

function describir(e: unknown): string {
  const info = `${navigator.userAgent}\n${navigator.standalone ? 'App instalada' : 'Navegador'}`
  if (e instanceof Error) return `${e.name}: ${e.message}\n\n${(e.stack ?? '').split('\n').slice(0, 8).join('\n')}\n\n${info}`
  return `${String(e)}\n\n${info}`
}

declare global {
  interface Navigator {
    standalone?: boolean
  }
}

/** Errores de render de React */
export class LimiteErrores extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null }
  static getDerivedStateFromError(e: unknown) {
    return { error: describir(e) }
  }
  render() {
    if (this.state.error) return <PantallaError error={this.state.error} />
    return (
      <>
        <ErroresGlobales />
        {this.props.children}
      </>
    )
  }
}

/** Errores fuera de React (promesas sin capturar, IndexedDB…) */
function ErroresGlobales() {
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const alError = (ev: ErrorEvent) => setError(describir(ev.error ?? ev.message))
    const alRechazo = (ev: PromiseRejectionEvent) => setError(describir(ev.reason))
    window.addEventListener('error', alError)
    window.addEventListener('unhandledrejection', alRechazo)
    return () => {
      window.removeEventListener('error', alError)
      window.removeEventListener('unhandledrejection', alRechazo)
    }
  }, [])
  return error ? <PantallaError error={error} /> : null
}
