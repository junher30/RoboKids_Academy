'use client'

import Link from 'next/link'
import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { api } from '@/api'
import { GradeChip, formatGrade, performance } from '@/components/Grade'
import { Icon } from '@/components/Icon'
import { Load } from '@/components/Load'
import { Logo } from '@/components/Logo'
import { useApi } from '@/useApi'
import { useAccount } from '../account'
import { actual, delAnio, promedio, type MiAcademico, type DelEstudiante, type Docencia, type ResumenCurso } from './academico/datos'
import {
  AGENDA, BLOCKS, CIRCULARS, CLASS, DAYS, ELECTIONS, EXTRA, GROUPS, OFFICE_HOURS, SCHEDULE, SUBJECTS,
  TASKS, TEACHER, TEACHER_SCHEDULE, TODAY, absences, date, delivered, fallas, isDemo, readers, subject,
} from './simulacion'
import { useSinLeer } from './Mensajes'

const box = 'rounded-3xl bg-blanco p-6 shadow-[0_18px_40px_-24px_rgb(63_81_181/.5)]'
const th = 'px-3 py-3 text-left text-sm font-bold'
const td = 'px-3 py-3'
const input = 'mt-1.5 block min-h-12 w-full rounded-xl border-2 border-carbon/40 bg-blanco px-4 font-normal'
const btn = 'press inline-flex min-h-12 items-center gap-2 rounded-full bg-azul px-6 font-bold text-blanco hover:bg-marino'
const pill = (tone: 'ok' | 'warn' | 'info') => `inline-block rounded-full px-3 py-0.5 text-sm font-bold ${tone === 'ok' ? 'bg-amarillo text-carbon' : tone === 'warn' ? 'bg-rojo text-blanco' : 'bg-cielo text-azul'}`

/** Estado guardado en este navegador: lo leído y lo enviado en la demostración. */
function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial)
  useEffect(() => {
    try { const saved = localStorage.getItem(key); if (saved) setValue(JSON.parse(saved)) } catch { /* sin almacenamiento */ }
  }, [key])
  const update = (next: T) => {
    setValue(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* sin almacenamiento */ }
  }
  return [value, update] as const
}

/** Apartado de la plataforma escolar: datos simulados para las cuentas de demostración; si no, el aviso de próxima entrega. */
export function SchoolModule({ slug, fallback }: { slug: string; fallback: ReactNode }) {
  const account = useAccount()
  if (!isDemo(account.email)) return fallback
  const teacher = account.permisos.includes('grupos.administrar')
  const View = (teacher ? TEACHER_VIEWS[slug] : undefined) ?? STUDENT_VIEWS[slug]
  return <>
    <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-amarillo/60 px-3 py-1 text-sm font-bold text-azul print:hidden">
      <Icon name="alerta" className="size-4" /> Datos simulados · Fecha de referencia: {date(TODAY, { day: 'numeric', month: 'long', year: 'numeric' })}
    </p>
    <div className="mt-6">{View ? <NotasDeLaBase teacher={teacher}><View who={account.nombre} /></NotasDeLaBase> : fallback}</div>
  </>
}

// ——— Notas reales para las vistas que aún no tienen módulo propio (fases 3 a 6) ———
// El panel de control, los boletines y los reportes siguen simulados, pero sus notas, logros y
// recomendaciones salen de la base: los mismos datos que ve el módulo Académico.

type Grades = {
  subject: { id: string; nombre: string; docente: string; ih: number }
  /** Nota del primer periodo y del periodo en curso; nula si aún no hay calificaciones. */
  p1: number | null; p2: number | null
  items: (number | null)[]
  logros: [string | undefined, string | undefined]
  recs: [string | null, string | null]
}
const GradesContext = createContext<(who: string) => Grades[]>(() => [])
const useGrades = () => useContext(GradesContext)

function adaptar(periodos: MiAcademico['periodos'], asignaturas: { asignatura: string; docente: string; intensidad: number; cargaId: string; logros: Record<string, string[]> }[], de: (i: number) => DelEstudiante | undefined) {
  const lista = delAnio(periodos)
  const [primero] = lista
  const hoy = actual(periodos)
  return asignaturas.map((a, i): Grades => {
    const datos = de(i)?.periodos ?? {}
    const p = (id?: string) => (id ? datos[id] : undefined)
    return {
      // Las fallas simuladas usan el código de la asignatura; si no coincide, se usa la carga.
      subject: { id: SUBJECTS.find(s => s.nombre === a.asignatura)?.id ?? a.cargaId, nombre: a.asignatura, docente: a.docente, ih: a.intensidad },
      p1: p(primero?.id)?.nota ?? null, p2: p(hoy?.id)?.nota ?? null,
      items: p(hoy?.id)?.items.map(x => x.valor) ?? [],
      logros: [a.logros[primero?.id ?? '']?.[0], a.logros[hoy?.id ?? '']?.[0]],
      recs: [p(primero?.id)?.recomendaciones.boletin ?? null, p(hoy?.id)?.recomendaciones.parcial ?? null],
    }
  })
}

