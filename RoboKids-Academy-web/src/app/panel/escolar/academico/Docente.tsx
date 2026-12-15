'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiError, api } from '@/api'
import { GradeChip, formatGrade, performance } from '@/components/Grade'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { MisReconocimientos } from '../../MisReconocimientos'
import { Grades } from '../Grades'
import { actual, delAnio, fecha, promedio, type Docencia, type Planilla } from './datos'
import { Cifras, Pestanas, Tabla, Vacio, box, boton, botonSuave, campo, td } from './ui'

type Props = { planilla: Planilla; recargar: () => void }
const error = (p: unknown) => p instanceof ApiError ? p.message : 'No se pudo guardar. Intenta de nuevo.'

/** Módulos académicos del docente: elige asignatura y periodo; edita si es suyo y el periodo está abierto. */
export function VistaDocente({ slug }: { slug: string }) {
  return <>{slug === 'logros' && <MisReconocimientos />}<Asignaturas slug={slug} /></>
}

function Asignaturas({ slug }: { slug: string }) {
  const { data, error: fallo, load } = useApi<Docencia>('/academic/teaching')
  const [cargaId, setCarga] = useState<string>()
  const [periodoId, setPeriodo] = useState<string>()
  if (!data) return <Load error={fallo} retry={load} />
  if (!data.cargas.length) return <>
    <Vacio>No tienes asignaturas a cargo en la plataforma escolar. La administración asigna la carga académica.</Vacio>
    {slug === 'notas' && <Robotica />}
  </>
  const carga = cargaId ?? data.cargas[0]!.id
  const periodos = delAnio(data.periodos)
  const periodo = periodoId ?? actual(data.periodos)?.id
  return <>
    <div className="mb-6 grid gap-4">
      <label className="block max-w-md font-semibold">Asignatura y curso
        <select value={carga} onChange={e => setCarga(e.target.value)} className={campo}>
          {data.cargas.map(c => <option key={c.id} value={c.id}>{c.asignatura} · {c.curso}</option>)}
        </select>
      </label>
      <Pestanas label="Periodos" valor={periodo} onChange={setPeriodo}
        opciones={periodos.map(p => ({ id: p.id, nombre: `${p.nombre}${p.cerrado ? ' · cerrado' : ''}` }))} />
    </div>
    {periodo ? <Carga key={carga + periodo} cargaId={carga} periodoId={periodo} slug={slug} /> : <Vacio>La administración aún no ha creado periodos.</Vacio>}
    {slug === 'notas' && <Robotica />}
  </>
}

/** Consulta de una carga ajena (director de grupo o administración): las mismas vistas, sin editar. */
export function Carga({ cargaId, periodoId, slug }: { cargaId: string; periodoId: string; slug: string }) {
  const { data, error: fallo, load } = useApi<Planilla>(`/academic/cargas/${cargaId}?periodo=${periodoId}`)
  if (!data) return <Load error={fallo} retry={load} />
  const View = VISTAS[slug] ?? NotasPeriodo
  return <>
    {!data.editable && <p className="mb-4 rounded-2xl bg-cielo px-4 py-3 font-semibold text-azul">
      {data.periodo.cerrado ? `${data.periodo.nombre} está cerrado: solo consulta. Para corregir algo, pide a la administración que lo reabra.` : `Solo consulta: ${data.asignatura} la dicta ${data.docente}.`}
    </p>}
    <View planilla={data} recargar={load} />
  </>
}

const Robotica = () => <section className="mt-10">
  <h2 className="text-2xl font-extrabold text-azul">Robótica</h2>
  <p className="mt-1 mb-4">Notas de las actividades de los kits en tus grupos de Robótica.</p>
  <Grades />
</section>

