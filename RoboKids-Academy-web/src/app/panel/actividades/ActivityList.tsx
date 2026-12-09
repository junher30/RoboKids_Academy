'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { ApiError, api, type Assignment } from '@/api'
import { Button } from '@/components/Button'
import { GradeChip } from '@/components/Grade'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'

type Task = Assignment['actividades'][number]

export function ActivityList() {
  const { data, error, load } = useApi<Assignment[]>('/learning')
  return <>
    <h1 className="text-3xl font-extrabold md:text-4xl">Mis actividades</h1>
    <div className="mt-6">{!data ? <Load error={error} retry={load} /> : data.length === 0 && <p>Tu profesor aún no te ha asignado actividades.</p>}</div>
    {data?.map(a => <section key={a.id} className="mb-10">
      <p className="font-semibold">{a.grupo}</p>
      <h2 className="text-2xl font-bold">{a.kit && a.versionKitId ? <Link className="text-azul underline hover:text-purpura" href={'/panel/kits/' + a.versionKitId}>{a.kit}</Link> : 'Actividades del grupo'}</h2>
      <ul className="mt-4 divide-y-2 divide-gris border-y-2 border-gris">{a.actividades.map(task => <li key={task.id} className="grid gap-x-10 py-6 lg:grid-cols-2"><TaskCard task={task} reload={load} /></li>)}</ul>
    </section>)}
  </>
}

function TaskCard({ task, reload }: { task: Task; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const enlace = new FormData(event.currentTarget).get('enlace')
    setBusy(true)
    setProblem('')
    try {
      await api(`/activities/${task.id}/submissions`, { enlace })
      await reload()
    } catch (p) { setProblem(p instanceof ApiError ? p.message : 'No se pudo entregar.') } finally { setBusy(false) }
  }
  return <>
    <div>
    <h3 className="text-xl font-bold break-words">{task.titulo}</h3>
    <p className="mt-1 break-words">{task.instrucciones}</p>
    {task.meta && <p className="mt-3"><strong>Meta:</strong> {task.meta.nombre}. <strong>Insignia:</strong> {task.meta.insignia}</p>}
    </div>
    <div>
    {task.entrega
      ? <p className="mt-4 rounded-lg bg-amarillo p-3 font-semibold break-all">Entregada el {new Date(task.entrega.enviadaAt).toLocaleDateString('es-CO')}: <a className="underline" href={task.entrega.enlace} target="_blank" rel="noreferrer">{task.entrega.enlace}</a></p>
      : <form onSubmit={submit} className="mt-4 grid gap-3 lg:mt-0">
        <label className="font-semibold">Enlace de tu evidencia
          <input name="enlace" type="url" required maxLength={2000} placeholder="https://" className="mt-1.5 min-h-12 w-full rounded-xl border-2 border-carbon/60 px-4 font-normal" />
        </label>
        <Button variant="principal" disabled={busy}>Entregar</Button>
        <p role="alert" className="font-semibold empty:hidden">{problem}</p>
      </form>}
    {task.entrega && (task.entrega.evaluacion
      ? <div className="enter mt-4 rounded-2xl bg-azul p-5 break-words text-blanco">
        <div className="flex items-center justify-between gap-3">
          <p className="font-bold">{task.entrega.evaluacion.validada ? 'Aprendizaje validado' : 'Tu profesor dejó un comentario'}</p>
          {task.entrega.evaluacion.nota != null && <GradeChip nota={task.entrega.evaluacion.nota} />}
        </div>
        <p className="mt-1 whitespace-pre-line">{task.entrega.evaluacion.retroalimentacion}</p>
        <p className="mt-1 text-sm">{task.entrega.evaluacion.profesor.nombre}</p>
      </div>
      : <p className="mt-3">Pendiente de revisión.</p>)}
    </div>
  </>
}
