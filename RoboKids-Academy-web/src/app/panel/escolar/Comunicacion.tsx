'use client'

import { useState, type FormEvent } from 'react'
import { api } from '@/api'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount, esEstudiante } from '../account'
import { diaDe, fecha, hoy } from './academico/datos'
import { Aviso, Barra, Etiqueta, Tabla, Vacio, box, boton, botonSuave, campo, td, useAccion } from './academico/ui'

// ——— Agenda ———

export type Entrada = { id: string; tipo: 'evento' | 'tarea' | 'evaluacion'; fecha: string; titulo: string; asignatura: string | null; curso: string | null; borrable: boolean }
export type DatosAgenda = { editable: boolean; institucional: boolean; cursos: { id: string; nombre: string }[]; entradas: Entrada[] }
const tipos = { evento: 'Evento', tarea: 'Tarea', evaluacion: 'Evaluación' }

export function Agenda() {
  const { data, error, load } = useApi<DatosAgenda>('/school/agenda')
  const { ocupado, aviso, ejecutar } = useAccion()
  if (!data) return <Load error={error} retry={load} />
  const dia = hoy()
  const proximas = data.entradas.filter(e => e.fecha >= dia), pasadas = data.entradas.filter(e => e.fecha < dia).reverse()
  async function anotar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget, f = new FormData(form)
    if (await ejecutar(() => api('/school/agenda', { titulo: f.get('titulo'), fecha: f.get('fecha'), cursoId: f.get('curso') || null }), 'Quedó en la agenda.')) { form.reset(); void load() }
  }
  const lista = (entradas: Entrada[]) => <ol className="grid gap-3">{entradas.map(e => <li key={e.tipo + e.id} className={`${box} flex flex-wrap items-center gap-4 py-4 ${e.fecha === dia ? 'ring-4 ring-amarillo' : ''}`}>
    <span className="grid w-16 shrink-0 place-items-center rounded-2xl bg-azul py-2 text-blanco"><span className="text-2xl font-extrabold">{Number(e.fecha.slice(8))}</span><span className="text-xs font-bold uppercase">{fecha(e.fecha, { month: 'short' })}</span></span>
    <span className="min-w-0 flex-1"><span className="block font-bold break-words">{e.titulo}</span><span className="text-sm">{[e.asignatura, e.curso ?? 'Todo el colegio', fecha(e.fecha, { weekday: 'long' })].filter(Boolean).join(' · ')}</span></span>
    <Etiqueta tono={e.tipo === 'evaluacion' ? 'ok' : 'info'}>{e.fecha === dia ? 'Hoy · ' : ''}{tipos[e.tipo]}</Etiqueta>
    {e.borrable && <button disabled={ocupado} aria-label={`Quitar ${e.titulo}`} className={botonSuave} onClick={async () => { if (confirm(`¿Quitar «${e.titulo}» de la agenda?`) && await ejecutar(() => api(`/school/agenda/${e.id}`, undefined, 'DELETE'))) void load() }}>Quitar</button>}
  </li>)}</ol>
  return <div className="grid gap-6">
    {data.editable && (data.institucional || data.cursos.length > 0) && <form onSubmit={anotar} className={box + ' grid gap-4'}>
      <h2 className="text-lg font-extrabold text-azul">Anotar un evento</h2>
      <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr]">
        <label className="font-semibold">Título<input name="titulo" required maxLength={120} className={campo} /></label>
        <label className="font-semibold">Fecha<input name="fecha" type="date" required defaultValue={dia} className={campo} /></label>
        <label className="font-semibold">Para<select name="curso" className={campo}>{data.institucional && <option value="">Todo el colegio</option>}{data.cursos.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
      </div>
      <p className="text-sm">Las tareas y las evaluaciones con fecha aparecen solas.</p>
      <button disabled={ocupado} className={boton + ' justify-self-start'}>Anotar</button>
    </form>}
    <Aviso aviso={aviso} />
    <h2 className="text-xl font-extrabold text-azul">Próximos</h2>
    {proximas.length ? lista(proximas) : <Vacio>No hay compromisos próximos.</Vacio>}
    {pasadas.length > 0 && <details><summary className="cursor-pointer py-2 font-bold text-azul">Ver los anteriores ({pasadas.length})</summary><div className="mt-3">{lista(pasadas)}</div></details>}
  </div>
}

// ——— Tareas ———