/** Carga las notas de la base: las propias del estudiante o las del curso que dirige el docente. */
function NotasDeLaBase({ teacher, children }: { teacher: boolean; children: ReactNode }) {
  const [datos, setDatos] = useState<{ fn: (who: string) => Grades[] }>()
  const [error, setError] = useState('')
  const [intento, setIntento] = useState(0)
  useEffect(() => {
    let vivo = true
    ;(async () => {
      if (!teacher) {
        const me = await api<MiAcademico>('/academic/me')
        const propias = adaptar(me.periodos, me.asignaturas, i => me.asignaturas[i])
        return () => propias
      }
      const docencia = await api<Docencia>('/academic/teaching')
      const curso = docencia.dirige[0]
      if (!curso) return () => []
      const r = await api<ResumenCurso>(`/academic/courses/${curso.id}/summary`)
      const cache = new Map<string, Grades[]>()
      return (who: string) => cache.get(who) ?? cache.set(who, adaptar(r.periodos, r.asignaturas, i => r.asignaturas[i]!.estudiantes.find(e => e.estudiante === who))).get(who)!
    })().then(fn => { if (vivo) setDatos({ fn }) }, () => { if (vivo) setError('No se pudieron cargar las notas.') })
    return () => { vivo = false }
  }, [teacher, intento])
  if (!datos) return <Load error={error} retry={() => { setError(''); setIntento(n => n + 1) }} />
  return <GradesContext.Provider value={datos.fn}>{children}</GradesContext.Provider>
}
const Nota = ({ nota, className }: { nota: number | null; className?: string }) => nota === null ? <span className="font-bold">—</span> : <GradeChip nota={nota} className={className} />

type View = (props: { who: string }) => ReactNode

function Table({ head, children, caption }: { head: ReactNode[]; children: ReactNode; caption: string }) {
  return <div className={box + ' relative overflow-x-auto p-0'}>
    <table className="w-full min-w-[34rem] border-collapse">
      <caption className="sr-only">{caption}</caption>
      <thead><tr className="bg-azul text-blanco">{head.map((h, i) => <th key={i} scope="col" className={th}>{h}</th>)}</tr></thead>
      <tbody className="[&>tr]:border-b-2 [&>tr]:border-cielo [&>tr:last-child]:border-0">{children}</tbody>
    </table>
  </div>
}

function Stats({ items }: { items: [string, ReactNode, string?][] }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{items.map(([label, value, note]) => <div key={label} className="rounded-2xl bg-blanco p-5 shadow-[0_10px_24px_-18px_rgb(63_81_181/.6)]">
    <p className="text-sm font-semibold text-carbon/75">{label}</p>
    <p className="mt-1 text-3xl font-extrabold text-azul tabular-nums">{value}</p>
    {note && <p className="mt-1 text-sm font-semibold text-purpura">{note}</p>}
  </div>)}</div>
}

function Bars({ rows }: { rows: { label: string; values: (number | null)[] }[] }) {
  const colors = ['bg-azul', 'bg-amarillo']
  return <ul className="grid gap-3">{rows.map(r => <li key={r.label} className="grid gap-1 sm:grid-cols-[12rem_1fr] sm:items-center sm:gap-4">
    <span className="font-semibold">{r.label}</span>
    <span className="grid gap-1">{r.values.map((v, i) => <span key={i} className="flex items-center gap-2">
      <span className="h-3 flex-1 overflow-hidden rounded-full bg-cielo"><span className={`block h-full rounded-full ${colors[i]}`} style={{ width: `${v === null ? 0 : v / 5 * 100}%` }} /></span>
      <span className="w-9 text-right text-sm font-bold tabular-nums">{v === null ? '—' : formatGrade(v)}</span>
    </span>)}</span>
  </li>)}</ul>
}
const Legend = ({ items }: { items: string[] }) => <p className="mb-4 flex flex-wrap gap-4 text-sm font-semibold">{items.map((t, i) => <span key={t} className="flex items-center gap-2"><span className={`size-3 rounded-full ${['bg-azul', 'bg-amarillo'][i]}`} />{t}</span>)}</p>

