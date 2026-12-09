'use client'

import type { FormEvent } from 'react'
import { type Activity, type Submission } from '@/api'
import { Button } from '@/components/Button'
import { GradeChip } from '@/components/Grade'
import { field, useSubmit } from '@/useSubmit'

export function ActivityReview({ activity, reload }: { activity: Activity; reload: () => Promise<void> }) {
  return <>
    <h3 className="text-xl font-bold">{activity.titulo}</h3>
    {activity.kit && <p className="text-sm font-semibold">{activity.kit}, para {activity.destinatario ?? 'todo el grupo'}</p>}
    <p className="mt-1 whitespace-pre-line">{activity.instrucciones}</p>
    {activity.meta
      ? <p className="mt-3 rounded-lg bg-amarillo p-3"><strong>Meta:</strong> {activity.meta.nombre}. <strong>Insignia:</strong> {activity.meta.insignia}. Se cumple al validar la entrega.</p>
      : <GoalForm activity={activity} reload={reload} />}
    <h4 className="mt-5 font-bold">Entregas ({activity.entregas.length})</h4>
    {activity.entregas.length === 0 && <p className="mt-1">Todavía no hay entregas.</p>}
    <ul className="mt-3 grid gap-3">{activity.entregas.map(s => <li key={s.id} className="border-l-4 border-azul pl-5"><ReviewForm submission={s} locked={Boolean(activity.meta && s.evaluacion?.validada)} reload={reload} /></li>)}</ul>
  </>
}

function GoalForm({ activity, reload }: { activity: Activity; reload: () => Promise<void> }) {
  const { busy, message, send } = useSubmit(reload)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void send(`/activities/${activity.id}/goals`, Object.fromEntries(new FormData(event.currentTarget)), '')
  }
  return <details className="mt-3">
    <summary className="min-h-11 cursor-pointer py-2 font-bold text-azul hover:text-purpura">Definir una meta</summary>
    <form onSubmit={submit} className="mt-2 grid max-w-lg gap-4">
      <label className="font-semibold">Meta<input name="nombre" required maxLength={160} className={field + ' min-h-12'} /></label>
      <label className="font-semibold">Condición
        <select name="condicion" required defaultValue="" className={field + ' min-h-12 bg-blanco'}><option value="" disabled>Selecciona una</option><option value="validacion_docente">Entrega validada por el profesor</option></select>
      </label>
      <label className="font-semibold">Nombre de la insignia<input name="insignia" required maxLength={100} className={field + ' min-h-12'} /></label>
      <p className="text-sm">Si ya validaste entregas, recibirán la insignia al activar la meta. Después no se puede cambiar.</p>
      <Button variant="principal" disabled={busy}>Activar meta</Button>
      <p role="alert" className="font-semibold empty:hidden">{message}</p>
    </form>
  </details>
}

function ReviewForm({ submission, locked, reload }: { submission: Submission; locked: boolean; reload: () => Promise<void> }) {
  const { busy, message, send } = useSubmit(reload)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const nota = String(form.get('nota') ?? '').replace(',', '.')
    void send(`/submissions/${submission.id}/reviews`, { retroalimentacion: form.get('retroalimentacion'), validada: locked || form.has('validada'), nota: nota ? Number(nota) : null }, 'Revisión guardada.')
  }
  return <>
    <p className="font-bold">{submission.estudiante}</p>
    <p className="text-sm">{submission.evaluacion?.nota != null && <GradeChip nota={submission.evaluacion.nota} />}{submission.evaluacion ? submission.evaluacion.validada ? 'Validada' : 'Revisada, sin validar' : 'Sin revisar'}, entregada el {new Date(submission.enviadaAt).toLocaleDateString('es-CO')}</p>
    <a className="mt-1 inline-block font-semibold break-all text-azul underline hover:text-purpura" href={submission.enlace} target="_blank" rel="noreferrer">Abrir evidencia: {submission.enlace}</a>
    <form onSubmit={submit} className="mt-3 grid gap-3">
      <label className="font-semibold">Retroalimentación<textarea name="retroalimentacion" required maxLength={2000} rows={3} defaultValue={submission.evaluacion?.retroalimentacion} className={field + ' py-2'} /></label>
      <label className="font-semibold">Nota <span className="font-normal">(de 1,0 a 5,0, opcional)</span>
        <input name="nota" inputMode="decimal" pattern="[1-4]([.,][0-9])?|5([.,]0)?" title="Un número de 1,0 a 5,0, con un decimal" placeholder="4,5" defaultValue={submission.evaluacion?.nota?.toLocaleString('es-CO') ?? ''} className={field + ' block min-h-12 max-w-32'} />
      </label>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="validada" defaultChecked={submission.evaluacion?.validada} disabled={locked} className="size-5 accent-purpura" /> Validar aprendizaje{locked && ' (la insignia ya fue otorgada)'}</label>
      <Button variant="cta" className="justify-self-start" disabled={busy}>Guardar revisión</Button>
      <p role="status" className="font-semibold empty:hidden">{message}</p>
    </form>
  </>
}