type Base = { id: string; titulo: string; detalle: string; entrega: string; enviada: string; asignatura: string; curso: string; docente: string }
type Estado = { leida: string | null; enlace: string | null; entregada: string | null }
export type MiTarea = Base & Estado
export type TareaDocente = Base & { estudiantes: (Estado & { id: string; nombre: string })[] }
export type DatosTareas<T> = { editable: boolean; cargas: { id: string; nombre: string }[]; tareas: T[] }
const tarde = (t: { entrega: string }, e: Estado) => !!e.entregada && diaDe(e.entregada) > t.entrega

export const Tareas = () => esEstudiante(useAccount()) ? <MisTareas /> : <TareasDocente />

function MisTareas() {
  const { data, error, load } = useApi<DatosTareas<MiTarea>>('/school/tasks')
  const { ocupado, aviso, ejecutar } = useAccion()
  const [corrige, setCorrige] = useState('')
  if (!data) return <Load error={error} retry={load} />
  if (!data.tareas.length) return <Vacio>No tienes tareas. Cuando un docente envíe una, aparecerá aquí.</Vacio>
  const dia = hoy()
  return <div className="grid gap-4"><Aviso aviso={aviso} /><ul className="grid gap-4">{data.tareas.map(t => {
    const vencida = t.entrega < dia && !t.entregada
    return <li key={t.id} className={box}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0"><p className="text-sm font-bold text-purpura">{t.asignatura} · {t.docente}</p><h2 className="text-lg font-extrabold break-words text-azul">{t.titulo}</h2></div>
        <Etiqueta tono={t.entregada ? 'ok' : vencida ? 'mal' : 'info'}>{t.entregada ? tarde(t, t) ? 'Entregada tarde' : 'Entregada' : `${vencida ? 'Venció' : 'Entrega'}: ${fecha(t.entrega)}`}</Etiqueta>
      </div>
      <p className="mt-2 break-words whitespace-pre-line">{t.detalle}</p>
      {t.enlace && <p className="mt-2 text-sm break-all">Enviaste: <a href={t.enlace} target="_blank" rel="noreferrer" className="font-bold text-azul underline">{t.enlace}</a></p>}
      {!t.leida && <button disabled={ocupado} className={botonSuave + ' mt-3'} onClick={async () => { if (await ejecutar(() => api(`/school/tasks/${t.id}/read`, undefined, 'POST'))) void load() }}>Marcar como leída</button>}
      {t.entregada && corrige !== t.id ? <button className={botonSuave + ' mt-3'} onClick={() => setCorrige(t.id)}>Corregir la entrega</button>
        : <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={async e => {
          e.preventDefault()
          const enlace = new FormData(e.currentTarget).get('enlace')
          if (await ejecutar(() => api(`/school/tasks/${t.id}/submit`, { enlace }), `Entregaste «${t.titulo}».`)) { setCorrige(''); void load() }
        }}>
          <label className="min-w-60 flex-1 font-semibold">Enlace de tu trabajo<input name="enlace" type="url" required maxLength={2000} placeholder="https://" defaultValue={t.enlace ?? ''} className={campo} /></label>
          <button disabled={ocupado} className={boton}>{vencida ? 'Entregar tarde' : 'Enviar tarea'}</button>
        </form>}
    </li>
  })}</ul></div>
}

