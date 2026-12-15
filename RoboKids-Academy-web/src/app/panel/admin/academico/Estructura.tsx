'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiError, api } from '@/api'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount } from '../../account'
import { fecha, type Periodo } from '../../escolar/academico/datos'
import { Pestanas, Tabla, box, boton, botonSuave, campo, td } from '../../escolar/academico/ui'

type Datos = {
  asignaturas: { id: string; nombre: string; area: string | null; cargas: number }[]
  periodos: Periodo[]
  cursos: { id: string; nombre: string; directorId: string | null; estudiantes: number }[]
  cargas: { id: string; cursoId: string; asignaturaId: string; docenteId: string; intensidad: number }[]
  docentes: { id: string; nombre: string }[]
  estudiantes: { id: string; nombre: string; codigo: string | null; cursoId: string | null }[]
}
type Ctx = { datos: Datos; ejecutar: (fn: () => Promise<unknown>, ok?: string) => Promise<boolean> }

const secciones = [['cursos', 'Cursos y carga'], ['matricula', 'Matrícula'], ['periodos', 'Periodos'], ['asignaturas', 'Asignaturas']] as const
const valores = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string> }

/** Estructura académica: lo que la administración arma antes de que los docentes califiquen. */
export function Estructura() {
  const account = useAccount()
  const { data, error, load } = useApi<Datos>('/academic/admin')
  const [seccion, setSeccion] = useState<(typeof secciones)[number][0]>('cursos')
  const [mensaje, setMensaje] = useState<{ texto: string; ok: boolean }>()
  if (!account.permisos.includes('academico.administrar')) return <p>Esta sección es para la administración.</p>

  const ejecutar: Ctx['ejecutar'] = async (fn, ok = 'Cambios guardados.') => {
    try { await fn(); setMensaje({ texto: ok, ok: true }); await load(); return true } catch (p) {
      setMensaje({ texto: p instanceof ApiError ? p.message : 'No se pudo guardar. Intenta de nuevo.', ok: false })
      return false
    }
  }
  return <>
    <h1 className="text-3xl font-extrabold text-azul md:text-4xl">Estructura académica</h1>
    <p className="mt-2 max-w-prose text-lg">Cursos, carga académica, matrícula, periodos y asignaturas. Con esto, cada docente ve sus asignaturas en la plataforma escolar y califica.</p>
    <div className="mt-6"><Pestanas label="Secciones" valor={seccion} onChange={setSeccion} opciones={secciones.map(([id, nombre]) => ({ id, nombre }))} /></div>
    <p role="status" className={`mt-4 min-h-6 font-semibold ${mensaje?.ok === false ? 'text-rojo' : 'text-purpura'}`}>{mensaje?.texto}</p>
    <div className="mt-2">{!data ? <Load error={error} retry={load} />
      : seccion === 'cursos' ? <Cursos datos={data} ejecutar={ejecutar} />
      : seccion === 'matricula' ? <Matricula datos={data} ejecutar={ejecutar} />
      : seccion === 'periodos' ? <Periodos datos={data} ejecutar={ejecutar} />
      : <Asignaturas datos={data} ejecutar={ejecutar} />}</div>
  </>
}

const Formulario = ({ titulo, onSubmit, children }: { titulo: string; onSubmit: (e: FormEvent<HTMLFormElement>) => void; children: ReactNode }) =>
  <form onSubmit={onSubmit} className={box + ' mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end'}>
    <h2 className="text-lg font-extrabold text-azul sm:col-span-2 lg:col-span-5">{titulo}</h2>
    {children}
  </form>