// ——— Comunicación ———

const PanelControl: View = ({ who }) => {
  const unread = useSinLeer()
  const list = useGrades()(who)
  const p2 = promedio(list.map(g => g.p2))
  const total = Object.values(fallas(who)).reduce((n, [a, b]) => n + a + b, 0)
  const due = TASKS.filter(t => t.entrega >= TODAY)
  return <>
    <Stats items={[['Promedio del periodo', p2 === null ? '—' : formatGrade(p2), 'Periodo en curso'], ['Fallas en el año', String(total)], ['Mensajes sin leer', unread === null ? '—' : String(unread)], ['Tareas por entregar', String(due.length)]]} />
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <section className={box}><h2 className="text-lg font-extrabold text-azul">Próximos compromisos</h2>
        <ul className="mt-3 divide-y-2 divide-cielo">{AGENDA.filter(a => a.fecha >= TODAY).slice(0, 5).map((a, i) => <li key={i} className="flex justify-between gap-3 py-2.5"><span><span className="font-semibold">{a.titulo}</span>{a.materia && <span className="block text-sm">{subject(a.materia)?.nombre}</span>}</span><span className="text-sm font-bold whitespace-nowrap text-purpura">{date(a.fecha)}</span></li>)}</ul>
        <Link href="/panel/escolar/agenda-virtual" className="mt-2 inline-flex min-h-11 items-center font-bold text-azul underline">Ver la agenda</Link>
      </section>
      <section className={box}><h2 className="text-lg font-extrabold text-azul">Mis notas por periodo</h2>
        <div className="mt-4"><Legend items={['Periodo 1', 'Periodo 2']} /><Bars rows={list.slice(0, 5).map(g => ({ label: g.subject.nombre, values: [g.p1, g.p2] }))} /></div>
        <Link href="/panel/escolar/notas" className="mt-2 inline-flex min-h-11 items-center font-bold text-azul underline">Ver todas las notas</Link>
      </section>
    </div>
  </>
}

const Agenda: View = () => <ol className="grid gap-3">{AGENDA.map((a, i) => {
  const past = a.fecha < TODAY, today = +a.fecha === +TODAY
  return <li key={i} className={`${box} flex items-center gap-4 py-4 ${past ? 'opacity-60' : ''} ${today ? 'ring-4 ring-amarillo' : ''}`}>
    <span className="grid w-16 shrink-0 place-items-center rounded-2xl bg-azul py-2 text-blanco"><span className="text-2xl font-extrabold">{a.fecha.getDate()}</span><span className="text-xs font-bold uppercase">{date(a.fecha, { month: 'short' })}</span></span>
    <span className="min-w-0 flex-1"><span className="block font-bold">{a.titulo}</span><span className="text-sm">{a.materia ? subject(a.materia)?.nombre : 'Institucional'} · {date(a.fecha, { weekday: 'long' })}</span></span>
    <span className={pill(a.tipo === 'Evaluación' ? 'ok' : 'info')}>{today ? 'Hoy' : a.tipo}</span>
  </li>
})}</ol>

function EnviarTareas({ who }: { who: string }) {
  const account = useAccount()
  const [sent, setSent] = useStored<Record<string, string>>(account.email + ':entregas', {})
  return <ul className="grid gap-4">{TASKS.map(t => {
    const done = delivered(t, who) || sent[t.id]
    const late = t.entrega < TODAY && !done
    return <li key={t.id} className={box}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-sm font-bold text-purpura">{subject(t.materia)?.nombre}</p><h2 className="text-lg font-extrabold text-azul">{t.titulo}</h2></div>
        <span className={pill(done ? 'ok' : late ? 'warn' : 'info')}>{done ? 'Entregada' : late ? 'Vencida' : `Entrega: ${date(t.entrega)}`}</span>
      </div>
      <p className="mt-2">{t.detalle}</p>
      {sent[t.id] && <p className="mt-2 text-sm break-all">Enviaste: {sent[t.id]}</p>}
      {!done && !late && <form onSubmit={e => { e.preventDefault(); setSent({ ...sent, [t.id]: String(new FormData(e.currentTarget).get('enlace')) }) }} className="mt-4 flex flex-wrap items-end gap-3">
        <label className="min-w-60 flex-1 font-semibold">Enlace de tu trabajo<input name="enlace" type="url" required placeholder="https://" className={input} /></label>
        <button className={btn}>Enviar tarea</button>
      </form>}
    </li>
  })}</ul>
}

