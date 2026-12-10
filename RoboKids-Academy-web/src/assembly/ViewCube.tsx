import type { ViewName } from './Workplane'

const faces: [ViewName, string, string][] = [
  ['frente', 'Frente', 'translateZ(32px)'], ['atras', 'Atrás', 'rotateY(180deg) translateZ(32px)'],
  ['derecha', 'Derecha', 'rotateY(90deg) translateZ(32px)'], ['izquierda', 'Izquierda', 'rotateY(-90deg) translateZ(32px)'],
  ['arriba', 'Arriba', 'rotateX(90deg) translateZ(32px)'],
]

/** Cubo de vistas: gira con la cámara y cada cara lleva a esa vista. */
export function ViewCube({ transform, onView }: { transform: string; onView: (name: ViewName) => void }) {
  return <div className="grid justify-items-center gap-1">
    <div className="size-16 [perspective:400px]" role="group" aria-label="Cubo de vistas">
      <div className="relative size-16 [transform-style:preserve-3d]" style={{ transform: `translateZ(-32px) ${transform}` }}>
        {faces.map(([name, label, place]) => <button key={name} onClick={() => onView(name)} aria-label={`Vista: ${label}`}
          className="absolute inset-0 grid place-items-center border border-[#8FA8CC] bg-blanco/95 text-[10px] font-bold text-carbon [backface-visibility:hidden] hover:bg-azul hover:text-blanco"
          style={{ transform: place }}>{label}</button>)}
      </div>
    </div>
  </div>
}