function NotasPeriodo({ planilla }: Props) {
  const notas = planilla.estudiantes.map(e => e.nota)
  const general = promedio(notas)
  return <>
    <Cifras items={[
      ['Promedio del curso', general === null ? '—' : formatGrade(general), planilla.periodo.cerrado ? undefined : 'Periodo en curso'],
      ['Estudiantes', String(planilla.estudiantes.length)],
      ['Actividades evaluativas', String(planilla.items.length)],
      ['Por debajo de 3,5', String(notas.filter(n => n !== null && n < 3.5).length)],
    ]} />
    <div className="mt-6"><Tabla caption={`${planilla.asignatura}, ${planilla.curso}, ${planilla.periodo.nombre}`} head={['Estudiante', 'Notas registradas', 'Nota del periodo', 'Desempeño']}>
      {planilla.estudiantes.map(e => <tr key={e.id}>
        <th scope="row" className={td + ' text-left font-semibold'}>{e.nombre}</th>
        <td className={td}>{Object.keys(e.notas).length} de {planilla.items.length}</td>
        <td className={td}>{e.nota === null ? '—' : <GradeChip nota={e.nota} />}</td>
        <td className={td}>{e.nota === null ? '—' : performance(e.nota)}</td>
      </tr>)}
    </Tabla></div>
    <p className="mt-3 text-sm">La nota del periodo es el promedio ponderado de las actividades calificadas. Las notas se ponen en «Notas parciales».</p>
  </>
}

// ——— Notas parciales: la planilla editable ———

const leerNota = (texto: string) => {
  const t = texto.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 1 && n <= 5 && Math.round(n * 10) === n * 10 ? n : undefined
}
const mostrar = (n: number | undefined) => n === undefined ? '' : formatGrade(n)

function NotasParciales({ planilla, recargar }: Props) {
  const { items, estudiantes, editable } = planilla
  const inicial = () => Object.fromEntries(items.map(i => [i.id, Object.fromEntries(estudiantes.map(e => [e.id, mostrar(e.notas[i.id])]))]))
  const [borrador, setBorrador] = useState<Record<string, Record<string, string>>>(inicial)
  const [mensaje, setMensaje] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const cambiados = items.flatMap(i => estudiantes.filter(e => borrador[i.id]?.[e.id] !== mostrar(e.notas[i.id])).map(e => ({ item: i.id, estudiante: e.id })))
  const invalidos = cambiados.filter(c => leerNota(borrador[c.item]![c.estudiante]!) === undefined)
  const pesos = items.reduce((s, i) => s + i.peso, 0)

  // Nota del periodo con lo escrito, antes de guardar.
  const vistaPrevia = (id: string) => {
    let suma = 0, total = 0
    for (const i of items) { const n = leerNota(borrador[i.id]?.[id] ?? ''); if (typeof n === 'number') { suma += n * i.peso; total += i.peso } }
    return total ? Math.round(suma * 10 / total) / 10 : null
  }

  async function guardar() {
    if (invalidos.length) return setMensaje('Revisa las notas marcadas en rojo: van de 1,0 a 5,0 con un decimal.')
    setOcupado(true)
    try {
      for (const i of items) {
        const notas = cambiados.filter(c => c.item === i.id).map(c => ({ estudianteId: c.estudiante, valor: leerNota(borrador[i.id]![c.estudiante]!) }))
        if (notas.length) await api(`/academic/items/${i.id}/grades`, { notas }, 'PUT')
      }
      setMensaje(`${cambiados.length} ${cambiados.length === 1 ? 'nota guardada' : 'notas guardadas'}.`)
      recargar()
    } catch (p) { setMensaje(error(p)) } finally { setOcupado(false) }
  }

  async function quitar(id: string, nombre: string) {
    if (!confirm(`¿Quitar la actividad «${nombre}»?`)) return
    try { await api(`/academic/items/${id}`, undefined, 'DELETE'); recargar() } catch (p) { setMensaje(error(p)) }
  }

  return <>
    {items.length === 0 ? <Vacio>Aún no hay actividades evaluativas en este periodo.{editable && ' Agrega la primera abajo.'}</Vacio> : <>
      <Tabla caption={`Notas parciales de ${planilla.asignatura}, ${planilla.curso}`} min={`${14 + items.length * 7}rem`}
        head={['Estudiante', ...items.map(i => <span key={i.id} className="flex items-start gap-1">
          <span>{i.nombre}<span className="block text-xs font-semibold opacity-85">{i.peso} %{i.fecha && ` · ${fecha(i.fecha)}`}</span></span>
          {editable && <button aria-label={`Quitar ${i.nombre}`} title="Quitar actividad" onClick={() => quitar(i.id, i.nombre)} className="press -mt-1 grid size-8 shrink-0 place-items-center rounded-full hover:bg-blanco/20">×</button>}
        </span>), 'Periodo']}>
        {estudiantes.map(e => <tr key={e.id}>
          <th scope="row" className={td + ' text-left font-semibold'}>{e.nombre}</th>
          {items.map(i => {
            const valor = borrador[i.id]?.[e.id] ?? ''
            return <td key={i.id} className={td}>{editable
              ? <input aria-label={`${i.nombre}, ${e.nombre}`} inputMode="decimal" value={valor} placeholder="—"
                onChange={ev => setBorrador(b => ({ ...b, [i.id]: { ...b[i.id], [e.id]: ev.target.value } }))}
                className={`min-h-11 w-16 rounded-lg border-2 bg-blanco text-center tabular-nums ${leerNota(valor) === undefined ? 'border-rojo' : valor !== mostrar(e.notas[i.id]) ? 'border-naranja' : 'border-carbon/25'}`} />
              : e.notas[i.id] === undefined ? <span className="text-sm text-carbon/60">Pendiente</span> : <GradeChip nota={e.notas[i.id]!} />}</td>
          })}
          <td className={td}>{vistaPrevia(e.id) === null ? '—' : <GradeChip nota={vistaPrevia(e.id)!} />}</td>
        </tr>)}
      </Tabla>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        {editable && <button className={boton} disabled={ocupado || !cambiados.length} onClick={guardar}>{ocupado ? 'Guardando…' : cambiados.length ? `Guardar ${cambiados.length} ${cambiados.length === 1 ? 'cambio' : 'cambios'}` : 'Sin cambios'}</button>}
        <p role="status" className="font-semibold">{mensaje}</p>
      </div>
      <p className={`mt-3 text-sm ${pesos !== 100 ? 'font-bold text-purpura' : ''}`}>Los pesos suman {pesos} %.{pesos !== 100 && ' La nota se calcula en proporción a los pesos, pero lo usual es que sumen 100 %.'} Deja una casilla vacía para borrar esa nota.</p>
    </>}
    {editable && <NuevaActividad planilla={planilla} recargar={recargar} />}
  </>
}

