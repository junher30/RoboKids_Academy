import { Button } from './Button'

export function Load({ error, retry }: { error: string; retry: () => void }) {
  if (!error) return <p role="status">Cargando…</p>
  return <div role="alert" className="flex flex-wrap items-center gap-4 rounded-xl border-2 border-rojo p-4 font-semibold">
    {error}<Button variant="contorno" onClick={retry}>Reintentar</Button>
  </div>
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  return <div>
    <p className="text-sm font-semibold">{label}: {value} de {max}</p>
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="mt-1.5 h-3 overflow-hidden rounded-full bg-gris">
      <div className="h-full origin-left rounded-full bg-naranja transition-transform duration-300 ease-out motion-reduce:transition-none" style={{ transform: `scaleX(${max ? value / max : 0})` }} />
    </div>
  </div>
}
