'use client'

import { useState, type ReactNode } from 'react'
import type { Activity, Assignment, Group, GroupDetail } from '@/api'
import { GradeChip, formatGrade, performance } from '@/components/Grade'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount } from '../account'

const average = (notas: number[]) => notas.length ? Math.round(notas.reduce((a, b) => a + b, 0) / notas.length * 10) / 10 : null
const date = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
const card = 'rounded-3xl bg-blanco p-6 shadow-[0_18px_40px_-24px_rgb(63_81_181/.5)]'

/** Notas de las actividades de Robótica: la estudiante ve las suyas; el profesor, la planilla de cada grupo. */
export function Grades() {
  const account = useAccount()
  return account.permisos.includes('grupos.administrar') ? <TeacherGrades /> : <StudentGrades />
}

function Stat({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return <div className="rounded-2xl bg-blanco p-5 shadow-[0_10px_24px_-18px_rgb(63_81_181/.6)]">
    <p className="text-sm font-semibold text-carbon/75">{label}</p>
    <p className="mt-1 text-3xl font-extrabold text-azul tabular-nums">{value}</p>
    {children}
  </div>
}

function StudentGrades() {
  const { data, error, load } = useApi<Assignment[]>('/learning')
  if (!data) return <div className="mt-6"><Load error={error} retry={load} /></div>
  const tasks = data.flatMap(a => a.actividades.map(t => ({ ...t, kit: a.kit ?? a.grupo })))
  const graded = tasks.flatMap(t => t.entrega?.evaluacion?.nota != null ? [t.entrega.evaluacion.nota] : [])
  const avg = average(graded)
  const waiting = tasks.filter(t => t.entrega && t.entrega.evaluacion?.nota == null).length
  const pending = tasks.filter(t => !t.entrega).length
  return <>
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat label="Promedio" value={avg === null ? '—' : formatGrade(avg)}>{avg !== null && <p className="mt-1 font-bold text-purpura">Desempeño {performance(avg).toLowerCase()}</p>}</Stat>
      <Stat label="Con nota" value={`${graded.length} de ${tasks.length}`}>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-cielo"><div className="h-full rounded-full bg-amarillo" style={{ width: `${tasks.length ? graded.length / tasks.length * 100 : 0}%` }} /></div>
      </Stat>
      <Stat label="En revisión" value={String(waiting)} />
      <Stat label="Por entregar" value={String(pending)} />
    </div>
    {[...new Set(tasks.map(t => t.kit))].map(kit => {
      const rows = tasks.filter(t => t.kit === kit).sort((x, y) => (x.entrega?.enviadaAt ?? '9').localeCompare(y.entrega?.enviadaAt ?? '9'))
      const kitAvg = average(rows.flatMap(t => t.entrega?.evaluacion?.nota != null ? [t.entrega.evaluacion.nota] : []))
      return <section key={kit} className={card + ' mt-6'}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold text-azul">{kit}</h2>
          {kitAvg !== null && <p className="font-semibold">Promedio <GradeChip nota={kitAvg} className="mr-0 ml-1" /></p>}
        </div>
        <ul className="mt-4 divide-y-2 divide-cielo">{rows.map(t => <li key={t.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
          <div className="min-w-0">
            <p className="font-bold break-words">{t.titulo}</p>
            <p className="text-sm text-carbon/75">{t.entrega ? `Entregada el ${date(t.entrega.enviadaAt)}` : 'Sin entregar'}</p>
          </div>
          {t.entrega?.evaluacion?.nota != null
            ? <p className="flex items-center gap-2 text-sm font-semibold"><GradeChip nota={t.entrega.evaluacion.nota} className="mr-0" />{performance(t.entrega.evaluacion.nota)}</p>
            : <span className="rounded-full bg-cielo px-3 py-1 text-sm font-bold text-azul">{t.entrega ? 'En revisión' : 'Pendiente'}</span>}
        </li>)}</ul>
      </section>
    })}
    <Scale />
  </>
}

function TeacherGrades() {
  const groups = useApi<Group[]>('/groups')
  const [selected, setSelected] = useState('')
  if (!groups.data) return <div className="mt-6"><Load error={groups.error} retry={groups.load} /></div>
  const open = groups.data.find(g => g.id === selected) ?? groups.data[0]
  if (!open) return <p className="mt-6">Aún no tienes grupos.</p>
  return <>
    <div role="tablist" aria-label="Grupos" className="mt-6 flex flex-wrap gap-2">{groups.data.map(g => <button key={g.id} role="tab" aria-selected={g === open} onClick={() => setSelected(g.id)}
      className={`press min-h-11 rounded-full px-5 font-bold ${g === open ? 'bg-azul text-blanco' : 'bg-blanco text-carbon hover:bg-amarillo'}`}>{g.nombre}</button>)}</div>
    <Sheet key={open.id} id={open.id} />
    <Scale />
  </>
}

/** Planilla del grupo: una fila por estudiante y una columna por actividad. */
function Sheet({ id }: { id: string }) {
  const group = useApi<GroupDetail>('/groups/' + id)
  const activities = useApi<Activity[]>(`/groups/${id}/activities`)
  if (!group.data || !activities.data) return <div className="mt-6"><Load error={group.error || activities.error} retry={() => { void group.load(); void activities.load() }} /></div>
  // Columnas en el orden en que se entregaron; las actividades sin entregas van al final.
  const first = (a: Activity) => a.entregas.map(e => e.enviadaAt).sort()[0] ?? '9'
  const list = [...activities.data].sort((x, y) => first(x).localeCompare(first(y)))
  const cell = (student: string, a: Activity) => a.entregas.find(e => e.estudiante === student)
  const rows = group.data.miembros.map(m => {
    const notas = list.flatMap(a => { const n = cell(m.nombre, a)?.evaluacion?.nota; return n != null ? [n] : [] })
    return { ...m, avg: average(notas) }
  })
  const all = rows.flatMap(r => r.avg === null ? [] : [r.avg])
  const toReview = list.reduce((n, a) => n + a.entregas.filter(e => e.evaluacion?.nota == null).length, 0)
  return <>
    <div className="mt-6 grid gap-4 sm:grid-cols-3">
      <Stat label="Promedio del grupo" value={average(all) === null ? '—' : formatGrade(average(all)!)} />
      <Stat label="Entregas por calificar" value={String(toReview)} />
      <Stat label="Estudiantes en riesgo" value={String(rows.filter(r => r.avg !== null && r.avg < 3.5).length)}><p className="mt-1 text-sm">Promedio por debajo de 3,5</p></Stat>
    </div>
    <div className={card + ' relative mt-6 overflow-x-auto p-0'}>
      <table className="w-full min-w-[40rem] border-collapse text-left">
        <caption className="sr-only">Planilla de notas</caption>
        <thead><tr className="bg-azul text-blanco">
          <th scope="col" className="sticky left-0 bg-azul px-4 py-3 font-bold">Estudiante</th>
          {list.map((a, i) => <th key={a.id} scope="col" title={a.titulo} className="px-3 py-3 text-center text-sm font-bold"><span aria-hidden="true">A{i + 1}</span><span className="sr-only">{a.titulo}</span></th>)}
          <th scope="col" className="px-4 py-3 text-center font-bold">Promedio</th>
        </tr></thead>
        <tbody>{rows.map(r => <tr key={r.id} className="border-b-2 border-cielo last:border-0">
          <th scope="row" className="sticky left-0 bg-blanco px-4 py-3 font-semibold">{r.nombre}</th>
          {list.map(a => {
            const e = cell(r.nombre, a)
            return <td key={a.id} className="px-3 py-3 text-center">{e?.evaluacion?.nota != null ? <GradeChip nota={e.evaluacion.nota} className="mr-0" />
              : e ? <span className="text-sm font-bold text-purpura">Por calificar</span> : <span className="text-carbon/50" aria-label="Sin entrega">—</span>}</td>
          })}
          <td className="px-4 py-3 text-center">{r.avg === null ? '—' : <GradeChip nota={r.avg} className="mr-0" />}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <ol className="mt-4 grid gap-1 text-sm sm:grid-cols-2">{list.map((a, i) => <li key={a.id}><strong>A{i + 1}.</strong> {a.titulo} <span className="text-carbon/70">({a.kit})</span></li>)}</ol>
  </>
}

function Scale() {
  return <p className="mt-6 text-sm text-carbon/75">Escala de 1,0 a 5,0. Rangos de ejemplo: superior, 4,6 a 5,0; alto, 4,0 a 4,5; básico, 3,0 a 3,9; bajo, menos de 3,0. El colegio define los suyos en su sistema de evaluación.</p>
}
