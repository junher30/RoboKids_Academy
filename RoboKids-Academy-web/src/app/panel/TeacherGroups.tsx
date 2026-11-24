'use client'

import { useState, type FormEvent } from 'react'
import type { Activity, Group, GroupDetail, KitSummary } from '@/api'
import { Button } from '@/components/Button'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { field, useSubmit } from '@/useSubmit'
import { ActivityReview } from './ActivityReview'

const input = field + ' min-h-12'
const select = input + ' bg-blanco'

export function TeacherGroups() {
  const { data: groups, error, load } = useApi<Group[]>('/groups')
  const [selected, setSelected] = useState('')
  const { busy, message, send } = useSubmit(load)
  if (!groups) return <div className="mt-8"><Load error={error} retry={load} /></div>
  const open = groups.find(g => g.id === selected) ?? groups[0]

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const group = await send<Group>('/groups', Object.fromEntries(new FormData(form)))
    if (group) { form.reset(); setSelected(group.id) }
  }

  return (
    <div className="mt-8 grid items-start gap-8 md:grid-cols-[18rem_1fr]">
      <section>
        <h2 className="text-2xl font-bold">Mis grupos</h2>
        {groups.length === 0 && <p className="mt-3">Crea tu primer grupo para empezar.</p>}
        <ul className="mt-4 grid gap-2">{groups.map(group => <li key={group.id}>
          <button onClick={() => setSelected(group.id)} aria-pressed={group === open}
            className={`min-h-12 w-full rounded-xl border-2 px-4 py-2 text-left font-semibold break-words hover:border-purpura ${group === open ? 'border-purpura bg-purpura text-blanco' : 'border-gris'}`}>{group.nombre}</button>
        </li>)}</ul>
        <form onSubmit={create} className="mt-6 grid gap-3">
          <label className="font-semibold">Nuevo grupo<input name="nombre" required maxLength={80} className={input} /></label>
          <Button variant="principal" disabled={busy}>Crear grupo</Button>
          <p role="alert" className="font-semibold empty:hidden">{message}</p>
        </form>
      </section>
      {open && <GroupPanel key={open.id} id={open.id} reloadGroups={load} />}
    </div>
  )
}

function GroupPanel({ id, reloadGroups }: { id: string; reloadGroups: () => Promise<void> }) {
  const { data: group, error, load } = useApi<GroupDetail>('/groups/' + id)
  const activities = useApi<Activity[]>(`/groups/${id}/activities`)
  if (!group) return <Load error={error} retry={load} />
  return <div className="grid min-w-0 gap-10">
    <section>
      <h2 className="text-2xl font-bold break-words">{group.nombre}</h2>
      <Rename group={group} reload={async () => { await Promise.all([load(), reloadGroups()]) }} />
    </section>
    <Members group={group} reload={load} />
    <Assignments group={group} reload={load} />
    <section>
      <h3 className="text-xl font-bold">Actividades</h3>
      <NewActivity group={group} reload={activities.load} />
      {!activities.data ? <Load error={activities.error} retry={activities.load} /> : activities.data.length === 0 && <p className="mt-3">Este grupo no tiene actividades.</p>}
      <ul className="mt-4 grid gap-4">{activities.data?.map(activity =>
        <li key={activity.id} className="rounded-2xl border-2 border-gris p-5 break-words"><ActivityReview activity={activity} reload={activities.load} /></li>)}
      </ul>
    </section>
  </div>
}

type Props = { group: GroupDetail; reload: () => Promise<void> }
const summary = 'min-h-11 cursor-pointer py-2 font-bold text-azul hover:text-purpura'

function Rename({ group, reload }: Props) {
  const { busy, message, send } = useSubmit(reload)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void send('/groups/' + group.id, Object.fromEntries(new FormData(event.currentTarget)), 'Nombre guardado.', 'PATCH')
  }
  return <details><summary className={summary}>Cambiar nombre</summary>
    <form onSubmit={submit} className="mt-2 grid max-w-lg gap-3">
      <label className="font-semibold">Nombre<input name="nombre" required maxLength={80} defaultValue={group.nombre} className={input} /></label>
      <Button variant="contorno" disabled={busy}>Guardar nombre</Button>
      <p role="status" className="font-semibold empty:hidden">{message}</p>
    </form>
  </details>
}