function NuevaActividad({ planilla, recargar }: Props) {
  const [mensaje, setMensaje] = useState('')
  async function crear(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const datos = new FormData(form)
    try {
      await api(`/academic/cargas/${planilla.id}/items`, {
        periodoId: planilla.periodo.id, nombre: datos.get('nombre'), peso: Number(datos.get('peso')), fecha: datos.get('fecha') || null,
      })
      form.reset()
      setMensaje('')
      recargar()
    } catch (p) { setMensaje(error(p)) }
  }
  return <form onSubmit={crear} className={box + ' mt-8 grid gap-4 sm:grid-cols-[1fr_7rem_11rem_auto] sm:items-end'}>
    <h2 className="text-lg font-extrabold text-azul sm:col-span-4">Nueva actividad evaluativa</h2>
    <label className="font-semibold">Nombre<input name="nombre" required maxLength={80} placeholder="Ej.: Taller 3" className={campo} /></label>
    <label className="font-semibold">Peso (%)<input name="peso" type="number" required min={1} max={100} defaultValue={20} className={campo} /></label>
    <label className="font-semibold">Fecha<input name="fecha" type="date" className={campo} /></label>
    <button className={boton}>Agregar</button>
    {mensaje && <p role="alert" className="font-semibold text-rojo sm:col-span-4">{mensaje}</p>}
  </form>
}

// ——— Logros, recomendaciones y plan ———