function ControlLectura({ who }: { who: string }) {
  const account = useAccount()
  const [marked, setMarked] = useStored<string[]>(account.email + ':tareas-leidas', [])
  return <Table caption="Lectura de tareas" head={['Tarea', 'Asignatura', 'Enviada', 'Lectura']}>
    {TASKS.map(t => {
      const read = readers(t).find(r => r.name === who)
      return <tr key={t.id}>
        <th scope="row" className={td + ' text-left font-semibold'}>{t.titulo}</th>
        <td className={td}>{subject(t.materia)?.nombre}</td>
        <td className={td}>{date(t.enviada)}</td>
        <td className={td}>{read ? <span className={pill('ok')}>Leída el {date(read.fecha)}</span> : marked.includes(t.id) ? <span className={pill('ok')}>Leída hoy</span>
          : <button onClick={() => setMarked([...marked, t.id])} className="press min-h-11 rounded-full bg-cielo px-4 font-bold text-carbon hover:bg-amarillo">Marcar como leída</button>}</td>
      </tr>
    })}
  </Table>
}

function Circulares() {
  const account = useAccount()
  const [confirmed, setConfirmed] = useStored<string[]>(account.email + ':circulares', [])
  return <ul className="grid gap-4">{CIRCULARS.map(c => <li key={c.id} className={box}>
    <details>
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
        <span><span className="text-sm font-bold text-purpura">Circular {c.numero} · {date(c.fecha, { day: 'numeric', month: 'long' })} · {c.para}</span><span className="block text-lg font-extrabold text-azul">{c.titulo}</span></span>
        <span className={pill(confirmed.includes(c.id) ? 'ok' : 'info')}>{confirmed.includes(c.id) ? 'Lectura confirmada' : 'Abrir'}</span>
      </summary>
      <p className="mt-3 text-lg">{c.cuerpo}</p>
      {!confirmed.includes(c.id) && <button onClick={() => setConfirmed([...confirmed, c.id])} className={btn + ' mt-4'}>Confirmar lectura</button>}
    </details>
  </li>)}</ul>
}

// ——— Asistencia y horarios ———

const Fallas: View = ({ who }) => {
  const counts = fallas(who)
  const total = Object.values(counts).reduce((n, [a, b]) => n + a + b, 0)
  return <>
    <Stats items={[['Fallas en el año', String(total)], ['Días sin asistir', String(absences(who).length)], ['Sin excusa', String(absences(who).filter(a => !a.excusa).length)]]} />
    <div className="mt-6"><Table caption="Fallas por asignatura" head={['Asignatura', 'Horas semanales', 'Periodo 1', 'Periodo 2', 'Total']}>
      {SUBJECTS.map(s => <tr key={s.id}><th scope="row" className={td + ' text-left font-semibold'}>{s.nombre}</th><td className={td}>{s.ih}</td><td className={td}>{counts[s.id][0]}</td><td className={td}>{counts[s.id][1]}</td><td className={td + ' font-bold'}>{counts[s.id][0] + counts[s.id][1]}</td></tr>)}
    </Table></div>
    <p className="mt-4 text-sm">Cada día sin asistir cuenta una falla en cada clase de ese día, según el horario.</p>
  </>
}

const Inasistencias: View = ({ who }) => <ul className="grid gap-3">{absences(who).map(a => <li key={+a.fecha} className={box + ' flex flex-wrap items-center justify-between gap-3 py-4'}>
  <span><span className="block font-bold capitalize">{date(a.fecha, { weekday: 'long', day: 'numeric', month: 'long' })}</span><span className="text-sm">{a.motivo}</span></span>
  <span className={pill(a.excusa ? 'ok' : 'warn')}>{a.excusa ? 'Excusa recibida' : 'Sin excusa'}</span>
</li>)}</ul>

const Horario: View = () => <Table caption="Horario de clases de 3.° A" head={['Hora', ...DAYS]}>
  {BLOCKS.map((b, i) => <tr key={b}>
    <th scope="row" className={td + ' text-left text-sm font-bold whitespace-nowrap'}>{b}</th>
    {DAYS.map((_, day) => {
      const id = SCHEDULE[day][i]
      return <td key={day} className={td + ' text-sm'}>{id ? <span className={`block rounded-xl px-2 py-1.5 font-semibold ${id === 'tec' ? 'bg-amarillo text-carbon' : 'bg-cielo'}`}>{subject(id)?.nombre ?? EXTRA[id]}</span> : '—'}</td>
    })}
  </tr>)}
</Table>

