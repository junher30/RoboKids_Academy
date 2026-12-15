/** Foto de perfil o, si no hay, las iniciales. `version` cambia con cada foto para no mostrar la anterior. */
export function Avatar({ id, name, version, muted, className = 'size-11' }: { id?: string; name: string; version?: number | null; muted?: boolean; className?: string }) {
  if (id && version) return <img src={`/v1/photos/${id}?v=${version}`} alt="" className={`shrink-0 rounded-full bg-cielo object-cover ${muted ? 'opacity-50 grayscale' : ''} ${className}`} />
  const initials = name.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full font-extrabold ${muted ? 'bg-gris text-carbon/60' : 'bg-amarillo text-carbon'} ${className}`}>{initials}</span>
}
