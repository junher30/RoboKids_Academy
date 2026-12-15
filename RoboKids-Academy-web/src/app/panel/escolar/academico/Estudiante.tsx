'use client'

import { useState, type ReactNode } from 'react'
import { GradeChip, formatGrade, performance } from '@/components/Grade'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { Grades } from '../Grades'
import { Insignias } from '../Insignias'
import { InsigniasEscolares } from './InsigniasEscolares'
import { actual, empezados, fecha, promedio, type MiAcademico } from './datos'
import { Cifras, Pestanas, Tabla, Vacio, box, td } from './ui'

type Vista = (props: { datos: MiAcademico; verTodas: () => void }) => ReactNode

/** Módulos académicos del estudiante: solo lectura, con sus datos de la base. */
export function VistaEstudiante({ slug, verTodas }: { slug: string; verTodas: () => void }) {
  const { data, error, load } = useApi<MiAcademico>('/academic/me')
  const View = VISTAS[slug]
  if (!data) return <Load error={error} retry={load} />
  if (!data.curso) return <>
    <Vacio>Aún no estás matriculado en un curso. Cuando la administración te matricule, aquí verás tus {slug.startsWith('notas') ? 'notas' : 'datos académicos'}.</Vacio>
    {slug === 'notas' && <Robotica />}{slug === 'logros' && <div className="mt-10"><Insignias /></div>}
  </>
  return <>
    <p className="mb-6 font-semibold">{data.curso.nombre}{data.curso.director && ` · Director de grupo: ${data.curso.director}`}</p>
    <View datos={data} verTodas={verTodas} />
  </>
}

function usePeriodo(datos: MiAcademico, filtro: (p: MiAcademico['periodos'][number]) => boolean = () => true) {
  const lista = empezados(datos.periodos).filter(filtro)
  const [id, setId] = useState(() => (lista.find(p => p.id === actual(datos.periodos)?.id) ?? lista.at(-1))?.id)
  const periodo = lista.find(p => p.id === id)
  const selector = lista.length > 1 && <div className="mb-6"><Pestanas label="Periodos" valor={id} onChange={setId}
    opciones={lista.map(p => ({ id: p.id, nombre: `${p.nombre}${p.cerrado ? '' : ' · en curso'}` }))} /></div>
  return { periodo, selector }
}

const Robotica = () => <section className="mt-10">
  <h2 className="text-2xl font-extrabold text-azul">Robótica</h2>
  <p className="mt-1 mb-4">Notas de las actividades de los kits de Robótica.</p>
  <Grades />
</section>

const Notas: Vista = ({ datos }) => {
  const periodos = empezados(datos.periodos)
  const hoy = actual(datos.periodos)
  const acumulado = (a: MiAcademico['asignaturas'][number]) => promedio(periodos.map(p => a.periodos[p.id]?.nota))
  const general = promedio(datos.asignaturas.map(acumulado))
  const actualProm = hoy ? promedio(datos.asignaturas.map(a => a.periodos[hoy.id]?.nota)) : null
  return <>
    <Cifras items={[
      ['Promedio acumulado', general === null ? '—' : formatGrade(general), general === null ? undefined : performance(general)],
      [hoy ? `Promedio ${hoy.nombre.toLowerCase()}` : 'Periodo', actualProm === null ? '—' : formatGrade(actualProm), hoy && !hoy.cerrado ? 'En curso' : undefined],
      ['Asignaturas', String(datos.asignaturas.length)],
      ['Con desempeño bajo', String(datos.asignaturas.filter(a => (acumulado(a) ?? 5) < 3).length)],
    ]} />
    <div className="mt-6"><Tabla caption="Notas por asignatura y periodo" head={['Asignatura', 'Docente', ...periodos.map(p => p.nombre + (p.cerrado ? '' : ' (en curso)')), 'Acumulado']}>
      {datos.asignaturas.map(a => <tr key={a.cargaId}>
        <th scope="row" className={td + ' text-left font-semibold'}>{a.asignatura}</th>
        <td className={td + ' text-sm'}>{a.docente}</td>
        {periodos.map(p => { const n = a.periodos[p.id]?.nota; return <td key={p.id} className={td}>{n == null ? '—' : <GradeChip nota={n} />}</td> })}
        <td className={td}>{acumulado(a) == null ? '—' : <GradeChip nota={acumulado(a)!} />}</td>
      </tr>)}
    </Tabla></div>
    <p className="mt-3 text-sm">La nota de cada periodo es el promedio ponderado de sus actividades evaluativas ya calificadas.</p>
    <Robotica />
  </>
}