function TareasDocente() {
  const { data, error, load } = useApi<DatosTareas<TareaDocente>>('/school/tasks')
  const { ocupado, aviso, ejecutar } = useAccion()
  if (!data) return <Load error={error} retry={load} />
  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget, f = new FormData(form)
    if (await ejecutar(() => api('/school/tasks', { cargaId: f.get('carga'), titulo: f.get('titulo'), detalle: f.get('detalle'), entrega: f.get('entrega') }), 'Tarea enviada al curso.')) { form.reset(); void load() }
  }
  const lista = data.tareas.length ? <ul className="grid content-start gap-4">{data.tareas.map(t => {
    const entregas = t.estudiantes.filter(e => e.entregada)
    return <li key={t.id} className={box + ' min-w-0'}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-sm font-bold text-purpura">{t.asignatura} · {t.curso}{!data.editable && ` · ${t.docente}`}</p><h2 className="text-lg font-extrabold break-words text-azul">{t.titulo}</h2></div><Etiqueta tono="info">Entrega: {fecha(t.entrega)}</Etiqueta></div>
      <p className="mt-2 break-words whitespace-pre-line">{t.detalle}</p>
      <details className="mt-3"><summary className="cursor-pointer py-2 font-bold text-azul">Entregas: {entregas.length} de {t.estudiantes.length}</summary>
        <ul className="mt-2 divide-y-2 divide-cielo">{t.estudiantes.map(e => <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
          <span className="font-semibold">{e.nombre}</span>
          {e.enlace ? <span className="flex flex-wrap items-center gap-3">{tarde(t, e) && <Etiqueta tono="mal">Tarde</Etiqueta>}<a href={e.enlace} target="_blank" rel="noreferrer" aria-label={`Ver el trabajo de ${e.nombre}`} className="inline-flex min-h-11 items-center font-bold text-azul underline">Ver el trabajo</a></span> : <span className="text-sm">Sin entregar</span>}
        </li>)}</ul>
      </details>
      {data.editable && !entregas.length && <button disabled={ocupado} className={botonSuave + ' mt-2'} onClick={async () => { if (confirm(`¿Borrar la tarea «${t.titulo}»?`) && await ejecutar(() => api(`/school/tasks/${t.id}`, undefined, 'DELETE'))) void load() }}>Borrar</button>}
    </li>
  })}</ul> : <Vacio>{data.editable ? 'Aún no has enviado tareas.' : 'Los docentes aún no han enviado tareas.'}</Vacio>
  if (!data.editable) return lista
  return <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
    <form onSubmit={enviar} className={box + ' grid content-start gap-4 self-start'}>
      <h2 className="text-lg font-extrabold text-azul">Nueva tarea</h2>
      {data.cargas.length ? <>
        <label className="font-semibold">Asignatura y curso<select name="carga" required className={campo}>{data.cargas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
        <label className="font-semibold">Título<input name="titulo" required maxLength={120} className={campo} /></label>
        <label className="font-semibold">Instrucciones<textarea name="detalle" required maxLength={2000} rows={4} className={campo + ' py-2'} /></label>
        <label className="font-semibold">Fecha de entrega<input name="entrega" type="date" required min={hoy()} className={campo} /></label>
        <button disabled={ocupado} className={boton + ' justify-self-start'}>Enviar tarea</button>
      </> : <p>La administración aún no te ha asignado una asignatura.</p>}
      <Aviso aviso={aviso} />
    </form>
    {lista}
  </div>
}

export const LecturaTareas = () => esEstudiante(useAccount()) ? <MiLectura /> : <LecturaDocente />

function MiLectura() {
  const { data, error, load } = useApi<DatosTareas<MiTarea>>('/school/tasks')
  const { ocupado, aviso, ejecutar } = useAccion()
  if (!data) return <Load error={error} retry={load} />
  if (!data.tareas.length) return <Vacio>No tienes tareas por leer.</Vacio>
  return <div className="grid gap-4"><Aviso aviso={aviso} /><Tabla caption="Lectura de tareas" head={['Tarea', 'Asignatura', 'Enviada', 'Lectura']}>{data.tareas.map(t => <tr key={t.id}>
    <th scope="row" className={td + ' text-left font-semibold'}>{t.titulo}</th><td className={td}>{t.asignatura}</td><td className={td}>{fecha(diaDe(t.enviada))}</td>
    <td className={td}>{t.leida ? <Etiqueta tono="ok">Leída el {fecha(diaDe(t.leida))}</Etiqueta>
      : <button disabled={ocupado} aria-label={`Marcar como leída: ${t.titulo}`} className={botonSuave} onClick={async () => { if (await ejecutar(() => api(`/school/tasks/${t.id}/read`, undefined, 'POST'))) void load() }}>Marcar como leída</button>}</td>
  </tr>)}</Tabla></div>
}

function LecturaDocente() {
  const { data, error, load } = useApi<DatosTareas<TareaDocente>>('/school/tasks')
  if (!data) return <Load error={error} retry={load} />
  if (!data.tareas.length) return <Vacio>Aún no hay tareas enviadas.</Vacio>
  return <ul className="grid gap-4">{data.tareas.map(t => {
    const faltan = t.estudiantes.filter(e => !e.leida), leidas = t.estudiantes.length - faltan.length
    return <li key={t.id} className={box}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0"><p className="text-sm font-bold text-purpura">{t.asignatura} · {t.curso} · enviada el {fecha(diaDe(t.enviada))}</p><h2 className="text-lg font-extrabold break-words text-azul">{t.titulo}</h2></div>
        <span className="text-2xl font-extrabold text-azul tabular-nums">{leidas}/{t.estudiantes.length}<span className="sr-only"> la leyeron</span></span>
      </div>
      <Barra valor={t.estudiantes.length ? leidas / t.estudiantes.length * 100 : 0} />
      <p className="mt-3 text-sm">{faltan.length ? <><strong>Sin leer:</strong> {faltan.map(e => e.nombre).join(', ')}</> : t.estudiantes.length ? 'Todo el curso la leyó.' : 'El curso no tiene estudiantes.'}</p>
    </li>
  })}</ul>
}

