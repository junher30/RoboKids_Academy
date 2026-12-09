'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/Button'
import { ejecutar } from './ejecutar'
import { lecciones } from './lecciones'

export function Consola({ codigo, editar }: { codigo: string; editar: (codigo: string) => void }) {
  const [indice, seleccionar] = useState(() => lecciones.findIndex(l => l.codigo === codigo))
  const [entrada, setEntrada] = useState('')
  const [salida, setSalida] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const actual = useRef<AbortController | null>(null)
  useEffect(() => () => actual.current?.abort(), [])
  async function run() {
    const control = new AbortController()
    actual.current = control
    setOcupado(true)
    setSalida('')
    try { setSalida(await ejecutar(codigo, entrada, control.signal)) }
    catch (error) { setSalida(control.signal.aborted ? 'Ejecución detenida.' : error instanceof Error ? error.message : 'No se pudo ejecutar.') }
    finally { setOcupado(false) }
  }
  function abrir(i: number) {
    if (codigo.trim() && !lecciones.some(l => l.codigo === codigo) && !confirm('¿Reemplazar el código del editor por este ejemplo?')) return
    seleccionar(i)
    editar(lecciones[i].codigo)
    setEntrada(lecciones[i].entrada ?? '')
    setSalida('')
  }
  return <div className="grid gap-4">
    <label className="font-bold">Ejemplos de Python
      <select value={lecciones[indice]?.codigo === codigo ? indice : ''} disabled={ocupado} onChange={e => abrir(Number(e.target.value))}
        className="mt-1 block w-full rounded-xl border-2 border-gris bg-blanco p-3">
        <option value="" disabled>Código propio · elegir ejemplo</option>
        {lecciones.map((l, i) => <option value={i} key={l.titulo}>{i + 1}. {l.titulo}</option>)}
      </select>
    </label>
    {lecciones[indice] && <p>{lecciones[indice].guia}</p>}
    <label className="font-bold">Código Python
      <textarea value={codigo} onChange={e => editar(e.target.value)} rows={10} spellCheck={false} autoCapitalize="off" autoCorrect="off"
        className="mt-1 block w-full rounded-xl bg-carbon p-4 font-mono font-normal text-blanco"/>
    </label>
    <label className="font-semibold">Entrada para input() · una respuesta por línea
      <textarea value={entrada} onChange={e => setEntrada(e.target.value)} rows={2} className="mt-1 block w-full rounded-xl border-2 border-gris p-3 font-mono"/>
    </label>
    <div className="flex gap-3"><Button variant="principal" disabled={ocupado} onClick={run}>Ejecutar</Button>
      {ocupado && <Button variant="contorno" onClick={() => actual.current?.abort()}>Detener</Button>}</div>
    <section className="rounded-xl border-2 border-gris p-4"><h2 className="font-bold">Consola</h2>
      <pre role="status" className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words font-mono">{ocupado ? 'Ejecutando…' : salida || 'Aquí verás la salida de tu programa.'}</pre>
    </section>
  </div>
}
