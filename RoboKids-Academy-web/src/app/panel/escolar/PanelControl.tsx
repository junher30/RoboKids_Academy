'use client'

import Link from 'next/link'
import { GradeChip, formatGrade } from '@/components/Grade'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { esAdmin, esDocente, esEstudiante, useAccount } from '../account'
import type { DatosAsistencia } from './Asistencia'
import type { Circular, DatosAgenda, DatosCirculares, DatosTareas, MiTarea, TareaDocente } from './Comunicacion'
import type { CursoVisible } from './Cursos'
import { REFUERZO, Barras, estudiantesDe, notasDe } from './Reportes'
import { actual, empezados, fecha, hoy, promedio, type MiAcademico, type ResumenCurso } from './academico/datos'
import { Cifras, Vacio, box } from './academico/ui'
import { useSinLeer } from './Mensajes'

const enlace = 'mt-2 inline-flex min-h-11 items-center font-bold text-azul underline'
const n = (v: number | null | undefined) => v ?? '—'

/** Un resumen por tipo de cuenta, con las mismas fuentes de cada módulo. */
export function PanelControl() {
  const account = useAccount()
  return esAdmin(account) ? <DeAdministracion /> : esDocente(account) ? <DeDocente /> : esEstudiante(account) ? <DeEstudiante /> : <Vacio>Tu cuenta no tiene acceso a esta información.</Vacio>
}

function Proximos() {
  const { data, error, load } = useApi<DatosAgenda>('/school/agenda')
  const proximos = data?.entradas.filter(e => e.fecha >= hoy()).slice(0, 5)
  return <section className={box}><h2 className="text-lg font-extrabold text-azul">Próximos compromisos</h2>
    {!proximos ? <Load error={error} retry={load} /> : proximos.length ? <ul className="mt-3 divide-y-2 divide-cielo">{proximos.map(e => <li key={e.tipo + e.id} className="flex justify-between gap-3 py-2.5"><span className="min-w-0"><span className="font-semibold break-words">{e.titulo}</span><span className="block text-sm">{e.asignatura ?? e.curso ?? 'Todo el colegio'}</span></span><span className="text-sm font-bold whitespace-nowrap text-purpura">{fecha(e.fecha)}</span></li>)}</ul> : <p className="mt-3">No hay compromisos próximos.</p>}
    <Link href="/panel/escolar/agenda-virtual" className={enlace}>Ver la agenda</Link>
  </section>
}

function DeEstudiante() {
  const sinLeer = useSinLeer()
  const notas = useApi<MiAcademico>('/academic/me'), asistencia = useApi<DatosAsistencia>('/school/attendance/me'), tareas = useApi<DatosTareas<MiTarea>>('/school/tasks')
  const periodo = notas.data && actual(notas.data.periodos), va = periodo ? promedio(notas.data!.asignaturas.map(a => a.periodos[periodo.id]?.nota)) : null
  const periodos = notas.data ? empezados(notas.data.periodos).slice(-2) : []
  return <>
    <Cifras items={[['Promedio', va === null ? '—' : formatGrade(va), periodo?.nombre], ['Fallas en el año', n(asistencia.data && (asistencia.data.estudiantes[0]?.total ?? 0))], ['Mensajes sin leer', n(sinLeer)], ['Tareas por entregar', n(tareas.data?.tareas.filter(t => !t.entregada).length)]]} />
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-2"><Proximos />
      <section className={box}><h2 className="mb-4 text-lg font-extrabold text-azul">Mis notas por periodo</h2>
        {!notas.data ? <Load error={notas.error} retry={notas.load} /> : notas.data.asignaturas.length ? <Barras periodos={periodos.map(p => p.nombre)} filas={notas.data.asignaturas.slice(0, 5).map(a => ({ nombre: a.asignatura, valores: periodos.map(p => a.periodos[p.id]?.nota ?? null) }))} /> : <p>Aún no hay notas.</p>}
        <Link href="/panel/escolar/notas" className={enlace}>Ver todas las notas</Link></section>
    </div>
  </>
}