// ——— Circulares ———

export type Circular = { id: string; anio: number; numero: number; titulo: string; cuerpo: string; audiencia: 'todos' | 'estudiantes' | 'docentes'; fecha: string; autor: string; leida: string | null; lectura: { total: number; faltan: string[] } | null }
export type DatosCirculares = { editable: boolean; circulares: Circular[] }
const audiencias = { todos: 'Toda la comunidad', estudiantes: 'Estudiantes y familias', docentes: 'Docentes' }

export function Circulares() {
  const { data, error, load } = useApi<DatosCirculares>('/school/circulars')
  const { ocupado, aviso, ejecutar } = useAccion()
  if (!data) return <Load error={error} retry={load} />
  async function publicar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget, f = new FormData(form)
    if (await ejecutar(() => api('/school/circulars', { titulo: f.get('titulo'), cuerpo: f.get('cuerpo'), audiencia: f.get('audiencia') }), 'Circular publicada.')) { form.reset(); void load() }
  }
  return <div className="grid gap-6">
    {data.editable && <form onSubmit={publicar} className={box + ' grid gap-4'}>
      <h2 className="text-lg font-extrabold text-azul">Nueva circular</h2>
      <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
        <label className="font-semibold">Título<input name="titulo" required maxLength={120} className={campo} /></label>
        <label className="font-semibold">Para<select name="audiencia" className={campo}>{Object.entries(audiencias).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <label className="font-semibold">Texto<textarea name="cuerpo" required maxLength={4000} rows={5} className={campo + ' py-2'} /></label>
      <button disabled={ocupado} className={boton + ' justify-self-start'}>Publicar circular</button>
    </form>}
    <Aviso aviso={aviso} />
    {!data.circulares.length && <Vacio>Aún no hay circulares.</Vacio>}
    <ul className="grid gap-4">{data.circulares.map(c => <li key={c.id} className={box}><details>
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
        <span className="min-w-0"><span className="text-sm font-bold text-purpura">Circular {c.numero} de {c.anio} · {fecha(diaDe(c.fecha), { day: 'numeric', month: 'long' })} · {audiencias[c.audiencia]}</span><span className="block text-lg font-extrabold break-words text-azul">{c.titulo}</span></span>
        <Etiqueta tono={c.leida ? 'ok' : 'info'}>{c.lectura ? `Leída por ${c.lectura.total - c.lectura.faltan.length} de ${c.lectura.total}` : c.leida ? 'Lectura confirmada' : 'Abrir'}</Etiqueta>
      </summary>
      <p className="mt-3 text-lg break-words whitespace-pre-line">{c.cuerpo}</p>
      <p className="mt-2 text-sm">Publicada por {c.autor}.</p>
      {c.lectura && <>
        <p className="mt-3 text-sm">{c.lectura.faltan.length ? <><strong>Faltan por confirmar:</strong> {c.lectura.faltan.slice(0, 40).join(', ')}{c.lectura.faltan.length > 40 && ` y ${c.lectura.faltan.length - 40} más`}</> : 'Todos confirmaron la lectura.'}</p>
        <button disabled={ocupado} className={botonSuave + ' mt-4'} onClick={async () => { if (confirm(`¿Retirar la circular ${c.numero}? Se borra para todos, con sus confirmaciones.`) && await ejecutar(() => api(`/school/circulars/${c.id}`, undefined, 'DELETE'), 'Circular retirada.')) void load() }}>Retirar</button>
      </>}
      {!c.lectura && !c.leida && <button disabled={ocupado} className={boton + ' mt-4'} onClick={async () => { if (await ejecutar(() => api(`/school/circulars/${c.id}/read`, undefined, 'POST'))) void load() }}>Confirmar lectura</button>}
    </details></li>)}</ul>
  </div>
}