const NotasParciales: Vista = ({ datos }) => {
  const { periodo, selector } = usePeriodo(datos)
  if (!periodo) return <Vacio>Aún no hay periodos.</Vacio>
  return <>{selector}<div className="grid gap-4 md:grid-cols-2">{datos.asignaturas.map(a => {
    const p = a.periodos[periodo.id]
    return <section key={a.cargaId} className={box}>
      <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-extrabold text-azul">{a.asignatura}</h2>{p?.nota != null && <GradeChip nota={p.nota} className="mr-0" />}</div>
      <p className="text-sm text-carbon/75">{a.docente}</p>
      {!p?.items.length ? <p className="mt-3">Aún no hay actividades evaluativas en este periodo.</p>
        : <ul className="mt-3 divide-y-2 divide-cielo">{p.items.map(i => <li key={i.id} className="flex items-center justify-between gap-3 py-2">
          <span><span className="font-semibold">{i.nombre}</span><span className="block text-sm text-carbon/75">{i.peso} %{i.fecha && ` · ${fecha(i.fecha)}`}</span></span>
          {i.valor === null ? <span className="rounded-full bg-cielo px-3 py-0.5 text-sm font-bold text-azul">Pendiente</span> : <GradeChip nota={i.valor} className="mr-0" />}
        </li>)}</ul>}
    </section>
  })}</div></>
}

const Logros: Vista = ({ datos, verTodas }) => {
  const periodos = empezados(datos.periodos)
  return <>
    <InsigniasEscolares datos={datos} verTodas={verTodas} />
    <h2 className="mb-4 text-2xl font-bold">Logros por asignatura</h2>
    <div className="grid gap-4 md:grid-cols-2">{datos.asignaturas.map(a => <section key={a.cargaId} className={box}>
      <h3 className="text-lg font-extrabold text-azul">{a.asignatura}</h3>
      <p className="text-sm text-carbon/75">{a.docente}</p>
      <ul className="mt-3 grid gap-3">{periodos.filter(p => a.logros[p.id]?.length).map(p => {
        const nota = a.periodos[p.id]?.nota
        return <li key={p.id}><p className="text-sm font-bold text-purpura">{p.nombre}{!p.cerrado && ' · en curso'}{nota != null && ` · ${performance(nota)}`}</p>
          <ul className="list-disc pl-5">{a.logros[p.id]!.map((l, i) => <li key={i}>{l}</li>)}</ul></li>
      })}</ul>
      {!periodos.some(p => a.logros[p.id]?.length) && <p className="mt-3">El docente aún no ha registrado logros.</p>}
    </section>)}</div>
    <div className="mt-10"><Insignias /></div>
  </>
}

const Recomendaciones = (tipo: 'boletin' | 'parcial'): Vista => function Recs({ datos }) {
  const { periodo, selector } = usePeriodo(datos, tipo === 'boletin' ? p => p.cerrado : () => true)
  if (!periodo) return <Vacio>{tipo === 'boletin' ? 'Aún no hay boletines: las recomendaciones del boletín aparecen cuando se cierra el periodo.' : 'Aún no hay periodos.'}</Vacio>
  const con = datos.asignaturas.filter(a => a.periodos[periodo.id]?.recomendaciones[tipo])
  return <>{selector}
    {con.length === 0 ? <Vacio>No hay recomendaciones {tipo === 'boletin' ? 'del boletín' : 'parciales'} en {periodo.nombre.toLowerCase()}.</Vacio>
      : <ul className="grid gap-4 md:grid-cols-2">{con.map(a => {
        const p = a.periodos[periodo.id]!
        return <li key={a.cargaId} className={box}>
          <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-extrabold text-azul">{a.asignatura}</h2>{p.nota != null && <GradeChip nota={p.nota} className="mr-0" />}</div>
          <p className="mt-2">{p.recomendaciones[tipo]}</p>
          <p className="mt-2 text-sm text-carbon/75">{a.docente}</p>
        </li>
      })}</ul>}
  </>
}

const Plan: Vista = ({ datos }) => {
  const { periodo, selector } = usePeriodo(datos)
  const [carga, setCarga] = useState(datos.asignaturas[0]?.cargaId)
  const a = datos.asignaturas.find(x => x.cargaId === carga)
  if (!periodo || !a) return <Vacio>Aún no hay plan de actividades.</Vacio>
  const plan = a.plan[periodo.id] ?? []
  return <>
    {selector}
    <Pestanas label="Asignaturas" valor={carga} onChange={setCarga} opciones={datos.asignaturas.map(x => ({ id: x.cargaId, nombre: x.asignatura }))} />
    {plan.length === 0 ? <div className="mt-6"><Vacio>{a.docente} aún no ha publicado el plan de {periodo.nombre.toLowerCase()}.</Vacio></div>
      : <ol className={box + ' mt-6 grid gap-4'}>{plan.map((p, i) => <li key={i} className="flex gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-amarillo font-extrabold text-carbon">{i + 1}</span>
        <span><span className="block text-sm font-bold text-purpura">{p.semanas}</span><span className="text-lg font-semibold">{p.actividad}</span></span>
      </li>)}</ol>}
    <p className="mt-4 text-sm">{a.asignatura} · {a.docente} · {a.intensidad} {a.intensidad === 1 ? 'hora' : 'horas'} a la semana.</p>
  </>
}

const VISTAS: Record<string, Vista> = {
  logros: Logros, notas: Notas, 'notas-parciales': NotasParciales,
  'recomendaciones-boletin': Recomendaciones('boletin'), 'recomendaciones-parciales': Recomendaciones('parcial'), 'plan-actividad-academica': Plan,
}
export const SLUGS_ACADEMICOS = Object.keys(VISTAS)
