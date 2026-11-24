import type { Escena, Estado } from './retos'

const s = 60
const colors = { pared: 'var(--color-azul)', meta: 'var(--color-rojo)', estrella: 'var(--color-amarillo)' }
const names = ['el este', 'el sur', 'el oeste', 'el norte']

export function Stage({ escena, estado }: { escena: Escena; estado: Estado }) {
  const at = (key: string) => key.split(',').map(Number)
  const [mx, my] = at(escena.meta)
  return (
    <svg viewBox={`-2 -2 ${escena.ancho * s + 4} ${escena.alto * s + 4}`} className="w-full" role="img"
      aria-label={`Robot en columna ${estado.x + 1}, fila ${estado.y + 1}, mirando hacia ${names[estado.dir]}. Estrellas pendientes: ${estado.estrellas.length}. Meta en columna ${mx + 1}, fila ${my + 1}.`}>
      {Array.from({ length: escena.ancho * escena.alto }, (_, i) =>
        <rect key={i} x={(i % escena.ancho) * s} y={Math.floor(i / escena.ancho) * s} width={s} height={s} fill="var(--color-blanco)" stroke="var(--color-gris)" strokeWidth="2" />)}
      {[...escena.paredes].map(key => { const [x, y] = at(key); return <rect key={key} x={x * s + 3} y={y * s + 3} width={s - 6} height={s - 6} rx="10" fill={colors.pared} /> })}
      <g transform={`translate(${mx * s} ${my * s})`}>
        <path d="M18 50V10" stroke="var(--color-carbon)" strokeWidth="4" strokeLinecap="round" /><path d="M18 11h26l-7 9 7 9H18Z" fill={colors.meta} />
      </g>
      {estado.estrellas.map(key => { const [x, y] = at(key); return <path key={key} transform={`translate(${x * s + 30} ${y * s + 30})`} d="m0-19 5.6 12.2 13.4 1.4-10 9 2.8 13.2L0 9l-11.8 6.8 2.8-13.2-10-9 13.4-1.4Z" fill={colors.estrella} stroke="var(--color-carbon)" strokeWidth="2" strokeLinejoin="round" /> })}
      <g className="transition-transform duration-200 motion-reduce:transition-none" style={{ transform: `translate(${estado.x * s + 30}px, ${estado.y * s + 30}px) rotate(${estado.dir * 90}deg)` }}>
        <rect x="-20" y="-24" width="30" height="8" rx="3" fill="var(--color-carbon)" /><rect x="-20" y="16" width="30" height="8" rx="3" fill="var(--color-carbon)" />
        <rect x="-22" y="-18" width="40" height="36" rx="10" fill="var(--color-purpura)" />
        <path d="M18-8 27 0l-9 8Z" fill="var(--color-naranja)" /><circle cx="8" cy="-8" r="5" fill="#fff" /><circle cx="8" cy="8" r="5" fill="#fff" />
      </g>
    </svg>
  )
}
