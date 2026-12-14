'use client'

import { useState, type FormEvent } from 'react'
import { ApiError, api } from '@/api'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { Pestanas, Vacio, box, boton, campo } from './academico/ui'

// Horario general de clases por curso. La administración busca el curso y registra sus clases; el docente ve
// los cursos donde dicta (con sus clases resaltadas) y su semana completa; el estudiante, el de su curso.

type Curso = { id: string; nombre: string; dirige: boolean; dicta: boolean }
type Lista = { editable: boolean; docente: boolean; cursos: Curso[] }
type Bloque = { id: string; dia: number; inicio: string; fin: string; cargaId: string; curso: string; cursoId: string; asignatura: string; docente: string; mia: boolean }
type Carga = { id: string; asignatura: string; docente: string; intensidad: number; bloques: number }
type DelCurso = { curso: { id: string; nombre: string; director: string | null }; editable: boolean; bloques: Bloque[]; cargas: Carga[] }

const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

export function HorarioClases() {
  const { data, error, load } = useApi<Lista>('/academic/schedule')
  if (!data) return <div className="mt-6"><Load error={error} retry={load} /></div>
  if (!data.cursos.length) return <div className="mt-6"><Vacio>{data.editable
    ? 'Aún no hay cursos. Créalos en «Estructura académica» y luego registra aquí su horario.'
    : 'Todavía no tienes un curso con horario. Cuando la administración te asigne uno, aparecerá aquí.'}</Vacio></div>
  return data.editable ? <Administracion cursos={data.cursos} /> : <Consulta lista={data} />
}

/** Administración: busca el curso y registra su horario. */
function Administracion({ cursos }: { cursos: Curso[] }) {
  const [busqueda, setBusqueda] = useState('')
  const [cursoId, setCursoId] = useState(cursos[0]!.id)
  const filtrados = cursos.filter(c => c.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()))
  return <div className="mt-6 grid gap-6">
    <div className="flex flex-wrap items-end gap-4">
      <label className="min-w-56 font-semibold">Buscar grado
        <input type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Por ejemplo, 3.° A" className={campo} />
      </label>
      <label className="min-w-56 font-semibold">Curso
        <select value={filtrados.some(c => c.id === cursoId) ? cursoId : filtrados[0]?.id ?? ''} onChange={e => setCursoId(e.target.value)} className={campo} disabled={!filtrados.length}>
          {filtrados.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </label>
    </div>
    {filtrados.length ? <HorarioCurso key={filtrados.some(c => c.id === cursoId) ? cursoId : filtrados[0]!.id} id={filtrados.some(c => c.id === cursoId) ? cursoId : filtrados[0]!.id} />
      : <Vacio>Ningún curso coincide con «{busqueda}».</Vacio>}
  </div>
}

/** Docente y estudiante: los cursos que le corresponden; el docente además ve su semana. */
function Consulta({ lista }: { lista: Lista }) {
  const opciones = [...(lista.docente ? [{ id: 'mia', nombre: 'Mi semana' }] : []),
    ...lista.cursos.map(c => ({ id: c.id, nombre: c.nombre + (c.dirige ? ' · director' : '') }))]
  const [vista, setVista] = useState(opciones[0]!.id)
  return <div className="mt-6 grid gap-6">
    {opciones.length > 1 && <Pestanas label="Horario" opciones={opciones} valor={vista} onChange={setVista} />}
    {vista === 'mia' ? <MiSemana /> : <HorarioCurso key={vista} id={vista} />}
  </div>
}

function MiSemana() {
  const { data, error, load } = useApi<Bloque[]>('/academic/schedule/mine')
  if (!data) return <Load error={error} retry={load} />
  if (!data.length) return <Vacio>Aún no tienes clases en el horario.</Vacio>
  return <Grilla bloques={data} titulo="Mis clases de la semana" mostrarCurso />
}

function HorarioCurso({ id }: { id: string }) {
  const { data, error, load } = useApi<DelCurso>('/academic/schedule/courses/' + id)
  if (!data) return <Load error={error} retry={load} />
  const resaltar = data.bloques.some(b => b.mia)
  return <>
    <div>
      <h2 className="text-2xl font-extrabold text-azul">Horario de {data.curso.nombre}</h2>
      {data.curso.director && <p className="font-semibold">Director de curso: {data.curso.director}</p>}
      {resaltar && <p className="mt-2 flex items-center gap-2 text-sm font-semibold"><span className="inline-block size-4 rounded bg-amarillo" />Tus clases están resaltadas.</p>}
    </div>
    {data.bloques.length ? <Grilla bloques={data.bloques} titulo={'Horario de ' + data.curso.nombre} resaltar={resaltar} onQuitar={data.editable ? load : undefined} />
      : <Vacio>{data.editable ? 'Este curso aún no tiene clases en el horario. Agrégalas abajo.' : 'Este curso aún no tiene horario registrado.'}</Vacio>}
    {data.editable && <Registrar cargas={data.cargas} onSaved={load} />}
  </>
}