const HorarioAtencion: View = () => <Table caption="Horario de atención a familias" head={['Docente', 'Asignatura', 'Horario', 'Lugar']}>
  {OFFICE_HOURS.map(([who, what, when, where]) => <tr key={who}><th scope="row" className={td + ' text-left font-semibold'}>{who}</th><td className={td}>{what}</td><td className={td}>{when}</td><td className={td}>{where}</td></tr>)}
</Table>

// ——— Gobierno escolar ———

const Election = (key: string): View => function ElectionView() {
  const e = ELECTIONS[key]
  const total = e.candidatos.reduce((n, c) => n + c.votos, 0)
  const winner = e.candidatos[0]
  return <>
    <section className={box + ' bg-azul text-blanco'}>
      <p className="font-bold text-blanco">{e.cargo} · elegido el {date(e.fecha, { day: 'numeric', month: 'long' })}</p>
      <h2 className="mt-1 text-3xl font-extrabold">{winner.nombre}</h2>
      <p className="text-blanco/80">Grado {winner.grado} · {Math.round(winner.votos / total * 100)} % de los votos</p>
      <p className="mt-3 max-w-prose text-lg">{e.texto}</p>
    </section>
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <section className={box}><h2 className="text-lg font-extrabold text-azul">Avance de sus propuestas</h2>
        <ul className="mt-4 grid gap-4">{winner.propuestas.map(([p, v]) => <li key={p}><p className="flex justify-between gap-3 font-semibold"><span>{p}</span><span className="tabular-nums">{v} %</span></p>
          <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-cielo"><div className="h-full rounded-full bg-amarillo" style={{ width: v + '%' }} /></div></li>)}</ul>
      </section>
      <section className={box}><h2 className="text-lg font-extrabold text-azul">Resultados de la votación</h2>
        <ul className="mt-4 grid gap-4">{e.candidatos.map(c => <li key={c.nombre}><p className="flex justify-between gap-3 font-semibold"><span>{c.nombre}{c.grado && ` (${c.grado})`}</span><span className="tabular-nums">{c.votos}</span></p>
          <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-cielo"><div className={`h-full rounded-full ${c === winner ? 'bg-azul' : 'bg-gris'}`} style={{ width: c.votos / total * 100 + '%' }} /></div></li>)}</ul>
        <p className="mt-4 text-sm">{total} votos en total.</p>
      </section>
    </div>
  </>
}

// ——— Boletines y reportes ———

function Report({ who, period }: { who: string; period: 1 | 2 }) {
  const list = useGrades()(who)
  const counts = fallas(who)
  const nota = (g: Grades) => period === 1 ? g.p1 : g.p2
  const general = promedio(list.map(nota))
  return <article className={box + ' print:p-0 print:shadow-none'}>
    <header className="flex flex-wrap items-center gap-4 border-b-4 border-amarillo pb-4">
      <Logo view="azul" className="h-16 w-auto" />
      <div className="flex-1"><p className="text-xl font-extrabold text-azul">RoboKids Academy</p>
        <p className="font-semibold">{period === 1 ? 'Boletín del primer periodo' : 'Informe parcial del segundo periodo'} · documento simulado</p></div>
      <button onClick={() => print()} className={btn + ' print:hidden'}><Icon name="imprimir" className="size-5" /> Imprimir</button>
    </header>
    <dl className="mt-4 grid gap-2 sm:grid-cols-3">
      <div><dt className="text-sm font-semibold">Estudiante</dt><dd className="font-bold">{who}</dd></div>
      <div><dt className="text-sm font-semibold">Grupo</dt><dd className="font-bold">3.° A · Director: {TEACHER}</dd></div>
      <div><dt className="text-sm font-semibold">Promedio</dt><dd className="font-bold">{general === null ? '—' : `${formatGrade(general)} · ${performance(general)}`}</dd></div>
    </dl>
    <div className="relative mt-5 overflow-x-auto print:overflow-visible"><table className="w-full min-w-[36rem] border-collapse text-left text-sm print:min-w-0">
      <thead><tr className="bg-azul text-blanco print:bg-transparent print:text-carbon"><th className={th}>Asignatura</th><th className={th}>IH</th><th className={th}>Fallas</th><th className={th}>Nota</th><th className={th}>Logro y recomendación</th></tr></thead>
      <tbody>{list.map(g => <tr key={g.subject.id} className="border-b-2 border-cielo align-top">
        <th scope="row" className={td + ' font-semibold'}>{g.subject.nombre}<span className="block text-xs font-normal">{g.subject.docente}</span></th>
        <td className={td}>{g.subject.ih}</td>
        <td className={td}>{counts[g.subject.id]?.[period - 1] ?? 0}</td>
        <td className={td}>{nota(g) === null ? '—' : <><span className="font-extrabold">{formatGrade(nota(g)!)}</span><span className="block text-xs">{performance(nota(g)!)}</span></>}</td>
        <td className={td}>{g.logros[period - 1]} <em>{g.recs[period - 1]}</em>{period === 2 && g.items.some(n => n === null) && <span className="block text-xs">Faltan actividades por calificar.</span>}</td>
      </tr>)}</tbody>
    </table></div>
  </article>
}
const Printable = (period: 1 | 2): View => function PrintView({ who }) { return <Report who={who} period={period} /> }

const Reportes: View = ({ who }) => {
  const list = useGrades()(who)
  return <section className={box}>
    <h2 className="text-lg font-extrabold text-azul">Comparación entre periodos</h2>
    <div className="mt-4"><Legend items={['Periodo 1', 'Periodo 2 (parcial)']} /><Bars rows={list.map(g => ({ label: g.subject.nombre, values: [g.p1, g.p2] }))} /></div>
  </section>
}

const ReportesParciales: View = ({ who }) => {
  const list = [...useGrades()(who)].sort((a, b) => (a.p2 ?? 5) - (b.p2 ?? 5))
  const risk = list.filter(g => g.p2 !== null && g.p2 < 3.5)
  return <>
    <section className={box}>
      <h2 className="text-lg font-extrabold text-azul">{risk.length ? `Asignaturas por reforzar (${risk.length})` : 'Vas bien en todas las asignaturas'}</h2>
      <p className="mt-1">{risk.length ? 'Tienen un promedio parcial por debajo de 3,5. Aún queda la evaluación final para mejorar.' : 'Ninguna asignatura tiene promedio parcial por debajo de 3,5.'}</p>
      {risk.length > 0 && <ul className="mt-3 grid gap-2">{risk.map(g => <li key={g.subject.id} className="flex justify-between gap-3"><span className="font-semibold">{g.subject.nombre}</span><Nota nota={g.p2} className="mr-0" /></li>)}</ul>}
    </section>
    <div className="mt-6"><Table caption="Avance del periodo" head={['Asignatura', 'Notas registradas', 'Promedio parcial', 'Desempeño']}>
      {list.map(g => <tr key={g.subject.id}><th scope="row" className={td + ' text-left font-semibold'}>{g.subject.nombre}</th><td className={td}>{g.items.filter(n => n !== null).length} de {g.items.length}</td><td className={td}><Nota nota={g.p2} /></td><td className={td}>{g.p2 === null ? '—' : performance(g.p2)}</td></tr>)}
    </Table></div>
  </>
}

const STUDENT_VIEWS: Record<string, View> = {
  'panel-de-control': PanelControl, 'agenda-virtual': Agenda,
  'enviar-tareas': EnviarTareas, 'control-lectura-tareas': ControlLectura, circulares: Circulares,
  fallas: Fallas, inasistencias: Inasistencias, 'horario-estudiante': Horario, 'horario-atencion': HorarioAtencion,
  personero: Election('personero'), procurador: Election('procurador'), contralor: Election('contralor'),
  'imprimir-boletines': Printable(1), 'imprimir-parciales': Printable(2), reportes: Reportes, 'reportes-parciales': ReportesParciales,
}

// ——— Vistas del profesor: su asignatura en sus grupos y la dirección de grupo de 3.° A ———

function StudentPicker({ children }: { children: (who: string) => ReactNode }) {
  const [who, setWho] = useState(CLASS[0])
  return <>
    <label className="mb-6 block max-w-sm font-semibold print:hidden">Estudiante de 3.° A
      <select value={who} onChange={e => setWho(e.target.value)} className={input}>{CLASS.map(n => <option key={n}>{n}</option>)}</select>
    </label>
    {children(who)}
  </>
}

const TeacherPanel: View = () => {
  const unread = useSinLeer()
  const grades = useGrades()
  const all = Object.values(GROUPS).flat()
  const general = (n: string) => promedio(grades(n).map(g => g.p2))
  const risk = CLASS.filter(n => (general(n) ?? 5) < 3.5)
  return <>
    <Stats items={[['Grupos', String(Object.keys(GROUPS).length)], ['Estudiantes', String(all.length)], ['Mensajes sin leer', unread === null ? '—' : String(unread)], ['En riesgo en 3.° A', String(risk.length), 'Promedio general menor a 3,5']]} />
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <section className={box}><h2 className="text-lg font-extrabold text-azul">Mis clases de la semana</h2>
        <ul className="mt-3 divide-y-2 divide-cielo">{TEACHER_SCHEDULE.map(([day, block, what, group]) => <li key={day + '-' + block} className="flex justify-between gap-3 py-2.5"><span><span className="font-semibold">{what}</span><span className="block text-sm">{group}</span></span><span className="text-sm font-bold text-purpura">{DAYS[day]}, {BLOCKS[block].split(' – ')[0]}</span></li>)}</ul>
      </section>
      <section className={box}><h2 className="text-lg font-extrabold text-azul">Estudiantes por acompañar en 3.° A</h2>
        {risk.length === 0 ? <p className="mt-3">Nadie está por debajo de 3,5.</p> : <ul className="mt-3 divide-y-2 divide-cielo">{risk.map(n => <li key={n} className="flex justify-between gap-3 py-2.5"><span className="font-semibold">{n}</span><Nota nota={general(n)} className="mr-0" /></li>)}</ul>}
        <Link href="/panel/escolar/reportes-parciales" className="mt-2 inline-flex min-h-11 items-center font-bold text-azul underline">Ver el reporte parcial</Link>
      </section>
    </div>
  </>
}

function TeacherTareas() {
  const account = useAccount()
  const [mine, setMine] = useStored<{ titulo: string; grupo: string; entrega: string; detalle: string }[]>(account.email + ':tareas', [])
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const f = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    setMine([{ titulo: f.titulo, grupo: f.grupo, entrega: f.entrega, detalle: f.detalle }, ...mine])
    event.currentTarget.reset()
  }
  const sent = [...mine.map(t => ({ ...t, nueva: true })), ...TASKS.filter(t => t.materia === 'tec').map(t => ({ titulo: t.titulo, grupo: 'Robótica 3.° A', entrega: date(t.entrega), detalle: t.detalle, nueva: false }))]
  return <div className="grid gap-6 lg:grid-cols-[24rem_1fr]">
    <form onSubmit={submit} className={box + ' grid content-start gap-4'}>
      <h2 className="text-lg font-extrabold text-azul">Nueva tarea</h2>
      <label className="font-semibold">Grupo<select name="grupo" className={input}>{Object.keys(GROUPS).map(g => <option key={g}>{g}</option>)}</select></label>
      <label className="font-semibold">Título<input name="titulo" required maxLength={120} className={input} /></label>
      <label className="font-semibold">Instrucciones<textarea name="detalle" required rows={3} className={input + ' py-2'} /></label>
      <label className="font-semibold">Fecha de entrega<input name="entrega" type="date" required className={input} /></label>
      <button className={btn + ' justify-self-start'}>Enviar tarea</button>
    </form>
    <ul className="grid content-start gap-4">{sent.map((t, i) => <li key={i} className={box}>
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-extrabold text-azul">{t.titulo}</h2><span className={pill(t.nueva ? 'ok' : 'info')}>{t.nueva ? 'Enviada ahora (simulada)' : `Entrega: ${t.entrega}`}</span></div>
      <p className="text-sm font-semibold">{t.grupo}</p><p className="mt-2">{t.detalle}</p>
    </li>)}</ul>
  </div>
}

const TeacherLectura: View = () => <ul className="grid gap-4">{TASKS.map(t => {
  const read = readers(t)
  const missing = CLASS.filter(n => !read.some(r => r.name === n))
  return <li key={t.id} className={box}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm font-bold text-purpura">{subject(t.materia)?.nombre} · enviada el {date(t.enviada)}</p><h2 className="text-lg font-extrabold text-azul">{t.titulo}</h2></div>
      <span className="text-2xl font-extrabold text-azul tabular-nums">{read.length}/{CLASS.length}</span>
    </div>
    <div className="mt-3 h-3 overflow-hidden rounded-full bg-cielo"><div className="h-full rounded-full bg-amarillo" style={{ width: read.length / CLASS.length * 100 + '%' }} /></div>
    <p className="mt-3 text-sm">{missing.length ? <><strong>Sin leer:</strong> {missing.join(', ')}</> : 'Todo el grupo la leyó.'}</p>
  </li>
})}</ul>

function TeacherFallas() {
  const account = useAccount()
  const [today, setToday] = useStored<string[]>(account.email + ':fallas-hoy', [])
  const [saved, setSaved] = useState(false)
  return <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
    <form onSubmit={e => { e.preventDefault(); setSaved(true) }} className={box + ' grid content-start gap-2'}>
      <h2 className="text-lg font-extrabold text-azul">Fallas de hoy en 3.° A</h2>
      <p className="text-sm">{date(TODAY, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      {CLASS.map(n => <label key={n} className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={today.includes(n)} onChange={e => { setSaved(false); setToday(e.target.checked ? [...today, n] : today.filter(x => x !== n)) }} className="size-5 accent-purpura" />{n}</label>)}
      <button className={btn + ' mt-2 justify-self-start'}>Registrar fallas</button>
      <p role="status" className="font-semibold empty:hidden">{saved ? `${today.length} falla${today.length === 1 ? '' : 's'} registrada${today.length === 1 ? '' : 's'} (simulado).` : ''}</p>
    </form>
    <Table caption="Fallas acumuladas de 3.° A" head={['Estudiante', 'Periodo 1', 'Periodo 2', 'Días sin asistir', 'Sin excusa']}>
      {CLASS.map(n => { const c = Object.values(fallas(n)); const a = absences(n); return <tr key={n}><th scope="row" className={td + ' text-left font-semibold'}>{n}</th>
        <td className={td}>{c.reduce((s, [x]) => s + x, 0)}</td><td className={td}>{c.reduce((s, [, y]) => s + y, 0)}</td><td className={td}>{a.length}</td>
        <td className={td}>{a.filter(x => !x.excusa).length ? <span className={pill('warn')}>{a.filter(x => !x.excusa).length}</span> : 0}</td></tr> })}
    </Table>
  </div>
}

const TeacherInasistencias: View = () => <ul className="grid gap-4 md:grid-cols-2">{CLASS.map(n => <li key={n} className={box}>
  <h2 className="font-extrabold text-azul">{n}</h2>
  <ul className="mt-2 grid gap-1 text-sm">{absences(n).map(a => <li key={+a.fecha} className="flex justify-between gap-3"><span>{date(a.fecha, { day: 'numeric', month: 'long' })} · {a.motivo}</span><span className={pill(a.excusa ? 'ok' : 'warn')}>{a.excusa ? 'Con excusa' : 'Sin excusa'}</span></li>)}</ul>
</li>)}</ul>

const TeacherHorario: View = () => <Table caption="Mi horario" head={['Hora', ...DAYS]}>
  {BLOCKS.map((b, i) => <tr key={b}>
    <th scope="row" className={td + ' text-left text-sm font-bold whitespace-nowrap'}>{b}</th>
    {DAYS.map((_, day) => { const c = TEACHER_SCHEDULE.find(([d, k]) => d === day && k === i)
      return <td key={day} className={td + ' text-sm'}>{c ? <span className="block rounded-xl bg-amarillo px-2 py-1.5 text-carbon"><span className="block font-bold">{c[2]}</span>{c[3]} · {c[4]}</span> : '—'}</td> })}
  </tr>)}
</Table>

const TeacherReportes: View = () => {
  const grades = useGrades()
  const porAsignatura = grades(CLASS[0]).map((g, i) => ({ label: g.subject.nombre, values: [promedio(CLASS.map(n => grades(n)[i]?.p1)), promedio(CLASS.map(n => grades(n)[i]?.p2))] }))
  return <section className={box}>
    <h2 className="text-lg font-extrabold text-azul">Promedios de 3.° A por asignatura</h2>
    <div className="mt-4"><Legend items={['Periodo 1', 'Periodo en curso']} /><Bars rows={porAsignatura} /></div>
  </section>
}

const TeacherReportesParciales: View = () => { const grades = useGrades(); return <Table caption="Asignaturas por reforzar en 3.° A" head={['Estudiante', 'Promedio parcial', 'Asignaturas por debajo de 3,5']}>
  {CLASS.map(n => { const list = grades(n); const low = list.filter(g => g.p2 !== null && g.p2 < 3.5)
    return <tr key={n}><th scope="row" className={td + ' text-left font-semibold'}>{n}</th><td className={td}><Nota nota={promedio(list.map(g => g.p2))} /></td>
      <td className={td + ' text-sm'}>{low.length ? low.map(g => g.subject.nombre).join(', ') : <span className={pill('ok')}>Ninguna</span>}</td></tr> })}
</Table> }

const TEACHER_VIEWS: Record<string, View> = {
  'panel-de-control': TeacherPanel,
  'enviar-tareas': TeacherTareas, 'control-lectura-tareas': TeacherLectura,
  fallas: TeacherFallas, inasistencias: TeacherInasistencias, 'horario-estudiante': TeacherHorario,
  'imprimir-boletines': () => <StudentPicker>{who => <Report who={who} period={1} />}</StudentPicker>,
  'imprimir-parciales': () => <StudentPicker>{who => <Report who={who} period={2} />}</StudentPicker>,
  reportes: TeacherReportes, 'reportes-parciales': TeacherReportesParciales,
}