function Lista<T>({ titulo, filas, nueva, render, guardar, editable, vacia }: {
  titulo: string; filas: T[]; nueva: T; editable: boolean; vacia: string
  render: (fila: T, cambiar: (f: T) => void, i: number) => ReactNode; guardar: (filas: T[]) => Promise<unknown>
}) {
  const [borrador, setBorrador] = useState(filas)
  const [mensaje, setMensaje] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const sucio = JSON.stringify(borrador) !== JSON.stringify(filas)
  if (!editable) return filas.length === 0 ? <Vacio>{vacia}</Vacio> : null
  async function enviar() {
    setOcupado(true)
    try { await guardar(borrador); setMensaje('Cambios guardados.') } catch (p) { setMensaje(error(p)) } finally { setOcupado(false) }
  }
  return <section className={box}>
    <h2 className="text-lg font-extrabold text-azul">{titulo}</h2>
    <ol className="mt-4 grid gap-4">{borrador.map((fila, i) => <li key={i} className="flex items-start gap-3">
      <span className="mt-3 grid size-9 shrink-0 place-items-center rounded-full bg-amarillo font-extrabold text-carbon">{i + 1}</span>
      <div className="min-w-0 flex-1">{render(fila, f => setBorrador(b => b.map((x, j) => j === i ? f : x)), i)}</div>
      <button type="button" aria-label={`Quitar el número ${i + 1}`} onClick={() => setBorrador(b => b.filter((_, j) => j !== i))} className="press mt-2 grid size-11 shrink-0 place-items-center rounded-full text-xl hover:bg-rojo/10">×</button>
    </li>)}</ol>
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <button type="button" className={botonSuave} onClick={() => setBorrador(b => [...b, nueva])}>+ Agregar</button>
      <button type="button" className={boton} disabled={!sucio || ocupado} onClick={enviar}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
      <p role="status" className="font-semibold">{mensaje}</p>
    </div>
  </section>
}

function Logros({ planilla, recargar }: Props) {
  const filas = planilla.logros.map(l => l.descripcion)
  return <>
    {!planilla.editable && filas.length > 0 && <ol className={box + ' grid list-decimal gap-3 pl-10'}>{filas.map((l, i) => <li key={i} className="text-lg">{l}</li>)}</ol>}
    <Lista titulo={`Logros de ${planilla.asignatura} · ${planilla.periodo.nombre}`} filas={filas} nueva="" editable={planilla.editable} vacia="No hay logros registrados en este periodo."
      render={(l, cambiar, i) => <label className="block font-semibold"><span className="sr-only">Logro {i + 1}</span>
        <textarea value={l} onChange={e => cambiar(e.target.value)} maxLength={400} rows={2} required className={campo + ' py-3'} /></label>}
      guardar={async logros => { await api(`/academic/cargas/${planilla.id}/achievements`, { periodoId: planilla.periodo.id, logros: logros.map(l => l.trim()).filter(Boolean) }, 'PUT'); recargar() }} />
    <div className="mt-6"><Desempenos planilla={planilla} /></div>
  </>
}

function Desempenos({ planilla }: { planilla: Planilla }) {
  const niveles = ['Superior', 'Alto', 'Básico', 'Bajo'].map(l => [l, planilla.estudiantes.filter(e => e.nota !== null && performance(e.nota) === l).length] as const)
  const total = planilla.estudiantes.length || 1
  return <section className={box}>
    <h2 className="text-lg font-extrabold text-azul">Desempeño del curso en el periodo</h2>
    <ul className="mt-4 grid gap-2">{niveles.map(([l, c]) => <li key={l} className="flex items-center gap-3"><span className="w-20 text-sm font-semibold">{l}</span>
      <span className="h-3 flex-1 overflow-hidden rounded-full bg-cielo"><span className="block h-full rounded-full bg-azul" style={{ width: c / total * 100 + '%' }} /></span>
      <span className="w-6 text-right font-bold tabular-nums">{c}</span></li>)}</ul>
  </section>
}