/** Tabla de la semana: una fila por franja horaria y una columna por día. */
function Grilla({ bloques, titulo, resaltar = false, mostrarCurso = false, onQuitar }: {
  bloques: Bloque[]; titulo: string; resaltar?: boolean; mostrarCurso?: boolean; onQuitar?: () => void
}) {
  const [problema, setProblema] = useState('')
  const dias = [1, 2, 3, 4, 5, ...(bloques.some(b => b.dia === 6) ? [6] : [])]
  const franjas = [...new Map(bloques.map(b => [b.inicio + '-' + b.fin, b])).values()]
    .map(b => ({ inicio: b.inicio, fin: b.fin })).sort((a, b) => a.inicio.localeCompare(b.inicio) || a.fin.localeCompare(b.fin))
  async function quitar(b: Bloque) {
    setProblema('')
    try { await api(`/academic/schedule/blocks/${b.id}`, undefined, 'DELETE'); onQuitar!() }
    catch (e) { setProblema(e instanceof ApiError ? e.message : 'No se pudo quitar la clase.') }
  }
  return <>
    {problema && <p role="alert" className="rounded-xl border-2 border-rojo p-3 font-semibold">{problema}</p>}
    <div className={box + ' relative overflow-x-auto p-0'}>
      <table className="w-full min-w-[44rem] border-collapse text-sm">
        <caption className="sr-only">{titulo}</caption>
        <thead><tr className="bg-azul text-blanco"><th scope="col" className="px-3 py-3 text-left font-bold">Hora</th>
          {dias.map(d => <th key={d} scope="col" className="px-3 py-3 text-left font-bold">{DIAS[d]}</th>)}</tr></thead>
        <tbody>{franjas.map(f => <tr key={f.inicio + f.fin} className="border-b-2 border-cielo last:border-0">
          <th scope="row" className="px-3 py-2 text-left font-semibold whitespace-nowrap tabular-nums">{f.inicio} – {f.fin}</th>
          {dias.map(d => {
            const aqui = bloques.filter(b => b.dia === d && b.inicio === f.inicio && b.fin === f.fin)
            return <td key={d} className="px-2 py-2 align-top">{aqui.map(b => <div key={b.id}
              className={`rounded-xl p-2 ${resaltar ? (b.mia ? 'bg-amarillo font-semibold ring-2 ring-azul' : 'bg-gris/40 text-carbon/70') : 'bg-cielo'}`}>
              <span className="block font-bold">{b.asignatura}</span>
              <span className="block text-xs">{mostrarCurso ? b.curso : b.docente}</span>
              {onQuitar && <button onClick={() => quitar(b)} className="press mt-1 min-h-8 text-xs font-bold text-rojo underline" aria-label={`Quitar ${b.asignatura} del ${DIAS[b.dia]} a las ${b.inicio}`}>Quitar</button>}
            </div>)}</td>
          })}
        </tr>)}</tbody>
      </table>
    </div>
  </>
}

/** Formulario de la administración para agregar una clase al horario del curso. */
function Registrar({ cargas, onSaved }: { cargas: Carga[]; onSaved: () => void }) {
  const [problema, setProblema] = useState('')
  const [ok, setOk] = useState('')
  const [enviando, setEnviando] = useState(false)
  if (!cargas.length) return <Vacio>Este curso no tiene asignaturas en su carga académica. Agrégalas en «Estructura académica».</Vacio>
  async function agregar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setProblema(''); setOk(''); setEnviando(true)
    try {
      const b = await api<Bloque>('/academic/schedule/blocks', { cargaId: form.get('carga'), dia: Number(form.get('dia')), inicio: form.get('inicio'), fin: form.get('fin') })
      setOk(`Agregada ${b.asignatura} el ${DIAS[b.dia].toLowerCase()} de ${b.inicio} a ${b.fin}.`)
      onSaved()
    } catch (e) { setProblema(e instanceof ApiError ? e.message : 'No se pudo agregar la clase.') } finally { setEnviando(false) }
  }
  return <form onSubmit={agregar} className={box + ' grid gap-4'}>
    <h3 className="text-lg font-extrabold text-azul">Agregar una clase</h3>
    <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr_1fr]">
      <label className="font-semibold">Asignatura y docente
        <select name="carga" required className={campo}>
          {cargas.map(c => <option key={c.id} value={c.id}>{c.asignatura} · {c.docente} ({c.bloques} de {c.intensidad} por semana)</option>)}
        </select>
      </label>
      <label className="font-semibold">Día
        <select name="dia" required className={campo}>{[1, 2, 3, 4, 5, 6].map(d => <option key={d} value={d}>{DIAS[d]}</option>)}</select>
      </label>
      <label className="font-semibold">Inicio<input name="inicio" type="time" required defaultValue="07:00" className={campo} /></label>
      <label className="font-semibold">Fin<input name="fin" type="time" required defaultValue="07:55" className={campo} /></label>
    </div>
    <p className="text-sm text-carbon/75">Entre paréntesis: clases ya puestas en el horario frente a la intensidad horaria semanal. No se permiten cruces en el curso ni clases simultáneas del mismo docente.</p>
    {problema && <p role="alert" className="rounded-xl border-2 border-rojo p-3 font-semibold">{problema}</p>}
    {ok && <p role="status" className="rounded-xl bg-cielo p-3 font-semibold">{ok}</p>}
    <button className={boton + ' justify-self-start'} disabled={enviando}>{enviando ? 'Agregando…' : 'Agregar al horario'}</button>
  </form>
}
