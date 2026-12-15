'use client'

import { GradeChip, formatGrade, performance } from '@/components/Grade'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { esEstudiante, useAccount } from '../account'
import { actual, empezados, promedio, type MiAcademico, type ResumenCurso } from './academico/datos'
import { Cifras, Etiqueta, Tabla, Vacio, box, td } from './academico/ui'
import { sinExcusa, type DatosAsistencia } from './Asistencia'
import { ElegirCurso } from './Cursos'

/** Por debajo de esta nota, la asignatura aparece por reforzar. Es un valor de ejemplo, como los rangos de desempeño. */
export const REFUERZO = 3.5
const Nota = ({ nota }: { nota: number | null }) => nota === null ? <span className="font-bold">—</span> : <GradeChip nota={nota} className="mr-0" />

/** Una barra por periodo: los anteriores en azul y el más reciente en amarillo. */
export function Barras({ periodos, filas }: { periodos: string[]; filas: { nombre: string; valores: (number | null)[] }[] }) {
  const tono = (i: number) => i === periodos.length - 1 ? 'bg-amarillo' : i % 2 ? 'bg-purpura' : 'bg-azul'
  return <>
    <p className="mb-4 flex flex-wrap gap-4 text-sm font-semibold">{periodos.map((p, i) => <span key={p} className="flex items-center gap-2"><span className={`size-3 rounded-full ${tono(i)}`} />{p}</span>)}</p>
    <ul className="grid gap-4">{filas.map(f => <li key={f.nombre} className="grid gap-1 sm:grid-cols-[12rem_1fr] sm:items-center sm:gap-4">
      <span className="font-semibold">{f.nombre}</span>
      <span className="grid gap-1">{f.valores.map((v, i) => <span key={i} className="flex items-center gap-2">
        <span className="h-3 flex-1 overflow-hidden rounded-full bg-cielo"><span className={`block h-full rounded-full ${tono(i)}`} style={{ width: `${(v ?? 0) * 20}%` }} /></span>
        <span className="w-9 text-right text-sm font-bold tabular-nums"><span className="sr-only">{periodos[i]}: </span>{v === null ? '—' : formatGrade(v)}</span>
      </span>)}</span>
    </li>)}</ul>
  </>
}

/** Las notas de cada estudiante de un curso en un periodo. */
export const notasDe = (r: ResumenCurso, estudianteId: string, periodoId?: string) =>
  r.asignaturas.map(a => ({ nombre: a.asignatura, nota: a.estudiantes.find(e => e.estudianteId === estudianteId)?.periodos[periodoId ?? '']?.nota ?? null }))
export const estudiantesDe = (r: ResumenCurso) => r.asignaturas[0]?.estudiantes.map(e => ({ id: e.estudianteId, nombre: e.estudiante })) ?? []

export const Reportes = () => esEstudiante(useAccount()) ? <MiReporte /> : <ElegirCurso>{c => <ReporteCurso cursoId={c.id} todo={!(c.dicta && !c.dirige)} />}</ElegirCurso>

function MiReporte() {
  const notas = useApi<MiAcademico>('/academic/me'), asistencia = useApi<DatosAsistencia>('/school/attendance/me')
  if (!notas.data || !asistencia.data) return <Load error={notas.error || asistencia.error} retry={() => { void notas.load(); void asistencia.load() }} />
  if (!notas.data.asignaturas.length) return <Vacio>Aún no estás matriculado en un curso con asignaturas.</Vacio>
  const periodos = empezados(notas.data.periodos), yo = asistencia.data.estudiantes[0]
  return <>
    <Cifras items={[...periodos.map((p): [string, string, string] => { const v = promedio(notas.data!.asignaturas.map(a => a.periodos[p.id]?.nota)); return [p.nombre, v === null ? '—' : formatGrade(v), p.cerrado ? 'Promedio definitivo' : 'Promedio parcial'] }), ['Fallas en el año', yo?.total ?? 0]]} />
    <section className={box + ' mt-6'}><h2 className="mb-4 text-lg font-extrabold text-azul">Comparación entre periodos</h2>
      <Barras periodos={periodos.map(p => p.nombre)} filas={notas.data.asignaturas.map(a => ({ nombre: a.asignatura, valores: periodos.map(p => a.periodos[p.id]?.nota ?? null) }))} /></section>
  </>
}

