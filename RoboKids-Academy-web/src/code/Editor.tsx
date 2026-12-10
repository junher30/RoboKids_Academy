'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, api, type Project } from '@/api'
import { Button } from '@/components/Button'
import { Icon } from '@/components/Icon'
import type { WorkspaceSvg } from './blockly'
import { ErrorPrograma, ejecutar, type Programa } from './interprete'
import { play } from './sound'
import { Stage } from './Stage'
import { crearEscena, retos } from './retos'

const success = 'Reto superado'
type Tools = typeof import('./blockly')

export function Editor({ project }: { project: Project }) {
  const host = useRef<HTMLDivElement>(null)
  const tools = useRef<Tools>(null)
  const workspace = useRef<WorkspaceSvg>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const nextStep = useRef<(() => void) | null>(null)
  const [manual, setManual] = useState(false)
  const version = useRef(project.version)
  // Copia de lo guardado: «sin guardar» se decide comparando, no contando eventos.
  const saved = useRef('')
  const retoRef = useRef('')
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [retoId, setRetoId] = useState(retos.find(r => r.id === project.contenido?.reto)?.id ?? retos[0].id)
  const reto = retos.find(r => r.id === retoId)!
  const next = retos[retos.indexOf(reto) + 1]
  const escena = useMemo(() => crearEscena(reto), [reto])
  const [estado, setEstado] = useState(escena.inicio)
  const [variables, setVariables] = useState<[string, string][]>([])
  const [history, setHistory] = useState({ undo: false, redo: false })
  const speed = useRef(350)
  const [running, setRunning] = useState(false)
  const [message, setMessage] = useState('')
  const [python, setPython] = useState('')
  const [dirty, setDirty] = useState(false)
  useEffect(() => { retoRef.current = retoId }, [retoId])
  const snapshot = (reto: string) => JSON.stringify({ reto, bloques: tools.current!.saveBlocks(workspace.current!) })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    import('./blockly').then(module => {
      if (!active || !host.current) return
      tools.current = module
      const ws = workspace.current = module.createWorkspace(host.current)
      try {
        module.loadBlocks(ws, project.contenido?.bloques ?? null)
      } catch {
        // No se sobrescribe un proyecto que no se pudo abrir.
        setLoadError('No se pudieron abrir los bloques de este proyecto.')
        return
      }
      ws.clearUndo()
      setPython(module.toPython(ws))
      setReady(true)
      saved.current = snapshot(retoRef.current)
      ws.addChangeListener(event => {
        if (module.isUiEvent(event) || ws.isDragging()) return
        setHistory({ undo: ws.getUndoStack().length > 0, redo: ws.getRedoStack().length > 0 })
        setDirty(snapshot(retoRef.current) !== saved.current)
        setPython(module.toPython(ws))
      })
    }).catch(error => { console.error(error); if (active) setLoadError('No se pudo cargar el editor. Recarga la página.') })
    return () => {
      active = false
      clearTimeout(timer.current)
      workspace.current?.dispose()
      workspace.current = null
    }
  }, [project])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    // La navegación interna no dispara beforeunload.
    const leave = (event: MouseEvent) => {
      if ((event.target as Element).closest?.('a[href^="/"]') && !confirm('Tienes cambios sin guardar. ¿Quieres salir?')) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    addEventListener('beforeunload', warn)
    document.addEventListener('click', leave, true)
    return () => {
      removeEventListener('beforeunload', warn)
      document.removeEventListener('click', leave, true)
    }
  }, [dirty])

  function stop() {
    nextStep.current = null
    setManual(false)
    clearTimeout(timer.current)
    workspace.current?.highlightBlock(null)
    setRunning(false)
  }

  function run(stepMode = false) {
    const ws = workspace.current
    if (!ws || !tools.current) return
    stop()
    setVariables([])
    setEstado(escena.inicio)
    setMessage('')
    setRunning(true)
    setManual(stepMode)
    const program = ejecutar(tools.current.saveBlocks(ws) as Programa, escena)
    const tick = () => {
      try {
        const step = program.next()
        if (step.done) {
          stop()
          setMessage(step.value ? success : 'El programa terminó, pero falta llegar a la meta o recoger estrellas.')
          return
        }
        ws.highlightBlock(step.value.bloque ?? null)
        if (step.value.sonido) play(step.value.sonido)
        setVariables(step.value.variables.map(([id, value]) => [
          ws.getVariableMap().getVariableById(id)?.getName() ?? id, String(value),
        ]))
        setEstado(step.value.estado)
        if (!stepMode) timer.current = setTimeout(tick, Math.max(speed.current, step.value.pausa ?? 0))
      } catch (problem) {
        stop()
        if (problem instanceof ErrorPrograma) {
          ws.highlightBlock(problem.bloque ?? null)
          setMessage(problem.message)
        } else setMessage('El programa no se pudo ejecutar.')
      }
    }
    if (stepMode) nextStep.current = tick
    tick()
  }

  function choose(id: string) {
    stop()
    setVariables([])
    setRetoId(id)
    setEstado(crearEscena(retos.find(r => r.id === id)!).inicio)
    setMessage('')
    setDirty(snapshot(id) !== saved.current)
  }

  async function save() {
    if (!workspace.current || !tools.current) return
    const sent = snapshot(retoId)
    setSaving(true)
    try {
      const result = await api<{ version: number }>(`/projects/${project.id}/versions`, {
        contenido: JSON.parse(sent), expectedVersion: version.current,
      }, 'PUT')
      version.current = result.version
      saved.current = sent
      if (workspace.current) setDirty(snapshot(retoRef.current) !== sent)
      setMessage('Proyecto guardado.')
    } catch (problem) {
      setMessage(problem instanceof ApiError ? problem.message : 'No se pudo guardar.')
    } finally { setSaving(false) }
  }

  const bar = 'press inline-flex min-h-11 items-center gap-2 rounded-lg px-3 font-semibold hover:bg-azul/10 disabled:opacity-40'
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#3D74D6] px-4 py-2 text-blanco">
        <h1 className="text-2xl font-extrabold break-words">{project.titulo}</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold">{dirty ? 'Cambios sin guardar' : 'Guardado'}</span>
          <button className="press min-h-11 rounded-xl bg-blanco px-5 font-bold text-[#3D74D6] hover:bg-amarillo hover:text-carbon disabled:opacity-60" onClick={save} disabled={!ready || saving || !dirty}>{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
      {loadError && <p role="alert" className="mt-4 rounded-xl border-2 border-rojo p-4 font-semibold">{loadError}</p>}
      <div className="mt-3 grid items-start gap-4 xl:grid-cols-[1fr_27rem]">
        <section aria-label="Bloques" className="min-w-0 overflow-hidden rounded-2xl border-2 border-gris bg-blanco">
          <div className="flex flex-wrap items-center gap-1 border-b-2 border-gris px-2 py-1">
            <button className={bar} disabled={!history.undo || running} onClick={() => workspace.current?.undo(false)}>↶ Deshacer</button>
            <button className={bar} disabled={!history.redo || running} onClick={() => workspace.current?.undo(true)}>↷ Rehacer</button>
            <button className={bar} disabled={!ready} onClick={() => workspace.current?.cleanUp()}>Ordenar bloques</button>
            <button className={bar} disabled={!ready} onClick={() => workspace.current?.zoomToFit()}>Ver todo</button>
          </div>
          <div ref={host} className="h-[36rem] min-w-0" aria-label="Editor de bloques" />
        </section>
        <section className="grid gap-3">
          <div className="overflow-hidden rounded-2xl border-2 border-gris bg-blanco">
            <div className="flex items-center gap-1 border-b-2 border-gris px-2 py-1">
              <button aria-label="Iniciar: bandera verde" title="Iniciar" disabled={!ready} onClick={() => run()}
                className="press grid size-11 place-items-center rounded-lg hover:bg-[#4CBF56]/20 disabled:opacity-40">
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7"><path d="M5 21V3" stroke="#2E7D32" strokeWidth="2.5" strokeLinecap="round" /><path d="M6 4c4-2 6 2 12 0v9c-6 2-8-2-12 0Z" fill="#4CBF56" stroke="#2E7D32" strokeWidth="1.5" /></svg>
              </button>
              <button aria-label="Detener" title="Detener" disabled={!running} onClick={() => { stop(); setMessage('Programa detenido.') }}
                className="press grid size-11 place-items-center rounded-lg hover:bg-rojo/15 disabled:opacity-40">
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6"><path d="M8 3h8l5 5v8l-5 5H8l-5-5V8Z" fill="#E53935" stroke="#A31919" strokeWidth="1.5" /></svg>
              </button>
              <button className={bar} disabled={!ready || (running && !manual)} onClick={() => nextStep.current ? nextStep.current() : run(true)}>{manual ? 'Siguiente paso' : 'Paso a paso'}</button>
              <label className="ml-auto flex items-center gap-1 text-sm font-semibold">Velocidad
                <select defaultValue="350" onChange={e => { speed.current = Number(e.target.value) }} className="min-h-11 rounded-lg border border-gris bg-blanco px-2">
                  <option value="750">Lenta</option><option value="350">Normal</option><option value="100">Rápida</option>
                </select>
              </label>
            </div>
            <div className="relative bg-[#F9F9FB] p-2">
              <Stage escena={escena} estado={estado} />
              {variables.length > 0 && <dl aria-label="Variables del programa" className="absolute top-3 left-3 grid gap-1">
                {variables.map(([name, value]) => <div key={name} className="flex items-center gap-2 rounded-md border border-gris bg-blanco px-2 py-0.5 text-sm shadow-sm">
                  <dt className="font-semibold">{name}</dt><dd className="rounded bg-[#C45A00] px-2 font-bold text-blanco">{value}</dd></div>)}
              </dl>}
            </div>
          </div>
          <div className="grid grid-cols-[auto_1fr] items-start gap-3 rounded-2xl border-2 border-gris bg-blanco p-3">
            <span aria-hidden="true" className="grid size-14 place-items-center rounded-xl bg-[#3D74D6]/10"><svg viewBox="-24 -24 48 48" className="size-11"><circle r="15" fill="#fff" stroke="#9aa3b5" strokeWidth="2" /><circle cx="-6" r="6" fill="#fff" stroke="#8b8d90" strokeWidth="3" /><circle cx="6" r="6" fill="#fff" stroke="#8b8d90" strokeWidth="3" /><circle cx="-5" r="2.5" fill="#38A9F0" /><circle cx="7" r="2.5" fill="#38A9F0" /><path d="M-15-4a15 15 0 0 1 30 0" fill="none" stroke="#D9182B" strokeWidth="3" /></svg></span>
            <div className="min-w-0">
              <p className="font-extrabold">Objeto: Robo</p>
              <p className="text-sm">Columna {estado.x + 1} · Fila {estado.y + 1} · Dirección {['este', 'sur', 'oeste', 'norte'][estado.dir]} · Estrellas {estado.estrellas.length}</p>
            </div>
          </div>
          <div className="rounded-2xl border-2 border-gris bg-blanco p-3">
            <label className="font-semibold">Reto
              <select className="mt-1 min-h-11 w-full rounded-xl border-2 border-carbon/60 bg-blanco px-3 font-normal" value={retoId} disabled={!ready} onChange={e => choose(e.target.value)}>
                {retos.map((r, i) => <option key={r.id} value={r.id}>{i + 1}. {r.titulo}</option>)}
              </select>
            </label>
            <p key={reto.id} className="enter mt-2">{reto.pista}</p>
          </div>
          <div role="status" className="min-h-6 font-semibold">{message === success
            ? <div className="celebrate flex items-center gap-4 rounded-2xl bg-amarillo p-4"><span className="grid size-12 shrink-0 place-items-center rounded-full bg-purpura text-blanco"><Icon name="check" className="size-7" draw /></span>
              <div><p className="text-lg font-extrabold">{success}</p>{next && <button className="min-h-11 font-bold underline underline-offset-4 hover:text-purpura" onClick={() => choose(next.id)}>Ir a {next.titulo}</button>}</div></div>
            : message}</div>
        </section>
      </div>
      <details className="mt-4 rounded-2xl border-2 border-gris p-5">
        <summary className="cursor-pointer font-bold">Ver en Python</summary>
        <p className="mt-2">Así se vería tu programa escrito con texto. Esta vista es solo para leer.</p>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-carbon p-4 text-sm text-blanco"><code>{python || '# Conecta bloques debajo de «al hacer clic en la bandera»'}</code></pre>
      </details>
    </>
  )
}
