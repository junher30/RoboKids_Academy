'use client'

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ApiError, api, type KitDetail, type Piece } from '@/api'
import { Icon } from '@/components/Icon'
import { thumbnails } from './shapes'
import { ViewCube } from './ViewCube'
import { Workplane, type ViewName, type WorkplaneApi } from './Workplane'

const tool = 'press inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold sm:px-3 sm:text-base hover:bg-azul/10 disabled:opacity-40'

export function Assembly({ kit, pieces, canSave }: { kit: KitDetail; pieces: Piece[]; canSave: boolean }) {
  const plane = useRef<WorkplaneApi>(null)
  const [placed, setPlaced] = useState(Math.min(kit.pasosArmados, pieces.length))
  const [chosen, setChosen] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [explode, setExplode] = useState(false)
  const [preview, setPreview] = useState(false)
  const [cube, setCube] = useState('')
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  // Referencia y no estado: un arrastre rápido llega antes de que React vuelva a dibujar.
  const dragging = useRef<number | null>(null)
  const queue = useRef(Promise.resolve())
  const step = pieces[placed]
  const complete = placed === pieces.length

  useEffect(() => { setThumbs(thumbnails(pieces)) }, [pieces])

  function move(next: number) {
    setPlaced(next)
    setChosen(null)
    setSelected(null)
    if (!canSave) return
    // Los guardados van en orden para que el último avance sea el que queda.
    queue.current = queue.current.then(async () => {
      try {
        await api(`/kits/versions/${kit.id}/assembly`, { pasos: next }, 'PUT')
        setProblem('')
      } catch (p) { setProblem('Tu avance no se guardó. ' + (p instanceof ApiError ? p.message : '')) }
    })
  }

  function tryPlace(index: number | null, point?: [number, number]) {
    if (index === null || !step) return setMessage('Primero elige una pieza de la bandeja.')
    if (index !== placed) return setMessage(`${pieces[index].nombre} va en otro paso. Lee la instrucción y busca la pieza indicada.`)
    if (point) plane.current?.dropFrom(index, ...point)
    setPreview(false)
    setMessage(placed + 1 === pieces.length ? '' : `${pieces[index].nombre}: bien colocada.`)
    move(placed + 1)
  }

  // Arrastrar desde la bandeja hasta el plano.
  function dragStart(e: PointerEvent<HTMLButtonElement>, index: number) {
    if (index < placed) return
    // Capturar el puntero mantiene el arrastre aunque salga del botón; si no se puede, sigue sin captura.
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch {}
    dragging.current = index
    setChosen(index)
    setMessage('')
  }
  function dragMove(e: PointerEvent, index: number) {
    if (dragging.current === index) plane.current?.dragMove(index, e.clientX, e.clientY)
  }
  function dragEnd(e: PointerEvent, index: number) {
    if (dragging.current !== index) return
    dragging.current = null
    const result = plane.current?.dragEnd(index, e.clientX, e.clientY)
    if (!result?.inside) return
    if (index !== placed) return setMessage(`${pieces[index].nombre} va en otro paso. Lee la instrucción y busca la pieza indicada.`)
    if (!result.near) return setMessage('Casi. Suelta la pieza sobre la silueta morada.')
    tryPlace(index, [e.clientX, e.clientY])
  }

  const info = selected !== null ? pieces[selected] : chosen !== null ? pieces[chosen] : null

  return <div className="mt-5 overflow-hidden rounded-3xl border-2 border-gris bg-blanco">
    <div role="toolbar" aria-label="Herramientas del armado" className="flex flex-wrap items-center gap-1 border-b-2 border-gris px-3 py-2">
      <button className={tool} disabled={!placed} onClick={() => { setMessage(''); move(placed - 1) }}>↶ Quitar última</button>
      <button className={tool} disabled={!placed} onClick={() => { setMessage(''); move(0) }}>Empezar de nuevo</button>
      <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-gris sm:block" />
      <button className={tool} aria-pressed={explode} onClick={() => setExplode(!explode)}>{explode ? 'Unir piezas' : 'Separar piezas'}</button>
      <button className={tool} aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Volver a mi armado' : 'Ver modelo terminado'}</button>
      <span className="ml-auto px-2 text-sm font-bold">{placed} de {pieces.length} piezas</span>
    </div>

    <div className="grid lg:grid-cols-[1fr_20rem]">
      <div className="relative h-[26rem] min-w-0 md:h-[34rem]">
        <Workplane ref={plane} pieces={pieces} placed={placed} explode={explode ? 0.9 : 0} preview={preview} selected={selected}
          onSelect={i => { setSelected(i); setChosen(null) }} onGhost={() => tryPlace(chosen)} onCamera={setCube} />
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-3">
          <div className="pointer-events-auto max-w-md rounded-2xl bg-blanco/95 p-4 shadow-[0_4px_18px_rgba(33,33,33,.12)]">
            {preview ? <p className="font-bold">Así queda el modelo terminado.</p>
              : step ? <div key={step.id} className="enter"><p className="text-sm font-bold text-purpura">Paso {placed + 1} de {pieces.length}</p><p className="mt-0.5 text-lg font-semibold">{step.instruccion}</p></div>
              : <div className="celebrate flex items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-purpura text-blanco"><Icon name="check" className="size-6" draw /></span><div><p className="text-lg font-extrabold">Modelo completo</p><p>Gíralo y separa las piezas para repasarlas.</p></div></div>}
          </div>
          <div className="pointer-events-auto"><ViewCube transform={cube} onView={name => plane.current?.view(name)} /></div>
        </div>
        <div className="absolute right-3 bottom-3 grid gap-1 rounded-xl bg-blanco/95 p-1 shadow-[0_4px_18px_rgba(33,33,33,.12)]">
          {([['inicio', '⌂', 'Vista inicial'], ['+', '+', 'Acercar'], ['-', '−', 'Alejar']] as const).map(([key, label, name]) =>
            <button key={key} aria-label={name} title={name} className="press grid size-11 place-items-center rounded-lg text-xl font-bold hover:bg-azul/10"
              onClick={() => key === 'inicio' ? plane.current?.view('inicio' as ViewName) : plane.current?.zoom(key === '+' ? 0.8 : 1.25)}>{label}</button>)}
        </div>
        <p className="pointer-events-none absolute bottom-3 left-3 hidden rounded-lg bg-blanco/90 px-3 py-1 text-sm md:block">Arrastra el plano para girar · rueda para acercar</p>
      </div>

      <aside className="border-t-2 border-gris lg:border-t-0 lg:border-l-2">
        <h2 className="px-4 pt-4 font-extrabold">Bandeja de piezas</h2>
        <p className="px-4 text-sm">Arrastra la pieza al plano o tócala y luego toca la silueta.</p>
        <ul className="grid max-h-[22rem] grid-cols-3 gap-2 overflow-y-auto p-4 lg:grid-cols-2">{pieces.map((piece, i) => {
          const used = i < placed
          return <li key={piece.id}>
            <button disabled={used || complete} aria-pressed={chosen === i}
              onPointerDown={e => dragStart(e, i)} onPointerMove={e => dragMove(e, i)} onPointerUp={e => dragEnd(e, i)}
              onClick={() => { if (!used) { setChosen(i); setSelected(null); setMessage('') } }}
              className={`press relative grid w-full touch-none justify-items-center gap-1 rounded-xl border-2 p-2 text-center text-xs font-semibold ${chosen === i ? 'border-purpura bg-purpura/10' : 'border-gris hover:border-azul'} ${used ? 'opacity-45' : ''}`}>
              {thumbs[piece.id]
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={thumbs[piece.id]} alt="" draggable={false} className="size-16 select-none" />
                : <span className="size-16 rounded-lg bg-gris/50" />}
              <span className="leading-tight">{piece.nombre}</span>
              {used && <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-purpura text-blanco"><Icon name="check" className="size-3.5" /><span className="sr-only">colocada</span></span>}
            </button>
          </li>
        })}</ul>
        <div className="border-t-2 border-gris p-4">
          {info ? <><p className="text-sm font-bold text-purpura">Pieza</p><p className="text-lg font-extrabold">{info.nombre}</p><p>{info.instruccion}</p></>
            : <p className="text-sm">Toca una pieza del modelo para ver qué es.</p>}
          {chosen !== null && step && <button className="press mt-3 min-h-11 w-full rounded-xl bg-rojo px-4 text-lg font-bold text-blanco hover:bg-purpura" onClick={() => tryPlace(chosen)}>Colocar pieza</button>}
          <p role="status" className="mt-2 min-h-6 font-semibold">{message}</p>
          <p role="alert" className="font-semibold empty:hidden">{problem}</p>
        </div>
      </aside>
    </div>
  </div>
}
