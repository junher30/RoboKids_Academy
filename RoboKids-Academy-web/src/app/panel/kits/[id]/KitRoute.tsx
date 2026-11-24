'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { ApiError, api, type KitDetail } from '@/api'
import { Button } from '@/components/Button'
import { Load, Progress } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount } from '../../account'

export function KitRoute() {
  const { id } = useParams<{ id: string }>()
  const { data, error, load } = useApi<KitDetail>('/kits/versions/' + id)
  const student = useAccount().permisos.includes('aprendizaje.participar')
  const [selected, select] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  if (!data) return <Load error={error} retry={load} />
  const stage = data.etapas.find(e => e.id === selected) ?? data.etapas.find(e => !e.completada) ?? data.etapas[0]
  const next = data.etapas[data.etapas.indexOf(stage) + 1]

  async function mark(completada: boolean) {
    setBusy(true)
    setProblem('')
    try {
      await api(`/kits/stages/${stage.id}/progress`, { completada }, 'PUT')
      select(completada && next ? next.id : stage.id)
      await load()
    } catch (p) { setProblem(p instanceof ApiError ? p.message : 'No se pudo guardar.') } finally { setBusy(false) }
  }

  return <>
    <h1 className="text-3xl font-extrabold break-words md:text-4xl">{data.titulo}</h1>
    <p className="mt-2 max-w-prose text-lg">{data.descripcion}</p>
    {data.objetivos && <p className="mt-2 max-w-prose"><strong>Objetivo:</strong> {data.objetivos}</p>}
    <div className="mt-5 flex flex-wrap items-center gap-6">
      {student && <div className="w-64"><Progress value={data.etapas.filter(e => e.completada).length} max={data.etapas.length} label="Etapas completadas" /></div>}
      {data.armado && <Link href={`/panel/kits/${id}/armado`} className="flex min-h-12 items-center rounded-xl bg-azul px-5 font-bold text-blanco hover:bg-purpura">Abrir armado 3D</Link>}
    </div>
    <div className="mt-8 grid items-start gap-8 md:grid-cols-[17rem_1fr]">
      <nav aria-label="Etapas"><ol className="grid gap-2">{data.etapas.map(e =>
        <li key={e.id}><button onClick={() => select(e.id)} aria-current={e === stage ? 'step' : undefined}
          className={`flex min-h-12 w-full items-center gap-3 rounded-xl border-2 px-4 text-left font-semibold hover:border-purpura ${e === stage ? 'border-purpura bg-purpura text-blanco' : 'border-gris'}`}>
          <span className="w-5">{e.completada ? '✓' : e.orden}</span><span>{e.titulo}</span>{e.completada && <span className="sr-only">completada</span>}
        </button></li>)}</ol></nav>
      {stage && <article aria-live="polite" className="min-w-0 rounded-2xl border-2 border-gris p-6 sm:p-8">
        <h2 className="text-2xl font-bold">{stage.titulo}</h2>
        {stage.contenido.split('\n\n').map((p, i) => <p key={i} className="mt-3 max-w-prose text-lg break-words">{p}</p>)}
        {student && <div className="mt-6">{stage.completada
          ? <Button variant="contorno" disabled={busy} onClick={() => mark(false)}>Marcar como pendiente</Button>
          : <Button variant="principal" disabled={busy} onClick={() => mark(true)}>Completé esta etapa</Button>}</div>}
        <p role="alert" className="mt-3 font-semibold empty:hidden">{problem}</p>
      </article>}
    </div>
    {data.materiales.length > 0 && <section className="mt-10">
      <h2 className="text-2xl font-bold">Materiales</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.materiales.map(m => <li key={m.id} className="rounded-2xl border-2 border-gris p-5">
        <h3 className="font-bold">{m.cantidad} × {m.nombre}</h3><p>{m.funcion}.</p>
        {m.seguridad && <p className="mt-2 rounded-lg bg-amarillo p-3 font-medium"><strong>Seguridad:</strong> {m.seguridad}</p>}
      </li>)}</ul>
    </section>}
  </>
}
