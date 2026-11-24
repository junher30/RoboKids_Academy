export function Badge({ earned }: { earned: boolean }) {
  return <svg viewBox="0 0 64 72" aria-hidden="true" className="h-18 w-16 shrink-0">
    <path d="M18 40 12 70l20-10 20 10-6-30Z" fill={earned ? 'var(--color-azul)' : 'var(--color-gris)'} />
    <circle cx="32" cy="28" r="26" fill={earned ? 'var(--color-amarillo)' : 'var(--color-blanco)'} stroke={earned ? 'var(--color-naranja)' : 'var(--color-gris)'} strokeWidth="4" />
    <path d="m32 11 5 11 12 1.300-9 8 2.500 12L32 37l-10.500 6.300 2.500-12-9-8L27 22Z" fill={earned ? 'var(--color-purpura)' : 'var(--color-gris)'} />
  </svg>
}
