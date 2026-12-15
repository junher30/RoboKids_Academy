'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '@/api'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { esDocente, esEstudiante, useAccount } from '../account'
import { DIAS, empezados, fecha, hoy, type Docencia, type Periodo } from './academico/datos'
import { Aviso, Cifras, Etiqueta, Tabla, Vacio, box, boton, botonSuave, campo, td, useAccion } from './academico/ui'
import { ElegirCurso } from './Cursos'

type Dia = { fecha: string; clases: number; excusa: { motivo: string; estado: 'pendiente' | 'aceptada' | 'rechazada' } | null }
export type FallasEstudiante = { id: string; nombre: string; total: number; fallas: { cargaId: string; fecha: string; periodoId: string | null }[]; dias: Dia[] }
export type DatosAsistencia = { periodos: Periodo[]; asignaturas: { cargaId: string; nombre: string; intensidad: number }[]; estudiantes: FallasEstudiante[]; revisa?: boolean }
export const sinExcusa = (e: FallasEstudiante) => e.dias.filter(d => d.excusa?.estado !== 'aceptada').length

// ——— Fallas ———

export const Fallas = () => esEstudiante(useAccount()) ? <MisFallas /> : <FallasCurso />

function MisFallas() {
  const { data, error, load } = useApi<DatosAsistencia>('/school/attendance/me')
  if (!data) return <Load error={error} retry={load} />
  const yo = data.estudiantes[0]
  if (!yo) return <Vacio>Aún no estás matriculado en un curso.</Vacio>
  const periodos = empezados(data.periodos)
  return <>
    <Cifras items={[['Fallas en el año', yo.total], ['Días sin asistir', yo.dias.length], ['Días sin excusa aceptada', sinExcusa(yo)]]} />
    <div className="mt-6"><Tabla caption="Fallas por asignatura" head={['Asignatura', 'Horas semanales', ...periodos.map(p => p.nombre), 'Total']}>
      {data.asignaturas.map(a => {
        const suyas = yo.fallas.filter(f => f.cargaId === a.cargaId)
        return <tr key={a.cargaId}><th scope="row" className={td + ' text-left font-semibold'}>{a.nombre}</th><td className={td}>{a.intensidad}</td>
          {periodos.map(p => <td key={p.id} className={td}>{suyas.filter(f => f.periodoId === p.id).length}</td>)}<td className={td + ' font-bold'}>{suyas.length}</td></tr>
      })}
    </Tabla></div>
    <p className="mt-4 text-sm">Cada clase perdida es una falla. Para excusarte, abre «Inasistencias».</p>
  </>
}

function FallasCurso() {
  const account = useAccount()
  const [version, setVersion] = useState(0)
  return <div className="grid gap-8">
    {esDocente(account) && <Registro onSaved={() => setVersion(v => v + 1)} />}
    <section><h2 className="mb-4 text-xl font-extrabold text-azul">Fallas acumuladas</h2><ElegirCurso>{curso => <Acumuladas key={version} cursoId={curso.id} />}</ElegirCurso></section>
  </div>
}

/** El docente marca quiénes faltaron a su clase en un día. */
function Registro({ onSaved }: { onSaved: () => void }) {
  const { data, error, load } = useApi<Docencia>('/academic/teaching')
  const [carga, setCarga] = useState('')
  const [dia, setDia] = useState(hoy)
  if (!data) return <Load error={error} retry={load} />
  if (!data.cargas.length) return <Vacio>La administración aún no te ha asignado una asignatura.</Vacio>
  const elegida = carga || data.cargas[0]!.id
  return <section className={box}>
    <h2 className="text-lg font-extrabold text-azul">Registrar fallas</h2>
    <div className="mt-3 grid gap-4 sm:grid-cols-[2fr_1fr]">
      <label className="font-semibold">Clase<select value={elegida} onChange={e => setCarga(e.target.value)} className={campo}>{data.cargas.map(c => <option key={c.id} value={c.id}>{c.asignatura} · {c.curso}</option>)}</select></label>
      <label className="font-semibold">Fecha<input type="date" value={dia} max={hoy()} onChange={e => { if (e.target.value) setDia(e.target.value) }} className={campo} /></label>
    </div>
    <Lista key={elegida + dia} cargaId={elegida} dia={dia} onSaved={onSaved} />
  </section>
}

