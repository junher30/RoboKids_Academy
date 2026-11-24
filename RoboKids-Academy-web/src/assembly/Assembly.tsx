'use client'

import { useMemo, useRef, useState } from 'react'
import { ApiError, api, type KitDetail, type Piece } from '@/api'
import { Button } from '@/components/Button'
import { Progress } from '@/components/Load'
import { Scene } from './Scene'

// Orden estable que no revela el paso siguiente.
const shuffle = (pieces: Piece[]) => [...pieces].sort((a, b) => a.nombre.split('').reverse().join('').localeCompare(b.nombre.split('').reverse().join('')))

export function Assembly({ kit, pieces, canSave }: { kit: KitDetail; pieces: Piece[]; canSave: boolean }) {
  const [placed, setPlaced] = useState(Math.min(kit.pasosArmados, pieces.length))
  const [chosen, setChosen] = useState('')
  const [explode, setExplode] = useState(0)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const queue = useRef(Promise.resolve())
  const step = pieces[placed]
  const tray = useMemo(() => shuffle(pieces), [pieces])

  function move(next: number) {
    setPlaced(next)
    setChosen('')
    if (!canSave) return
    // Los guardados van en orden para que el último avance sea el que queda.
    queue.current = queue.current.then(async () => {
      try {
        await api(`/kits/versions/${kit.id}/assembly`, { pasos: next }, 'PUT')
        setProblem('')
      } catch (p) { setProblem('Tu avance no se guardó. ' + (p instanceof ApiError ? p.message : '')) }
    })
  }

  function place() {
    if (!step) return
    const piece = pieces.find(p => p.id === chosen)
    if (!piece) return setMessage('Primero elige una pieza.')
    if (piece.id !== step.id) return setMessage(`${piece.nombre} no va aquí todavía. Lee la instrucción y prueba otra.`)
    setMessage(placed + 1 === pieces.length ? '¡Armado completo!' : `${piece.nombre}: bien colocada.`)
    move(placed + 1)
  }

  return <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
    <div className="min-w-0">
      <Scene pieces={pieces} placed={placed} explode={explode} active={chosen === step?.id} onTarget={place} />
      <p className="mt-2 text-sm">Arrastra para girar. Usa la rueda o dos dedos para acercar.</p>
      <label className="mt-3 block font-semibold">Separar piezas
        <input type="range" min={0} max={1.2} step={0.05} value={explode} onChange={e => setExplode(Number(e.target.value))} className="mt-1 block w-full max-w-sm accent-purpura" />
      </label>
    </div>
    <section className="grid gap-5">
      <Progress value={placed} max={pieces.length} label="Piezas colocadas" />
      {step
        ? <div><h2 className="text-xl font-bold">Paso {placed + 1}</h2><p className="mt-1 text-lg">{step.instruccion}</p></div>
        : <h2 className="text-xl font-bold">Tu modelo está completo. Gíralo y separa sus piezas para repasarlas.</h2>}
      {step && <>
        <fieldset><legend className="font-semibold">Elige una pieza</legend>
          <div className="mt-2 flex flex-wrap gap-2">{tray.filter(p => pieces.indexOf(p) >= placed).map(p =>
            <button key={p.id} aria-pressed={chosen === p.id} onClick={() => { setChosen(p.id); setMessage('') }}
              className={`min-h-11 rounded-xl border-2 px-4 font-semibold hover:border-purpura ${chosen === p.id ? 'border-purpura bg-purpura text-blanco' : 'border-gris'}`}>{p.nombre}</button>)}
          </div>
        </fieldset>
        <Button variant="principal" disabled={!chosen} onClick={place}>Colocar pieza</Button>
        <p className="text-sm">También puedes tocar la silueta transparente en el modelo.</p>
      </>}
      <p role="status" className="min-h-6 font-semibold">{message}</p>
      <p role="alert" className="font-semibold empty:hidden">{problem}</p>
      <div className="flex flex-wrap gap-3">
        <Button variant="contorno" disabled={!placed} onClick={() => { setMessage(''); move(placed - 1) }}>Quitar última</Button>
        <Button variant="contorno" disabled={!placed} onClick={() => { setMessage(''); move(0) }}>Empezar de nuevo</Button>
      </div>
    </section>
  </div>
}
