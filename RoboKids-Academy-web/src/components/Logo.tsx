// El logo no tiene fondo: las vistas claras van sobre azul y la azul sobre blanco. El dibujo es el original sin los ojos; los ojos y los circuitos van encima para poder animarse.
const views = {
  escudo: { href: '/logo-escudo.webp', box: '182 104 660 554', height: 554 },
  completo: { href: '/logo-completo.webp', box: '182 104 660 816', height: 816 },
  // Para fondo blanco.
  azul: { href: '/logo-azul.webp', box: '182 104 660 816', height: 816 },
}

/** `loops`: ciclos de apertura de ojos. Con 0 queda quieto, como el original. */
export function Logo({ view = 'escudo', loops = 0, className = '' }: {
  view?: keyof typeof views; loops?: number | 'infinite'; className?: string
}) {
  const { href, box, height } = views[view]
  const onWhite = view === 'azul'
  const eye = onWhite ? 'var(--color-azul)' : '#6CF9FE'
  return (
    <svg viewBox={box} role="img" aria-label="Logo de RoboKids Academy" className={'logo-hover shrink-0 ' + className}
      style={{ ...(loops && { '--logo-loops': loops }) } as React.CSSProperties}>
      <image href={href} x={182} y={104} width={660} height={height} />
      <g className="logo-closed" fill="none" stroke={eye} strokeWidth="11.5">
        <path d="M434 313v-2.500a24 24 0 0 1 48 0v2.500" /><path d="M551 313v-2.500a24 24 0 0 1 48 0v2.500" />
      </g>
      {[458, 575].map(cx => <g key={cx} className="logo-open">
        <ellipse cx={cx} cy="297" rx="23" ry="27" fill={eye} /><ellipse cx={cx + 2} cy="299" rx="11" ry="14" fill={onWhite ? '#fff' : '#03248D'} /><circle cx={cx + 7} cy="290" r="5" fill={onWhite ? 'var(--color-azul)' : '#fff'} />
      </g>)}
      <g fill="none" stroke={onWhite ? 'var(--color-naranja)' : '#fff'} strokeWidth="7" strokeLinecap="round">
        <path className="logo-pulse" pathLength={1} d="M359 422v77l58 57" /><path className="logo-pulse" pathLength={1} d="M290 472v25l73 78" />
      </g>
    </svg>
  )
}