const Recomendaciones = (tipo: 'parcial' | 'boletin') => function Recs({ planilla, recargar }: Props) {
  return <>
    <p className="mb-4">{tipo === 'boletin' ? 'La recomendación del boletín acompaña la nota definitiva del periodo.' : 'La recomendación parcial orienta al estudiante antes de cerrar el periodo.'}</p>
    <ul className="grid gap-4 md:grid-cols-2">{planilla.estudiantes.map(e => <li key={e.id} className={box}>
      <div className="flex items-center justify-between gap-3"><h2 className="font-extrabold text-azul">{e.nombre}</h2>{e.nota !== null && <GradeChip nota={e.nota} className="mr-0" />}</div>
      {planilla.editable ? <Recomendacion key={e.recomendaciones[tipo] ?? ''} planilla={planilla} estudiante={e.id} nombre={e.nombre} tipo={tipo} texto={e.recomendaciones[tipo] ?? ''} recargar={recargar} />
        : <p className="mt-2">{e.recomendaciones[tipo] ?? <span className="text-carbon/60">Sin recomendación.</span>}</p>}
    </li>)}</ul>
  </>
}

function Recomendacion({ planilla, estudiante, nombre, tipo, texto, recargar }: { planilla: Planilla; estudiante: string; nombre: string; tipo: 'parcial' | 'boletin'; texto: string; recargar: () => void }) {
  const [valor, setValor] = useState(texto)
  const [mensaje, setMensaje] = useState('')
  async function guardar() {
    try {
      await api(`/academic/cargas/${planilla.id}/recommendations`, { periodoId: planilla.periodo.id, estudianteId: estudiante, tipo, texto: valor }, 'PUT')
      setMensaje('Guardada.')
      recargar()
    } catch (p) { setMensaje(error(p)) }
  }
  return <div className="mt-2">
    <label className="block"><span className="sr-only">Recomendación para {nombre}</span>
      <textarea value={valor} onChange={e => { setValor(e.target.value); setMensaje('') }} maxLength={600} rows={3} className={campo + ' py-3'} placeholder="Escribe la recomendación…" /></label>
    <div className="mt-2 flex items-center gap-3">
      <button className={botonSuave} disabled={valor === texto} onClick={guardar}>Guardar</button>
      <span role="status" className="text-sm font-semibold">{mensaje}</span>
    </div>
  </div>
}

function Plan({ planilla, recargar }: Props) {
  const filas = planilla.plan.map(({ semanas, actividad }) => ({ semanas, actividad }))
  return <>
    {!planilla.editable && filas.length > 0 && <ol className={box + ' grid gap-4'}>{filas.map((p, i) => <li key={i} className="flex gap-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-amarillo font-extrabold text-carbon">{i + 1}</span>
      <span><span className="block text-sm font-bold text-purpura">{p.semanas}</span><span className="text-lg font-semibold">{p.actividad}</span></span>
    </li>)}</ol>}
    <Lista titulo={`Plan de ${planilla.asignatura} · ${planilla.periodo.nombre}`} filas={filas} nueva={{ semanas: '', actividad: '' }} editable={planilla.editable} vacia="No hay plan de actividades en este periodo."
      render={(p, cambiar) => <div className="grid gap-2 sm:grid-cols-[10rem_1fr]">
        <label className="text-sm font-semibold">Semanas<input value={p.semanas} maxLength={40} onChange={e => cambiar({ ...p, semanas: e.target.value })} className={campo} placeholder="Semanas 1 y 2" /></label>
        <label className="text-sm font-semibold">Actividad<input value={p.actividad} maxLength={200} onChange={e => cambiar({ ...p, actividad: e.target.value })} className={campo} /></label>
      </div>}
      guardar={async actividades => { await api(`/academic/cargas/${planilla.id}/plan`, { periodoId: planilla.periodo.id, actividades: actividades.filter(a => a.semanas.trim() || a.actividad.trim()) }, 'PUT'); recargar() }} />
  </>
}

const VISTAS: Record<string, (props: Props) => ReactNode> = {
  notas: NotasPeriodo, 'notas-parciales': NotasParciales, logros: Logros,
  'recomendaciones-boletin': Recomendaciones('boletin'), 'recomendaciones-parciales': Recomendaciones('parcial'), 'plan-actividad-academica': Plan,
}