function Lista({ cargaId, dia, onSaved }: { cargaId: string; dia: string; onSaved: () => void }) {
  const { data, error, load } = useApi<{ id: string; nombre: string; falla: boolean }[]>(`/school/attendance/roll?carga=${cargaId}&fecha=${dia}`)
  const [faltan, setFaltan] = useState<string[]>([])
  const { ocupado, aviso, ejecutar } = useAccion()
  useEffect(() => { if (data) setFaltan(data.filter(e => e.falla).map(e => e.id)) }, [data])
  if (!data) return <div className="mt-4"><Load error={error} retry={load} /></div>
  if (!data.length) return <p className="mt-4">Este curso aún no tiene estudiantes.</p>
  return <form className="mt-4" onSubmit={async e => {
    e.preventDefault()
    if (await ejecutar(() => api('/school/attendance/roll', { cargaId, fecha: dia, estudiantes: faltan }, 'PUT'), faltan.length ? `Guardado: ${faltan.length} ${faltan.length === 1 ? 'falla' : 'fallas'}.` : 'Guardado: asistieron todos.')) onSaved()
  }}>
    <fieldset><legend className="font-semibold">Marca a quienes faltaron</legend>
      <div className="mt-1 grid sm:grid-cols-2 lg:grid-cols-3">{data.map(e => <label key={e.id} className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={faltan.includes(e.id)} onChange={x => setFaltan(x.target.checked ? [...faltan, e.id] : faltan.filter(id => id !== e.id))} className="size-5 accent-purpura" />{e.nombre}</label>)}</div>
    </fieldset>
    <button disabled={ocupado} className={boton + ' my-3'}>Guardar la lista</button>
    <Aviso aviso={aviso} />
  </form>
}

function Acumuladas({ cursoId }: { cursoId: string }) {
  const { data, error, load } = useApi<DatosAsistencia>('/school/attendance/courses/' + cursoId)
  if (!data) return <Load error={error} retry={load} />
  if (!data.estudiantes.length) return <Vacio>Este curso aún no tiene estudiantes.</Vacio>
  const periodos = empezados(data.periodos)
  return <>
    <Tabla caption="Fallas por estudiante" head={['Estudiante', ...periodos.map(p => p.nombre), 'Total', 'Días sin asistir', 'Sin excusa aceptada']}>
      {data.estudiantes.map(e => <tr key={e.id}><th scope="row" className={td + ' text-left font-semibold'}>{e.nombre}</th>
        {periodos.map(p => <td key={p.id} className={td}>{e.fallas.filter(f => f.periodoId === p.id).length}</td>)}
        <td className={td + ' font-bold'}>{e.total}</td><td className={td}>{e.dias.length}</td><td className={td}>{sinExcusa(e) ? <Etiqueta tono="mal">{sinExcusa(e)}</Etiqueta> : 0}</td></tr>)}
    </Tabla>
    {!data.revisa && <p className="text-sm">Solo cuentan las clases que dictas en este curso.</p>}
  </>
}

// ——— Inasistencias ———

export const Inasistencias = () => esEstudiante(useAccount()) ? <MisInasistencias /> : <ElegirCurso>{curso => <InasistenciasCurso cursoId={curso.id} />}</ElegirCurso>

const EstadoExcusa = ({ dia }: { dia: Dia }) => <Etiqueta tono={dia.excusa?.estado === 'aceptada' ? 'ok' : dia.excusa?.estado === 'pendiente' ? 'info' : 'mal'}>
  {dia.excusa ? { aceptada: 'Excusa aceptada', pendiente: 'Excusa por revisar', rechazada: 'Excusa rechazada' }[dia.excusa.estado] : 'Sin excusa'}</Etiqueta>
const clases = (n: number) => `${n} ${n === 1 ? 'clase perdida' : 'clases perdidas'}`

function MisInasistencias() {
  const { data, error, load } = useApi<DatosAsistencia>('/school/attendance/me')
  const { ocupado, aviso, ejecutar } = useAccion()
  if (!data) return <Load error={error} retry={load} />
  const dias = data.estudiantes[0]?.dias ?? []
  if (!dias.length) return <Vacio>No tienes inasistencias este año. ¡Muy bien!</Vacio>
  return <div className="grid gap-3"><Aviso aviso={aviso} /><ul className="grid gap-3">{dias.map(d => <li key={d.fecha} className={box + ' py-4'}>
    <div className="flex flex-wrap items-center justify-between gap-3"><span><span className="block font-bold first-letter:uppercase">{fecha(d.fecha, { weekday: 'long', day: 'numeric', month: 'long' })}</span><span className="text-sm break-words">{clases(d.clases)}{d.excusa && ` · ${d.excusa.motivo}`}</span></span><EstadoExcusa dia={d} /></div>
    {(!d.excusa || d.excusa.estado === 'rechazada') && <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={async e => {
      e.preventDefault()
      const motivo = new FormData(e.currentTarget).get('motivo')
      if (await ejecutar(() => api('/school/attendance/excuses', { fecha: d.fecha, motivo }), 'Excusa enviada. La revisa el director de tu curso.')) void load()
    }}>
      <label className="min-w-60 flex-1 font-semibold">Motivo<input name="motivo" required maxLength={200} className={campo} /></label>
      <button disabled={ocupado} className={botonSuave + ' min-h-12'}>Enviar excusa</button>
    </form>}
  </li>)}</ul></div>
}

