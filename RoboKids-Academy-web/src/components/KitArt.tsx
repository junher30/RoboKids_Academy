// Ilustración por categoría, hasta disponer de la imagen de cada kit.
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export function KitArt({ category, className = '' }: { category: string; className?: string }) {
  return <svg viewBox="0 0 240 140" aria-hidden="true" className={className} {...line}>
    {category === 'Electrónica' ? <>
      <path d="M40 112V70m0-18V28h62m36 0h62v84h-62M102 112H40" />
      <path d="M26 70h28M32 52h16" /><circle cx="120" cy="28" r="18" /><path d="m107 15 26 26m0-26-26 26" />
      <path d="m102 112 30-18" /><circle cx="102" cy="112" r="4" /><circle cx="138" cy="112" r="4" />
    </> : <>
      <path d="M52 84h132l14-22H70Z" /><path d="M78 62V36h52v26M150 62V46h22v16M188 62V34h14v28" />
      <circle cx="84" cy="98" r="24" /><circle cx="84" cy="98" r="7" /><circle cx="172" cy="102" r="16" />
      <path d="M214 38c6 6 6 14 0 20m10-28c12 12 12 26 0 38" />
    </>}
  </svg>
}