function Cursos({ datos, ejecutar }: Ctx) {
  const [cursoId, setCurso] = useState(datos.cursos[0]?.id)
  const curso = datos.cursos.find(c => c.id === cursoId) ?? datos.cursos[0]
  const docente = (id: string | null) => datos.docentes.find(d => d.id === id)?.nombre ?? 'Sin asignar'
  const cargas = curso ? datos.cargas.filter(c => c.cursoId === curso.id) : []
  const libres = datos.asignaturas.filter(a => !cargas.some(c => c.asignaturaId === a.id))
  const horas = cargas.reduce((s, c) => s + c.intensidad, 0)
  return <>
    {datos.cursos.length > 0 && curso && <>
      <label className="block max-w-sm font-semibold">Curso
        <select value={curso.id} onChange={e => setCurso(e.target.value)} className={campo}>{datos.cursos.map(c => <option key={c.id} value={c.id}>{c.nombre} · {c.estudiantes} estudiantes</option>)}</select>
      </label>
      <section className={box + ' mt-6'}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-2xl font-extrabold text-azul">{curso.nombre}</h2>
          <label className="font-semibold">Director de grupo
            <select value={curso.directorId ?? ''} className={campo} onChange={e => ejecutar(() => api(`/academic/admin/courses/${curso.id}`, { directorId: e.target.value || null }, 'PATCH'), 'Director de grupo actualizado.')}>
              <option value="">Sin director</option>{datos.docentes.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-2">{curso.estudiantes} estudiantes · {cargas.length} asignaturas · {horas} horas a la semana</p>
      </section>
      <div className="mt-6"><Tabla caption={`Carga académica de ${curso.nombre}`} head={['Asignatura', 'Docente', 'Horas', '']} min="36rem">
        {cargas.length === 0 ? <tr><td className={td} colSpan={4}>Este curso aún no tiene asignaturas.</td></tr>
          : cargas.map(c => <tr key={c.id}>
            <th scope="row" className={td + ' text-left font-semibold'}>{datos.asignaturas.find(a => a.id === c.asignaturaId)?.nombre}</th>
            <td className={td}><label><span className="sr-only">Docente</span>
              <select value={c.docenteId} className="min-h-11 w-full rounded-lg border-2 border-carbon/30 bg-blanco px-2"
                onChange={e => ejecutar(() => api(`/academic/admin/loads/${c.id}`, { docenteId: e.target.value }, 'PATCH'), `Ahora la dicta ${docente(e.target.value)}.`)}>
                {datos.docentes.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
              </select></label></td>
            <td className={td}><label><span className="sr-only">Horas semanales</span>
              <input type="number" min={1} max={20} defaultValue={c.intensidad} className="min-h-11 w-20 rounded-lg border-2 border-carbon/30 bg-blanco px-2"
                onBlur={e => Number(e.target.value) !== c.intensidad && ejecutar(() => api(`/academic/admin/loads/${c.id}`, { intensidad: Number(e.target.value) }, 'PATCH'), 'Intensidad actualizada.')} /></label></td>
            <td className={td}><button className={botonSuave} onClick={() => confirm('¿Quitar esta asignatura del curso?') && ejecutar(() => api(`/academic/admin/loads/${c.id}`, undefined, 'DELETE'), 'Asignatura quitada del curso.')}>Quitar</button></td>
          </tr>)}
      </Tabla></div>
      {libres.length > 0 && datos.docentes.length > 0 && <Formulario titulo={`Agregar asignatura a ${curso.nombre}`} onSubmit={e => {
        const v = valores(e); const form = e.currentTarget
        void ejecutar(() => api('/academic/admin/loads', { cursoId: curso.id, asignaturaId: v.asignatura, docenteId: v.docente, intensidad: Number(v.horas) }), 'Asignatura agregada.').then(ok => ok && form.reset())
      }}>
        <label className="font-semibold">Asignatura<select name="asignatura" required className={campo}>{libres.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>
        <label className="font-semibold">Docente<select name="docente" required className={campo}>{datos.docentes.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}</select></label>
        <label className="font-semibold">Horas semanales<input name="horas" type="number" min={1} max={20} defaultValue={2} required className={campo} /></label>
        <span className="hidden lg:block" />
        <button className={boton}>Agregar</button>
      </Formulario>}
    </>}
    <Formulario titulo="Nuevo curso" onSubmit={e => {
      const v = valores(e); const form = e.currentTarget
      void ejecutar(() => api('/academic/admin/courses', { nombre: v.nombre, directorId: v.director || null }), 'Curso creado.').then(ok => ok && form.reset())
    }}>
      <label className="font-semibold">Nombre<input name="nombre" required maxLength={40} placeholder="Ej.: 4.° B" className={campo} /></label>
      <label className="font-semibold">Director de grupo<select name="director" className={campo}><option value="">Sin director</option>{datos.docentes.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}</select></label>
      <span className="hidden lg:col-span-2 lg:block" />
      <button className={boton}>Crear</button>
    </Formulario>
  </>
}

/** Matrícula por curso. Se pueden elegir varios estudiantes y moverlos juntos, por ejemplo al pasar de año. */
function Matricula({ datos, ejecutar }: Ctx) {
  const [q, setQ] = useState('')
  const [cursoId, setCursoId] = useState(datos.cursos[0]?.id ?? '')
  const [elegidos, setElegidos] = useState<string[]>([])
  const [destino, setDestino] = useState('')
  const [ocupado, setOcupado] = useState(false)
  if (!datos.cursos.length) return <p className={box}>Primero crea un curso.</p>
  const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const busca = plano(q.trim())
  // Al buscar se mira en todo el colegio; si no, solo el curso elegido.
  const lista = datos.estudiantes.filter(e => busca ? plano(e.nombre + ' ' + (e.codigo ?? '')).includes(busca) : (e.cursoId ?? '') === cursoId)
  const visibles = lista.slice(0, 100)
  const nombreDe = (id: string) => datos.cursos.find(c => c.id === id)?.nombre ?? 'sin curso'
  const sinCurso = datos.estudiantes.filter(e => !e.cursoId).length
  const yaHay = datos.cursos.find(c => c.id === destino)?.estudiantes ?? 0
  async function mover() {
    const a = destino === 'ninguno' ? 'sin curso' : nombreDe(destino)
    if (!confirm(`¿Mover ${elegidos.length} estudiantes a ${a}?${yaHay ? ` Ese curso ya tiene ${yaHay}.` : ''} Sus notas y fallas del curso anterior dejarán de verse en sus boletines.`)) return
    setOcupado(true)
    if (await ejecutar(() => api('/academic/admin/enrollments/move', { estudiantes: elegidos, cursoId: destino === 'ninguno' ? null : destino }), `${elegidos.length} estudiantes quedaron en ${a}.`)) setElegidos([])
    setOcupado(false)
  }
  return <>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="font-semibold">Curso<select value={cursoId} disabled={!!busca} onChange={e => { setCursoId(e.target.value); setElegidos([]) }} className={campo}>
        {datos.cursos.map(c => <option key={c.id} value={c.id}>{c.nombre} · {c.estudiantes} estudiantes</option>)}<option value="">Sin curso · {sinCurso} estudiantes</option></select></label>
      <label className="font-semibold">Buscar en todo el colegio<input type="search" value={q} onChange={e => { setQ(e.target.value); setElegidos([]) }} placeholder="Nombre o código" className={campo} /></label>
    </div>
    {visibles.length === 0 ? <p className={box + ' mt-6'}>{busca ? 'Nadie coincide con la búsqueda.' : 'No hay estudiantes aquí.'}</p> : <>
      <div className={box + ' mt-6 flex flex-wrap items-end gap-3 py-4'}>
        <label className="flex min-h-12 items-center gap-3 font-semibold"><input type="checkbox" className="size-5 accent-azul" checked={visibles.every(e => elegidos.includes(e.id))} onChange={e => setElegidos(e.target.checked ? visibles.map(x => x.id) : [])} />Elegir todos ({visibles.length})</label>
        <label className="min-w-48 flex-1 font-semibold">Mover a<select value={destino} onChange={e => setDestino(e.target.value)} className={campo}><option value="" disabled>Elige un curso</option>{datos.cursos.filter(c => busca || c.id !== cursoId).map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}<option value="ninguno">Sin curso</option></select></label>
        <button className={boton} disabled={ocupado || !elegidos.length || !destino} onClick={mover}>Mover {elegidos.length || ''}</button>
        <p className="w-full text-sm">Al pasar de año, imprime antes los boletines y empieza por el grado más alto, para no mezclar cursos. Deja sin marcar a quienes repiten.</p>
      </div>
      <div className="mt-4"><Tabla caption="Matrícula" head={['Elegir', 'Estudiante', 'Código', 'Curso']}>
        {visibles.map(e => <tr key={e.id}>
          <td className={td}><label className="grid size-11 place-items-center"><span className="sr-only">Elegir a {e.nombre}</span><input type="checkbox" className="size-5 accent-azul" checked={elegidos.includes(e.id)} onChange={x => setElegidos(x.target.checked ? [...elegidos, e.id] : elegidos.filter(id => id !== e.id))} /></label></td>
          <th scope="row" className={td + ' text-left font-semibold'}>{e.nombre}</th><td className={td}>{e.codigo ?? '—'}</td><td className={td}>{nombreDe(e.cursoId ?? '')}</td>
        </tr>)}
      </Tabla></div>
      {lista.length > 100 && <p className="mt-3 text-sm">Se muestran 100 de {lista.length}. Escribe más letras para encontrar a alguien.</p>}
    </>}
  </>
}

function Periodos({ datos, ejecutar }: Ctx) {
  const anio = new Date().getFullYear()
  return <>
    <Tabla caption="Periodos académicos" head={['Periodo', 'Fechas', 'Estado', '']}>
      {datos.periodos.map(p => <tr key={p.id}>
        <th scope="row" className={td + ' text-left font-semibold'}>{p.nombre} {p.anio}</th>
        <td className={td}>{fecha(p.inicio)} – {fecha(p.fin, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
        <td className={td}><span className={`rounded-full px-3 py-0.5 text-sm font-bold ${p.cerrado ? 'bg-carbon text-blanco' : 'bg-amarillo text-carbon'}`}>{p.cerrado ? 'Cerrado' : 'Abierto'}</span></td>
        <td className={td}><button className={botonSuave} onClick={() => confirm(p.cerrado
          ? `¿Reabrir ${p.nombre.toLowerCase()}? Los docentes podrán volver a cambiar notas, logros, recomendaciones y plan.`
          : `¿Cerrar ${p.nombre.toLowerCase()}? Sus notas, logros, recomendaciones y plan quedarán congelados.`)
          && ejecutar(() => api(`/academic/admin/periods/${p.id}`, { cerrado: !p.cerrado }, 'PATCH'), p.cerrado ? 'Periodo reabierto.' : 'Periodo cerrado.')}>{p.cerrado ? 'Reabrir' : 'Cerrar'}</button></td>
      </tr>)}
    </Tabla>
    <p className="mt-3 text-sm">Cerrar o reabrir un periodo queda en el historial de acciones.</p>
    <Formulario titulo="Nuevo periodo" onSubmit={e => {
      const v = valores(e); const form = e.currentTarget
      void ejecutar(() => api('/academic/admin/periods', { anio: Number(v.anio), numero: Number(v.numero), nombre: v.nombre, inicio: v.inicio, fin: v.fin }), 'Periodo creado.').then(ok => ok && form.reset())
    }}>
      <label className="font-semibold">Año<input name="anio" type="number" min={2000} max={2100} defaultValue={anio} required className={campo} /></label>
      <label className="font-semibold">Número<input name="numero" type="number" min={1} max={6} required className={campo} /></label>
      <label className="font-semibold">Nombre<input name="nombre" required maxLength={40} placeholder="Ej.: Primer periodo" className={campo} /></label>
      <span className="grid grid-cols-2 gap-2">
        <label className="font-semibold">Inicio<input name="inicio" type="date" required className={campo + ' px-2'} /></label>
        <label className="font-semibold">Fin<input name="fin" type="date" required className={campo + ' px-2'} /></label>
      </span>
      <button className={boton}>Crear</button>
    </Formulario>
  </>
}

function Asignaturas({ datos, ejecutar }: Ctx) {
  return <>
    <Tabla caption="Asignaturas" head={['Asignatura', 'Área', 'Cursos', '']}>
      {datos.asignaturas.map(a => <tr key={a.id}>
        <th scope="row" className={td + ' text-left font-semibold'}>{a.nombre}</th>
        <td className={td}>{a.area ?? '—'}</td>
        <td className={td}>{a.cargas}</td>
        <td className={td}>{a.cargas === 0 && <button className={botonSuave} onClick={() => confirm(`¿Borrar ${a.nombre}?`) && ejecutar(() => api(`/academic/admin/subjects/${a.id}`, undefined, 'DELETE'), 'Asignatura borrada.')}>Borrar</button>}</td>
      </tr>)}
    </Tabla>
    <Formulario titulo="Nueva asignatura" onSubmit={e => {
      const v = valores(e); const form = e.currentTarget
      void ejecutar(() => api('/academic/admin/subjects', { nombre: v.nombre, area: v.area }), 'Asignatura creada.').then(ok => ok && form.reset())
    }}>
      <label className="font-semibold">Nombre<input name="nombre" required maxLength={80} className={campo} /></label>
      <label className="font-semibold">Área<input name="area" maxLength={80} className={campo} /></label>
      <span className="hidden lg:col-span-2 lg:block" />
      <button className={boton}>Crear</button>
    </Formulario>
  </>
}