function InasistenciasCurso({ cursoId }: { cursoId: string }) {
  const { data, error, load } = useApi<DatosAsistencia>('/school/attendance/courses/' + cursoId)
  const { ocupado, aviso, ejecutar } = useAccion()
  if (!data) return <Load error={error} retry={load} />
  const con = data.estudiantes.filter(e => e.dias.length)
  if (!con.length) return <Vacio>Este curso no tiene inasistencias registradas.</Vacio>
  const revisar = async (estudianteId: string, dia: string, aceptar: boolean) => {
    if (await ejecutar(() => api('/school/attendance/excuses/review', { estudianteId, fecha: dia, aceptar }), aceptar ? 'Excusa aceptada.' : 'Excusa rechazada.')) void load()
  }
  return <>
    <Aviso aviso={aviso} />
    <ul className="grid gap-4 md:grid-cols-2">{con.map(e => <li key={e.id} className={box}>
      <h2 className="font-extrabold text-azul">{e.nombre}</h2>
      <ul className="mt-2 divide-y-2 divide-cielo">{e.dias.map(d => <li key={d.fecha} className="py-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm break-words"><strong>{fecha(d.fecha, { day: 'numeric', month: 'long' })}</strong> · {clases(d.clases)}{d.excusa && <span className="block">{d.excusa.motivo}</span>}</span><EstadoExcusa dia={d} /></div>
        {data.revisa && d.excusa?.estado === 'pendiente' && <div className="mt-2 flex gap-2">
          <button disabled={ocupado} className={boton + ' min-h-11'} onClick={() => revisar(e.id, d.fecha, true)}>Aceptar</button><button disabled={ocupado} className={botonSuave} onClick={() => revisar(e.id, d.fecha, false)}>Rechazar</button></div>}
      </li>)}</ul>
    </li>)}</ul>
    {!data.revisa && <p className="text-sm">Las excusas las revisa el director del curso o la administración.</p>}
  </>
}

// ——— Horario de atención ———

type Hora = { id: string; dia: number; inicio: string; fin: string; lugar: string }
type DatosAtencion = { editable: 'todos' | 'propio' | null; docentes: { id: string; nombre: string; asignaturas: string[]; dirige: string[]; propio: boolean; horas: Hora[] }[] }

export function HorarioAtencion() {
  const { data, error, load } = useApi<DatosAtencion>('/school/office-hours')
  const { ocupado, aviso, ejecutar } = useAccion()
  if (!data) return <Load error={error} retry={load} />
  const puede = (d: { propio: boolean }) => data.editable === 'todos' || (data.editable === 'propio' && d.propio)
  const visibles = data.docentes.filter(d => d.horas.length)
  async function agregar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget, f = new FormData(form)
    if (await ejecutar(() => api('/school/office-hours', { docenteId: f.get('docente') ?? undefined, dia: Number(f.get('dia')), inicio: f.get('inicio'), fin: f.get('fin'), lugar: f.get('lugar') }), 'Horario guardado.')) { form.reset(); void load() }
  }
  return <div className="grid gap-6">
    {visibles.length ? <Tabla caption="Horario de atención a familias" head={['Docente', 'Asignaturas', 'Horario', 'Lugar']}>{visibles.flatMap(d => d.horas.map((h, i) => <tr key={h.id}>
      <th scope="row" className={td + ' text-left font-semibold'}>{i ? <span className="sr-only">{d.nombre}</span> : d.nombre}{!i && d.dirige.length > 0 && <span className="block text-sm font-normal">Dirige {d.dirige.join(', ')}</span>}</th>
      <td className={td}>{i ? '' : d.asignaturas.join(', ') || '—'}</td><td className={td}>{DIAS[h.dia]}, {h.inicio} a {h.fin}</td>
      <td className={td}>{h.lugar}{puede(d) && <button disabled={ocupado} aria-label={`Quitar la atención de ${d.nombre}, ${DIAS[h.dia]} ${h.inicio}`} className="press ml-3 min-h-11 font-bold text-rojo underline" onClick={async () => { if (await ejecutar(() => api(`/school/office-hours/${h.id}`, undefined, 'DELETE'))) void load() }}>Quitar</button>}</td>
    </tr>))}</Tabla> : <Vacio>Los docentes aún no han registrado su horario de atención.</Vacio>}
    {data.editable && <form onSubmit={agregar} className={box + ' grid gap-4'}>
      <h2 className="text-lg font-extrabold text-azul">{data.editable === 'propio' ? 'Agregar mi horario de atención' : 'Agregar un horario de atención'}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.editable === 'todos' && <label className="font-semibold sm:col-span-2">Docente<select name="docente" required className={campo}>{data.docentes.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}</select></label>}
        <label className="font-semibold">Día<select name="dia" className={campo}>{[1, 2, 3, 4, 5, 6].map(d => <option key={d} value={d}>{DIAS[d]}</option>)}</select></label>
        <label className="font-semibold">Inicio<input name="inicio" type="time" required className={campo} /></label>
        <label className="font-semibold">Fin<input name="fin" type="time" required className={campo} /></label>
        <label className="font-semibold">Lugar<input name="lugar" required maxLength={80} className={campo} /></label>
      </div>
      <button disabled={ocupado} className={boton + ' justify-self-start'}>Agregar</button>
    </form>}
    <Aviso aviso={aviso} />
  </div>
}
