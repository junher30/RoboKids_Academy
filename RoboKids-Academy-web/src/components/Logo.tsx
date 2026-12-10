// Escudo de CEA School. Tiene borde blanco propio, así que funciona sobre fondo claro u oscuro.
// `view` y `loops` se aceptan por compatibilidad con la versión base y no cambian nada.
export function Logo({ className = '' }: { view?: string; loops?: number | 'infinite'; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/cea-escudo.png" width={240} height={300} alt="Escudo de CEA School" className={'w-auto shrink-0 object-contain ' + className} />
}