function Members({ group, reload }: Props) {
  const { busy, message, send } = useSubmit(reload)
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (await send(`/groups/${group.id}/members`, Object.fromEntries(new FormData(form)), 'Estudiante vinculado.')) form.reset()
  }
  function remove(id: string, name: string) {
    if (confirm(`¿Retirar a ${name} del grupo? Sus entregas e insignias se conservan.`)) {
      void send(`/groups/${group.id}/members/${id}`, undefined, 'Estudiante retirado.', 'DELETE')
    }
  }
  return <section>
    <h3 className="text-xl font-bold">Estudiantes ({group.miembros.length})</h3>
    {group.miembros.length === 0 && <p className="mt-2">Aún no hay estudiantes en este grupo.</p>}
    <ul className="mt-3 grid gap-2">{group.miembros.map(m => <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-gris px-4 py-2">
      <span className="min-w-0 break-words"><strong>{m.nombre}</strong><br /><span className="text-sm break-all">{m.email}</span></span>
      <button disabled={busy} onClick={() => remove(m.id, m.nombre)} aria-label={`Retirar a ${m.nombre}`} className="min-h-11 font-semibold text-azul underline hover:text-purpura">Retirar</button>
    </li>)}</ul>
    <form onSubmit={add} className="mt-4 flex max-w-lg flex-wrap items-end gap-3">
      <label className="flex-1 font-semibold">Correo del estudiante<input name="email" type="email" required maxLength={254} className={input} /></label>
      <Button variant="contorno" disabled={busy}>Vincular</Button>
      <p role="status" className="w-full font-semibold empty:hidden">{message}</p>
    </form>
  </section>
}

function Assignments({ group, reload }: Props) {
  const kits = useApi<KitSummary[]>('/kits')
  const { busy, message, send } = useSubmit(reload)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void send(`/groups/${group.id}/assignments`, Object.fromEntries(new FormData(event.currentTarget)), 'Kit asignado.')
  }
  return <section>
    <h3 className="text-xl font-bold">Kits asignados</h3>
    {group.asignaciones.length === 0 && <p className="mt-2">Aún no has asignado kits.</p>}
    <ul className="mt-3 grid gap-1">{group.asignaciones.map(a => <li key={a.id} className="break-words"><strong>{a.kit}</strong>, para {a.estudiante ?? 'todo el grupo'}</li>)}</ul>
    <details className="mt-2"><summary className={summary}>Asignar un kit</summary>
      {!kits.data ? <Load error={kits.error} retry={kits.load} /> : <form onSubmit={submit} className="mt-2 grid max-w-lg gap-4">
        <label className="font-semibold">Kit<select name="versionKitId" required defaultValue="" className={select}><option value="" disabled>Selecciona uno</option>{kits.data.map(k => <option key={k.id} value={k.versionId}>{k.titulo}</option>)}</select></label>
        <label className="font-semibold">Para<select name="estudianteId" className={select}><option value="">Todo el grupo</option>{group.miembros.map(m => <option key={m.id} value={m.id}>{m.nombre} ({m.email})</option>)}</select></label>
        <Button variant="principal" disabled={busy}>Asignar kit</Button>
        <p role="status" className="font-semibold empty:hidden">{message}</p>
      </form>}
    </details>
  </section>
}

function NewActivity({ group, reload }: Props) {
  const { busy, message, send } = useSubmit(reload)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (await send(`/groups/${group.id}/activities`, Object.fromEntries(new FormData(form)), 'Actividad creada.')) form.reset()
  }
  if (group.asignaciones.length === 0) return <p className="mt-2">Asigna un kit para poder crear actividades.</p>
  return <details><summary className={summary}>Crear una actividad</summary>
    <form onSubmit={submit} className="mt-2 grid max-w-lg gap-4">
      <label className="font-semibold">Kit asignado<select name="asignacionId" required defaultValue="" className={select}><option value="" disabled>Selecciona uno</option>{group.asignaciones.map(a => <option key={a.id} value={a.id}>{a.kit}, para {a.estudiante ?? 'todo el grupo'}</option>)}</select></label>
      <label className="font-semibold">Título<input name="titulo" required maxLength={120} className={input} /></label>
      <label className="font-semibold">Instrucciones<textarea name="instrucciones" required maxLength={1500} rows={4} className={field + ' py-2'} /></label>
      <label className="font-semibold">Entrega<select name="modalidad" className={select}><option value="enlace">Enlace</option></select></label>
      <Button variant="principal" disabled={busy}>Crear actividad</Button>
      <p role="status" className="font-semibold empty:hidden">{message}</p>
    </form>
  </details>
}
