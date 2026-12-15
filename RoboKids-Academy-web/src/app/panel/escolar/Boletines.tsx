'use client'

import { useState } from 'react'
import { formatGrade, performance } from '@/components/Grade'
import { Icon } from '@/components/Icon'
import { Load } from '@/components/Load'
import { Logo } from '@/components/Logo'
import { useApi } from '@/useApi'
import { useAccount } from '../account'
import { actual, delAnio, promedio, type Periodo, type ResumenCurso } from './academico/datos'
import type { DatosAsistencia } from './Asistencia'
import { Vacio, box, boton, campo } from './academico/ui'

// Boletines e informes parciales con las notas reales. Solo la administración los imprime.

export type Tipo = 'boletin' | 'parcial'
type Curso = { id: string; nombre: string }

export const puedeImprimir = (permisos: string[]) => permisos.includes('academico.administrar')

export function Boletines({ tipo }: { tipo: Tipo }) {
  const account = useAccount()
  if (!puedeImprimir(account.permisos)) return <div className="mt-6"><Vacio>Solo la administración imprime los boletines y los informes parciales. Puedes consultar tus notas en «Notas».</Vacio></div>
  return <Selector tipo={tipo} />
}

function Selector({ tipo }: { tipo: Tipo }) {
  const { data, error, load } = useApi<{ cursos: Curso[] }>('/academic/admin')
  const [cursoId, setCursoId] = useState('')
  if (!data) return <div className="mt-6"><Load error={error} retry={load} /></div>
  if (!data.cursos.length) return <div className="mt-6"><Vacio>Aún no hay cursos. Créalos en «Estructura académica».</Vacio></div>
  const elegido = cursoId || data.cursos[0]!.id
  return <div className="mt-6 grid gap-6">
    <label className="max-w-sm font-semibold print:hidden">Curso
      <select value={elegido} onChange={e => setCursoId(e.target.value)} className={campo}>
        {data.cursos.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
      </select>
    </label>
    <DelCurso key={elegido} cursoId={elegido} tipo={tipo} />
  </div>
}

function DelCurso({ cursoId, tipo }: { cursoId: string; tipo: Tipo }) {
  const { data, error, load } = useApi<ResumenCurso>(`/academic/courses/${cursoId}/summary`)
  const asistencia = useApi<DatosAsistencia>('/school/attendance/courses/' + cursoId)
  const [periodoId, setPeriodoId] = useState('')
  const [estudianteId, setEstudianteId] = useState('todos')
  if (!data || !asistencia.data) return <Load error={error || asistencia.error} retry={() => { void load(); void asistencia.load() }} />
  const periodos = delAnio(data.periodos)
  // El boletín es del último periodo cerrado; el informe parcial, del periodo en curso.
  const sugerido = tipo === 'boletin' ? periodos.filter(p => p.cerrado).at(-1) ?? actual(data.periodos) : actual(data.periodos)
  const periodo = periodos.find(p => p.id === periodoId) ?? sugerido
  const estudiantes = data.asignaturas[0]?.estudiantes.map(e => ({ id: e.estudianteId, nombre: e.estudiante })) ?? []
  if (!periodo || !estudiantes.length) return <Vacio>Este curso aún no tiene asignaturas con estudiantes matriculados.</Vacio>
  const lista = estudianteId === 'todos' ? estudiantes : estudiantes.filter(e => e.id === estudianteId)
  return <>
    <div className="flex flex-wrap items-end gap-4 print:hidden">
      <label className="min-w-48 font-semibold">Periodo
        <select value={periodo.id} onChange={e => setPeriodoId(e.target.value)} className={campo}>
          {periodos.map(p => <option key={p.id} value={p.id}>{p.nombre}{p.cerrado ? ' (cerrado)' : ''}</option>)}
        </select>
      </label>
      <label className="min-w-60 flex-1 font-semibold">Estudiante
        <select value={estudianteId} onChange={e => setEstudianteId(e.target.value)} className={campo}>
          <option value="todos">Todo el curso ({estudiantes.length})</option>
          {estudiantes.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
      </label>
      <button onClick={() => print()} className={boton}><Icon name="imprimir" className="size-5" />Imprimir {lista.length > 1 ? `${lista.length} documentos` : ''}</button>
    </div>
    {tipo === 'boletin' && !periodo.cerrado && <p className="rounded-xl bg-amarillo/40 p-3 font-semibold print:hidden">Este periodo sigue abierto: las notas todavía pueden cambiar.</p>}
    <div className="grid gap-8 print:block">
      {lista.map(e => <Documento key={e.id} resumen={data} asistencia={asistencia.data!} periodo={periodo} estudianteId={e.id} estudiante={e.nombre} tipo={tipo} />)}
    </div>
  </>
}

const th = 'px-3 py-2 text-left text-sm font-bold'
const td = 'px-3 py-2 align-top'

function Documento({ resumen, asistencia, periodo, estudianteId, estudiante, tipo }: { resumen: ResumenCurso; asistencia: DatosAsistencia; periodo: Periodo; estudianteId: string; estudiante: string; tipo: Tipo }) {
  const filas = resumen.asignaturas.map(a => {
    const datos = a.estudiantes.find(e => e.estudianteId === estudianteId)?.periodos[periodo.id]
    return { a, nota: datos?.nota ?? null, items: datos?.items ?? [], rec: tipo === 'boletin' ? datos?.recomendaciones.boletin : datos?.recomendaciones.parcial }
  })
  const fallas = asistencia.estudiantes.find(e => e.id === estudianteId)?.fallas.filter(f => f.periodoId === periodo.id) ?? []
  const general = promedio(filas.map(f => f.nota))
  return <article className={box + ' break-after-page print:break-inside-avoid-page print:p-0 print:shadow-none'}>
    <header className="flex flex-wrap items-center gap-4 border-b-4 border-amarillo pb-4">
      <Logo view="azul" className="h-16 w-auto" />
      <div className="flex-1">
        <p className="text-xl font-extrabold text-azul">RoboKids Academy</p>
        <p className="font-semibold">{tipo === 'boletin' ? 'Boletín' : 'Informe parcial'} · {periodo.nombre} {periodo.anio}</p>
      </div>
    </header>
    <dl className="mt-4 grid gap-2 sm:grid-cols-3">
      <div><dt className="text-sm font-semibold">Estudiante</dt><dd className="font-bold">{estudiante}</dd></div>
      <div><dt className="text-sm font-semibold">Curso</dt><dd className="font-bold">{resumen.curso.nombre}{resumen.curso.director && ` · Director: ${resumen.curso.director}`}</dd></div>
      <div><dt className="text-sm font-semibold">Promedio</dt><dd className="font-bold">{general === null ? '—' : `${formatGrade(general)} · ${performance(general)}`}</dd></div>
    </dl>
    <div className="relative mt-5 overflow-x-auto print:overflow-visible"><table className="w-full min-w-[36rem] border-collapse text-sm print:min-w-0">
      <thead><tr className="bg-azul text-blanco print:bg-transparent print:text-carbon">
        <th className={th}>Asignatura</th><th className={th}>IH</th><th className={th}>Fallas</th>
        {tipo === 'parcial' && <th className={th}>Calificadas</th>}
        <th className={th}>{tipo === 'boletin' ? 'Nota' : 'Nota parcial'}</th>
        <th className={th}>{tipo === 'boletin' ? 'Logros y recomendación' : 'Recomendación'}</th>
      </tr></thead>
      <tbody>{filas.map(({ a, nota, items, rec }) => <tr key={a.cargaId} className="border-b-2 border-cielo">
        <th scope="row" className={td + ' text-left font-semibold'}>{a.asignatura}<span className="block text-xs font-normal">{a.docente}</span></th>
        <td className={td}>{a.intensidad}</td><td className={td}>{fallas.filter(f => f.cargaId === a.cargaId).length}</td>
        {tipo === 'parcial' && <td className={td}>{items.filter(i => i.valor !== null).length} de {items.length}</td>}
        <td className={td}>{nota === null ? '—' : <><span className="font-extrabold">{formatGrade(nota)}</span><span className="block text-xs">{performance(nota)}</span></>}</td>
        <td className={td}>
          {tipo === 'boletin' && (a.logros[periodo.id] ?? []).map((l, i) => <span key={i} className="block">{l}</span>)}
          {rec && <em className="block">{rec}</em>}
        </td>
      </tr>)}</tbody>
    </table></div>
    <p className="mt-4 text-xs text-carbon/70">IH: intensidad horaria semanal. Las fallas son las clases perdidas en el periodo, con o sin excusa.</p>
  </article>
}