function ReporteCurso({ cursoId, todo }: { cursoId: string; todo: boolean }) {
  const notas = useApi<ResumenCurso>(`/academic/courses/${cursoId}/summary`), asistencia = useApi<DatosAsistencia>('/school/attendance/courses/' + cursoId)
  if (!notas.data || !asistencia.data) return <Load error={notas.error || asistencia.error} retry={() => { void notas.load(); void asistencia.load() }} />
  const r = notas.data, estudiantes = estudiantesDe(r), periodos = empezados(r.periodos)
  if (!estudiantes.length) return <Vacio>Este curso aún no tiene asignaturas con estudiantes matriculados.</Vacio>
  return <>
    <section className={box}><h2 className="mb-4 text-lg font-extrabold text-azul">Promedios de {r.curso.nombre} por asignatura</h2>
      <Barras periodos={periodos.map(p => p.nombre)} filas={r.asignaturas.map(a => ({ nombre: a.asignatura, valores: periodos.map(p => promedio(a.estudiantes.map(e => e.periodos[p.id]?.nota))) }))} /></section>
    <Tabla caption="Promedio y fallas por estudiante" head={['Estudiante', ...periodos.map(p => p.nombre), 'Fallas', 'Días sin excusa']}>{estudiantes.map(e => {
      const a = asistencia.data!.estudiantes.find(x => x.id === e.id)
      return <tr key={e.id}><th scope="row" className={td + ' text-left font-semibold'}>{e.nombre}</th>{periodos.map(p => <td key={p.id} className={td}><Nota nota={promedio(notasDe(r, e.id, p.id).map(n => n.nota))} /></td>)}
        <td className={td}>{a?.total ?? 0}</td><td className={td}>{a ? sinExcusa(a) : 0}</td></tr>
    })}</Tabla>
    {!todo && <p className="text-sm">El reporte incluye solo las asignaturas que dictas en este curso.</p>}
  </>
}

export const ReportesParciales = () => esEstudiante(useAccount()) ? <MiParcial /> : <ElegirCurso>{c => <ParcialCurso cursoId={c.id} />}</ElegirCurso>

function MiParcial() {
  const { data, error, load } = useApi<MiAcademico>('/academic/me')
  if (!data) return <Load error={error} retry={load} />
  const periodo = actual(data.periodos)
  if (!periodo || !data.asignaturas.length) return <Vacio>Aún no hay notas para mostrar.</Vacio>
  const filas = data.asignaturas.map(a => ({ id: a.cargaId, nombre: a.asignatura, ...(a.periodos[periodo.id] ?? { nota: null, items: [] }) })).sort((a, b) => (a.nota ?? 6) - (b.nota ?? 6))
  const bajas = filas.filter(f => f.nota !== null && f.nota < REFUERZO), hayNotas = filas.some(f => f.nota !== null)
  return <div className="grid gap-6">
    <section className={box}>
      <p className="font-bold text-purpura">{periodo.nombre}</p>
      <h2 className="text-lg font-extrabold text-azul">{!hayNotas ? 'Aún no hay notas en este periodo' : bajas.length ? `Asignaturas por reforzar (${bajas.length})` : 'Vas bien en las asignaturas calificadas'}</h2>
      {hayNotas && <p className="mt-1">{bajas.length ? `Van por debajo de ${formatGrade(REFUERZO)}.` : `Ninguna va por debajo de ${formatGrade(REFUERZO)}.`}</p>}
      {bajas.length > 0 && <ul className="mt-3 grid gap-2">{bajas.map(f => <li key={f.id} className="flex justify-between gap-3"><span className="font-semibold">{f.nombre}</span><Nota nota={f.nota} /></li>)}</ul>}
    </section>
    <Tabla caption="Avance del periodo" head={['Asignatura', 'Notas registradas', 'Promedio parcial', 'Desempeño']}>{filas.map(f => <tr key={f.id}><th scope="row" className={td + ' text-left font-semibold'}>{f.nombre}</th>
      <td className={td}>{f.items.filter(i => i.valor !== null).length} de {f.items.length}</td><td className={td}><Nota nota={f.nota} /></td><td className={td}>{f.nota === null ? '—' : performance(f.nota)}</td></tr>)}</Tabla>
  </div>
}

function ParcialCurso({ cursoId }: { cursoId: string }) {
  const { data, error, load } = useApi<ResumenCurso>(`/academic/courses/${cursoId}/summary`)
  if (!data) return <Load error={error} retry={load} />
  const periodo = actual(data.periodos), estudiantes = estudiantesDe(data)
  if (!periodo || !estudiantes.length) return <Vacio>Este curso aún no tiene asignaturas con estudiantes matriculados.</Vacio>
  return <>
    <h2 className="text-xl font-extrabold text-azul">{periodo.nombre} en {data.curso.nombre}</h2>
    <Tabla caption="Asignaturas por reforzar" head={['Estudiante', 'Promedio parcial', `Asignaturas por debajo de ${formatGrade(REFUERZO)}`]}>{estudiantes.map(e => {
      const notas = notasDe(data, e.id, periodo.id), bajas = notas.filter(n => n.nota !== null && n.nota < REFUERZO)
      return <tr key={e.id}><th scope="row" className={td + ' text-left font-semibold'}>{e.nombre}</th><td className={td}><Nota nota={promedio(notas.map(n => n.nota))} /></td>
        <td className={td + ' text-sm'}>{bajas.length ? bajas.map(b => b.nombre).join(', ') : notas.some(n => n.nota !== null) ? <Etiqueta tono="ok">Ninguna</Etiqueta> : 'Sin notas'}</td></tr>
    })}</Tabla>
  </>
}