function DeDocente() {
  const sinLeer = useSinLeer()
  const cursos = useApi<{ cursos: CursoVisible[] }>('/academic/schedule'), tareas = useApi<DatosTareas<TareaDocente>>('/school/tasks')
  const dirige = cursos.data?.cursos.filter(c => c.dirige) ?? []
  const abiertas = tareas.data?.tareas.filter(t => t.entrega >= hoy())
  return <>
    <Cifras items={[['Cursos', n(cursos.data?.cursos.length)], ['Tareas vigentes', n(abiertas?.length)], ['Entregas recibidas', n(tareas.data?.tareas.reduce((s, t) => s + t.estudiantes.filter(e => e.entregada).length, 0))], ['Mensajes sin leer', n(sinLeer)]]} />
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-2"><Proximos />{!cursos.data ? <Load error={cursos.error} retry={cursos.load} /> : dirige.map(c => <Acompanar key={c.id} curso={c} />)}</div>
  </>
}

/** Para el director: quiénes van bajos y cuántas excusas esperan revisión. */
function Acompanar({ curso }: { curso: CursoVisible }) {
  const notas = useApi<ResumenCurso>(`/academic/courses/${curso.id}/summary`), asistencia = useApi<DatosAsistencia>('/school/attendance/courses/' + curso.id)
  if (!notas.data || !asistencia.data) return <Load error={notas.error || asistencia.error} retry={() => { void notas.load(); void asistencia.load() }} />
  const r = notas.data, periodo = actual(r.periodos)
  const bajos = estudiantesDe(r).map(e => ({ ...e, nota: promedio(notasDe(r, e.id, periodo?.id).map(x => x.nota)) })).filter(e => e.nota !== null && e.nota < REFUERZO)
  const pendientes = asistencia.data.estudiantes.reduce((s, e) => s + e.dias.filter(d => d.excusa?.estado === 'pendiente').length, 0)
  return <section className={box}><h2 className="text-lg font-extrabold text-azul">Estudiantes por acompañar en {curso.nombre}</h2>
    {bajos.length ? <ul className="mt-3 divide-y-2 divide-cielo">{bajos.map(e => <li key={e.id} className="flex justify-between gap-3 py-2.5"><span className="font-semibold">{e.nombre}</span><GradeChip nota={e.nota!} className="mr-0" /></li>)}</ul> : <p className="mt-3">Nadie tiene un promedio por debajo de {formatGrade(REFUERZO)}.</p>}
    <Link href="/panel/escolar/reportes-parciales" className={enlace}>Ver el reporte parcial</Link>
    <p className="mt-3 border-t-2 border-cielo pt-3 font-semibold">Excusas por revisar: {pendientes}</p>
    {pendientes > 0 && <Link href="/panel/escolar/inasistencias" className={enlace}>Revisar las excusas</Link>}
  </section>
}

function DeAdministracion() {
  const sinLeer = useSinLeer()
  const cursos = useApi<{ cursos: CursoVisible[] }>('/academic/schedule'), tareas = useApi<DatosTareas<TareaDocente>>('/school/tasks'), circulares = useApi<DatosCirculares>('/school/circulars')
  const leida = (c: Circular) => c.lectura!.total ? Math.round((1 - c.lectura!.faltan.length / c.lectura!.total) * 100) : 0
  return <>
    <Cifras items={[['Cursos', n(cursos.data?.cursos.length)], ['Tareas vigentes', n(tareas.data?.tareas.filter(t => t.entrega >= hoy()).length)], ['Circulares publicadas', n(circulares.data?.circulares.length)], ['Mensajes sin leer', n(sinLeer)]]} />
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-2"><Proximos />
      <section className={box}><h2 className="text-lg font-extrabold text-azul">Lectura de las últimas circulares</h2>
        {!circulares.data ? <Load error={circulares.error} retry={circulares.load} /> : circulares.data.circulares.length ? <ul className="mt-3 divide-y-2 divide-cielo">{circulares.data.circulares.slice(0, 5).map(c => <li key={c.id} className="flex justify-between gap-3 py-2.5"><span className="min-w-0 font-semibold break-words">{c.titulo}</span><span className="font-bold whitespace-nowrap text-purpura tabular-nums">{leida(c)} %</span></li>)}</ul> : <p className="mt-3">Aún no hay circulares.</p>}
        <Link href="/panel/escolar/circulares" className={enlace}>Ver las circulares</Link></section>
    </div>
  </>
}
