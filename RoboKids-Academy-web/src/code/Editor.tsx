'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, api, type Project } from '@/api'
import { Button } from '@/components/Button'
import type { WorkspaceSvg } from './blockly'
import { ErrorPrograma, ejecutar, type Programa } from './interprete'
import { Stage } from './Stage'
import { crearEscena, retos } from './retos'

type Tools = typeof import('./blockly')

export function Editor({ project }: { project: Project }) {
  const host = useRef<HTMLDivElement>(null)
  const tools = useRef<Tools>(null)
  const workspace = useRef<WorkspaceSvg>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const version = useRef(project.version)
  // Copia de lo guardado: «sin guardar» se decide comparando, no contando eventos.
  const saved = useRef('')
  const retoRef = useRef('')
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [retoId, setRetoId] = useState(retos.find(r => r.id === project.contenido?.reto)?.id ?? retos[0].id)
  const reto = retos.find(r => r.id === retoId)!
  const escena = useMemo(() => crearEscena(reto), [reto])
  const [estado, setEstado] = useState(escena.inicio)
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
        setDirty(snapshot(retoRef.current) !== saved.current)
        setPython(module.toPython(ws))
      })
    }).catch(() => active && setLoadError('No se pudo cargar el editor. Recarga la página.'))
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
    clearTimeout(timer.current)
    workspace.current?.highlightBlock(null)
    setRunning(false)
  }

  function run() {
    const ws = workspace.current
    if (!ws || !tools.current) return
    stop()
    setEstado(escena.inicio)
    setMessage('')
    setRunning(true)
    const program = ejecutar(tools.current.saveBlocks(ws) as Programa, escena)
    const tick = () => {
      try {
        const step = program.next()
        if (step.done) {
          stop()
          setMessage(step.value ? '¡Reto superado!' : 'El programa terminó, pero falta llegar a la meta o recoger estrellas.')
          return
        }
        ws.highlightBlock(step.value.bloque ?? null)
        setEstado(step.value.estado)
        timer.current = setTimeout(tick, 350)
      } catch (problem) {
        stop()
        if (problem instanceof ErrorPrograma) {
          ws.highlightBlock(problem.bloque ?? null)
          setMessage(problem.message)
        } else setMessage('El programa no se pudo ejecutar.')
      }
    }
    timer.current = setTimeout(tick, 350)
  }

  function choose(id: string) {
    stop()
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

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold break-words">{project.titulo}</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm">{dirty ? 'Cambios sin guardar' : ''}</span>
          <Button variant="cta" onClick={save} disabled={!ready || saving || !dirty}>{saving ? 'Guardando…' : 'Guardar'}</Button>
        </div>
      </div>
      {loadError && <p role="alert" className="mt-4 rounded-xl border-2 border-rojo p-4 font-semibold">{loadError}</p>}
      <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
        <div ref={host} className="h-[34rem] min-w-0 overflow-hidden rounded-2xl border-2 border-gris" aria-label="Editor de bloques" />
        <section className="grid gap-4">
          <label className="font-semibold">Reto
            <select className="mt-1.5 min-h-12 w-full rounded-xl border-2 border-carbon/60 bg-blanco px-4 font-normal" value={retoId} disabled={!ready} onChange={e => choose(e.target.value)}>
              {retos.map((r, i) => <option key={r.id} value={r.id}>{i + 1}. {r.titulo}</option>)}
            </select>
          </label>
          <p>{reto.pista}</p>
          <Stage escena={escena} estado={estado} />
          <div className="flex gap-3">
            {running
              ? <Button variant="principal" className="flex-1" onClick={() => { stop(); setMessage('Programa detenido.') }}>Detener</Button>
              : <Button variant="principal" className="flex-1" disabled={!ready} onClick={run}>Ejecutar</Button>}
            <Button variant="contorno" onClick={() => { stop(); setEstado(escena.inicio); setMessage('') }}>Reiniciar</Button>
          </div>
          <p role="status" className="min-h-6 font-semibold">{message}</p>
        </section>
      </div>
      <details className="mt-6 rounded-2xl border-2 border-gris p-5">
        <summary className="cursor-pointer font-bold">Ver en Python</summary>
        <p className="mt-2">Así se vería tu programa escrito con texto. Esta vista es solo para leer.</p>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-carbon p-4 text-sm text-blanco"><code>{python || '# Conecta bloques debajo de «Al empezar»'}</code></pre>
      </details>
    </>
  )
}
