'use client'

import Link from 'next/link'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { GradeChip, formatGrade, performance } from '@/components/Grade'
import { Icon } from '@/components/Icon'
import { useAccount } from '../account'
import {
  ACHIEVEMENTS, AGENDA, BLOCKS, CIRCULARS, CLASS, DAYS, ELECTIONS, EXTRA, GROUPS, OFFICE_HOURS, P2_ITEMS, PLAN, SCHEDULE, STUDENT_MESSAGES, SUBJECTS,
  TASKS, TEACHER, TEACHER_MESSAGES, TEACHER_SCHEDULE, TODAY, absences, avg, date, delivered, fallas, grades, isDemo, readers, recommendation, subject,
  type Message,
} from './simulacion'

const box = 'rounded-3xl bg-blanco p-6 shadow-[0_18px_40px_-24px_rgb(1_39_104/.5)]'
const th = 'px-3 py-3 text-left text-sm font-bold'
const td = 'px-3 py-3'
const input = 'mt-1.5 block min-h-12 w-full rounded-xl border-2 border-carbon/40 bg-blanco px-4 font-normal'
const btn = 'press inline-flex min-h-12 items-center gap-2 rounded-full bg-azul px-6 font-bold text-blanco hover:bg-marino'
const pill = (tone: 'ok' | 'warn' | 'info') => `inline-block rounded-full px-3 py-0.5 text-sm font-bold ${tone === 'ok' ? 'bg-amarillo text-azul' : tone === 'warn' ? 'bg-rojo text-blanco' : 'bg-cielo text-azul'}`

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
    <div className="mt-6">{View ? <View who={account.nombre} /> : fallback}</div>
  </>
}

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
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{items.map(([label, value, note]) => <div key={label} className="rounded-2xl bg-blanco p-5 shadow-[0_10px_24px_-18px_rgb(1_39_104/.6)]">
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

// ——— Académico ———

const Logros: View = ({ who }) => {
  const list = grades(who)
  return <div className="grid gap-4 md:grid-cols-2">{list.map(g => <section key={g.subject.id} className={box}>
    <h2 className="text-lg font-extrabold text-azul">{g.subject.nombre}</h2>
    <p className="text-sm text-carbon/75">{g.subject.docente}</p>
    <ul className="mt-3 grid gap-3">
      <li><p className="text-sm font-bold text-purpura">Primer periodo · {performance(g.p1)}</p><p>{ACHIEVEMENTS[g.subject.id][0]}</p></li>
      <li><p className="text-sm font-bold text-purpura">Segundo periodo · en curso ({performance(g.p2).toLowerCase()})</p><p>{ACHIEVEMENTS[g.subject.id][1]}</p></li>
    </ul>
  </section>)}</div>
}

const Notas: View = ({ who }) => {
  const list = grades(who)
  const p1 = avg(list.map(g => g.p1))!, p2 = avg(list.map(g => g.p2))!
  return <>
    <Stats items={[['Promedio primer periodo', formatGrade(p1), performance(p1)], ['Promedio segundo periodo', formatGrade(p2), 'Parcial, falta la evaluación final'], ['Asignaturas', String(list.length)], ['Con desempeño bajo', String(list.filter(g => g.p2 < 3).length)]]} />
    <div className="mt-6"><Table caption="Notas por asignatura" head={['Asignatura', 'Docente', 'Periodo 1', 'Periodo 2 (parcial)', 'Acumulado']}>
      {list.map(g => <tr key={g.subject.id}>
        <th scope="row" className={td + ' text-left font-semibold'}>{g.subject.nombre}</th>
        <td className={td + ' text-sm'}>{g.subject.docente}</td>
        <td className={td}><GradeChip nota={g.p1} /></td>
        <td className={td}><GradeChip nota={g.p2} /></td>
        <td className={td}><GradeChip nota={avg([g.p1, g.p2])!} /></td>
      </tr>)}
    </Table></div>
    <p className="mt-4 text-sm">Las notas de las actividades de los kits están en <Link href="/panel/notas" className="font-bold text-azul underline">IA y Mecatrónica → Notas</Link>.</p>
  </>
}

const NotasParciales: View = ({ who }) => <div className="grid gap-4 md:grid-cols-2">{grades(who).map(g => <section key={g.subject.id} className={box}>
  <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-extrabold text-azul">{g.subject.nombre}</h2><GradeChip nota={g.p2} className="mr-0" /></div>
  <ul className="mt-3 divide-y-2 divide-cielo">{P2_ITEMS.map((item, i) => <li key={item} className="flex items-center justify-between py-2">
    <span>{item}</span>{g.items[i] === null ? <span className={pill('info')}>15 al 18 de junio</span> : <GradeChip nota={g.items[i]!} className="mr-0" />}
  </li>)}</ul>
</section>)}</div>

const Recomendaciones = (period: 1 | 2): View => function Recs({ who }) {
  return <ul className="grid gap-4 md:grid-cols-2">{grades(who).map(g => {
    const nota = period === 1 ? g.p1 : g.p2
    return <li key={g.subject.id} className={box}>
      <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-extrabold text-azul">{g.subject.nombre}</h2><GradeChip nota={nota} className="mr-0" /></div>
      <p className="mt-2">{recommendation(who, g.subject.id, nota, period)}</p>
      <p className="mt-2 text-sm text-carbon/75">{g.subject.docente}</p>
    </li>
  })}</ul>
}

// ——— Comunicación ———

const PanelControl: View = ({ who }) => {
  const account = useAccount()
  const [read] = useStored<string[]>(account.email + ':leidos', [])
  const list = grades(who)
  const total = Object.values(fallas(who)).reduce((n, [a, b]) => n + a + b, 0)
  const unread = STUDENT_MESSAGES.filter(m => !read.includes(m.id)).length
  const due = TASKS.filter(t => t.entrega >= TODAY)
  return <>
    <Stats items={[['Promedio del periodo', formatGrade(avg(list.map(g => g.p2))!), 'Segundo periodo, parcial'], ['Fallas en el año', String(total)], ['Mensajes sin leer', String(unread)], ['Tareas por entregar', String(due.length)]]} />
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

function Inbox({ messages }: { messages: Message[] }) {
  const account = useAccount()
  const [read, setRead] = useStored<string[]>(account.email + ':leidos', [])
  const [replies, setReplies] = useStored<Record<string, string>>(account.email + ':respuestas', {})
  const [open, setOpen] = useState<string | null>(null)
  const current = messages.find(m => m.id === open)
  function choose(m: Message) {
    setOpen(m.id)
    if (!read.includes(m.id)) setRead([...read, m.id])
  }
  function reply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setReplies({ ...replies, [current!.id]: String(new FormData(event.currentTarget).get('respuesta')) })
  }
  return <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
    <ul className={box + ' min-w-0 p-2'}>{messages.map(m => <li key={m.id}>
      <button onClick={() => choose(m)} aria-current={m.id === open || undefined} className={`press w-full rounded-2xl p-3 text-left ${m.id === open ? 'bg-cielo' : 'hover:bg-cielo/60'}`}>
        <span className="flex items-center justify-between gap-2"><span className={`truncate ${read.includes(m.id) ? 'font-semibold' : 'font-extrabold text-azul'}`}>{!read.includes(m.id) && <span className="mr-2 inline-block size-2.5 rounded-full bg-purpura" aria-label="Sin leer" />}{m.de}</span><span className="shrink-0 text-xs">{date(m.fecha)}</span></span>
        <span className="block truncate text-sm">{m.asunto}</span>
      </button>
    </li>)}</ul>
    <section className={box + ' min-w-0 break-words'} aria-live="polite">{current ? <>
      <p className="text-sm font-bold text-purpura">{current.rol} · {date(current.fecha, { day: 'numeric', month: 'long' })}</p>
      <h2 className="mt-1 text-2xl font-extrabold text-azul">{current.asunto}</h2>
      <p className="font-semibold">De: {current.de}</p>
      <p className="mt-4 text-lg leading-relaxed">{current.cuerpo}</p>
      {replies[current.id] ? <p className="mt-6 rounded-2xl bg-cielo p-4"><strong>Tu respuesta (simulada):</strong> {replies[current.id]}</p>
        : <form onSubmit={reply} className="mt-6 grid gap-3"><label className="font-semibold">Responder<textarea name="respuesta" required rows={3} maxLength={1000} className={input + ' py-2'} /></label><button className={btn + ' justify-self-start'}>Enviar respuesta</button></form>}
    </> : <p className="text-lg">Elige un mensaje para leerlo. Tienes {messages.filter(m => !read.includes(m.id)).length} sin leer.</p>}</section>
  </div>
}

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
          : <button onClick={() => setMarked([...marked, t.id])} className="press min-h-11 rounded-full bg-cielo px-4 font-bold text-azul hover:bg-amarillo">Marcar como leída</button>}</td>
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
      return <td key={day} className={td + ' text-sm'}>{id ? <span className={`block rounded-xl px-2 py-1.5 font-semibold ${id === 'tec' ? 'bg-amarillo text-azul' : 'bg-cielo'}`}>{subject(id)?.nombre ?? EXTRA[id]}</span> : '—'}</td>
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
      <p className="font-bold text-amarillo">{e.cargo} · elegido el {date(e.fecha, { day: 'numeric', month: 'long' })}</p>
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
  const list = grades(who)
  const counts = fallas(who)
  const nota = (g: (typeof list)[number]) => period === 1 ? g.p1 : g.p2
  const general = avg(list.map(nota))!
  return <article className={box + ' print:p-0 print:shadow-none'}>
    <header className="flex flex-wrap items-center gap-4 border-b-4 border-amarillo pb-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/cea-escudo.png" alt="" className="h-16 w-auto" />
      <div className="flex-1"><p className="text-xl font-extrabold text-azul">CEA School · Empresarial de los Andes</p>
        <p className="font-semibold">{period === 1 ? 'Boletín del primer periodo' : 'Informe parcial del segundo periodo'} · documento simulado</p></div>
      <button onClick={() => print()} className={btn + ' print:hidden'}><Icon name="imprimir" className="size-5" /> Imprimir</button>
    </header>
    <dl className="mt-4 grid gap-2 sm:grid-cols-3">
      <div><dt className="text-sm font-semibold">Estudiante</dt><dd className="font-bold">{who}</dd></div>
      <div><dt className="text-sm font-semibold">Grupo</dt><dd className="font-bold">3.° A · Director: {TEACHER}</dd></div>
      <div><dt className="text-sm font-semibold">Promedio</dt><dd className="font-bold">{formatGrade(general)} · {performance(general)}</dd></div>
    </dl>
    <div className="relative mt-5 overflow-x-auto print:overflow-visible"><table className="w-full min-w-[36rem] border-collapse text-left text-sm print:min-w-0">
      <thead><tr className="bg-azul text-blanco print:bg-transparent print:text-carbon"><th className={th}>Asignatura</th><th className={th}>IH</th><th className={th}>Fallas</th><th className={th}>Nota</th><th className={th}>Logro y recomendación</th></tr></thead>
      <tbody>{list.map(g => <tr key={g.subject.id} className="border-b-2 border-cielo align-top">
        <th scope="row" className={td + ' font-semibold'}>{g.subject.nombre}<span className="block text-xs font-normal">{g.subject.docente}</span></th>
        <td className={td}>{g.subject.ih}</td>
        <td className={td}>{counts[g.subject.id][period - 1]}</td>
        <td className={td}><span className="font-extrabold">{formatGrade(nota(g))}</span><span className="block text-xs">{performance(nota(g))}</span></td>
        <td className={td}>{ACHIEVEMENTS[g.subject.id][period - 1]} <em>{recommendation(who, g.subject.id, nota(g), period)}</em>{period === 2 && <span className="block text-xs">Falta la evaluación final.</span>}</td>
      </tr>)}</tbody>
    </table></div>
  </article>
}
const Printable = (period: 1 | 2): View => function PrintView({ who }) { return <Report who={who} period={period} /> }

const Reportes: View = ({ who }) => {
  const list = grades(who)
  return <section className={box}>
    <h2 className="text-lg font-extrabold text-azul">Comparación entre periodos</h2>
    <div className="mt-4"><Legend items={['Periodo 1', 'Periodo 2 (parcial)']} /><Bars rows={list.map(g => ({ label: g.subject.nombre, values: [g.p1, g.p2] }))} /></div>
  </section>
}

const ReportesParciales: View = ({ who }) => {
  const list = grades(who).sort((a, b) => a.p2 - b.p2)
  const risk = list.filter(g => g.p2 < 3.5)
  return <>
    <section className={box}>
      <h2 className="text-lg font-extrabold text-azul">{risk.length ? `Asignaturas por reforzar (${risk.length})` : 'Vas bien en todas las asignaturas'}</h2>
      <p className="mt-1">{risk.length ? 'Tienen un promedio parcial por debajo de 3,5. Aún queda la evaluación final para mejorar.' : 'Ninguna asignatura tiene promedio parcial por debajo de 3,5.'}</p>
      {risk.length > 0 && <ul className="mt-3 grid gap-2">{risk.map(g => <li key={g.subject.id} className="flex justify-between gap-3"><span className="font-semibold">{g.subject.nombre}</span><GradeChip nota={g.p2} className="mr-0" /></li>)}</ul>}
    </section>
    <div className="mt-6"><Table caption="Avance del periodo" head={['Asignatura', 'Notas registradas', 'Promedio parcial', 'Desempeño']}>
      {list.map(g => <tr key={g.subject.id}><th scope="row" className={td + ' text-left font-semibold'}>{g.subject.nombre}</th><td className={td}>{g.items.filter(n => n !== null).length} de {P2_ITEMS.length}</td><td className={td}><GradeChip nota={g.p2} /></td><td className={td}>{performance(g.p2)}</td></tr>)}
    </Table></div>
  </>
}

function Plan({ initial = 'mat' }: { initial?: string }) {
  const [current, setCurrent] = useState(initial)
  return <>
    <div role="tablist" aria-label="Asignaturas" className="flex flex-wrap gap-2">{SUBJECTS.map(s => <button key={s.id} role="tab" aria-selected={s.id === current} onClick={() => setCurrent(s.id)}
      className={`press min-h-11 rounded-full px-4 text-sm font-bold ${s.id === current ? 'bg-azul text-blanco' : 'bg-blanco text-azul hover:bg-amarillo'}`}>{s.nombre}</button>)}</div>
    <ol className={box + ' mt-6 grid gap-4'}>{PLAN[current].map(([when, what], i) => <li key={i} className="flex gap-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-amarillo font-extrabold text-azul">{i + 1}</span>
      <span><span className="block text-sm font-bold text-purpura">{when}</span><span className="text-lg font-semibold">{what}</span></span>
    </li>)}</ol>
    <p className="mt-4 text-sm">Plan del segundo periodo (10 semanas).</p>
  </>
}

function CambiarClave() {
  const [message, setMessage] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    setMessage(f.get('nueva') !== f.get('repite') ? 'Las dos claves nuevas no coinciden.' : 'Listo. En la cuenta de demostración la clave no se cambia de verdad.')
  }
  return <form onSubmit={submit} className={box + ' grid max-w-lg gap-4'}>
    <label className="font-semibold">Clave actual<input name="actual" type="password" required autoComplete="current-password" className={input} /></label>
    <label className="font-semibold">Clave nueva<input name="nueva" type="password" required minLength={8} autoComplete="new-password" className={input} /></label>
    <label className="font-semibold">Repite la clave nueva<input name="repite" type="password" required minLength={8} autoComplete="new-password" className={input} /></label>
    <button className={btn + ' justify-self-start'}>Cambiar clave</button>
    <p role="status" className="font-semibold empty:hidden">{message}</p>
  </form>
}

const STUDENT_VIEWS: Record<string, View> = {
  logros: Logros, notas: Notas, 'notas-parciales': NotasParciales,
  'recomendaciones-boletin': Recomendaciones(1), 'recomendaciones-parciales': Recomendaciones(2),
  'plan-actividad-academica': () => <Plan />,
  'panel-de-control': PanelControl, 'agenda-virtual': Agenda, 'bandeja-de-entrada': () => <Inbox messages={STUDENT_MESSAGES} />,
  'enviar-tareas': EnviarTareas, 'control-lectura-tareas': ControlLectura, circulares: Circulares,
  fallas: Fallas, inasistencias: Inasistencias, 'horario-estudiante': Horario, 'horario-atencion': HorarioAtencion,
  personero: Election('personero'), procurador: Election('procurador'), contralor: Election('contralor'),
  'imprimir-boletines': Printable(1), 'imprimir-parciales': Printable(2), reportes: Reportes, 'reportes-parciales': ReportesParciales,
  'cambiar-clave': CambiarClave,
}

// ——— Vistas del profesor: su asignatura en sus grupos y la dirección de grupo de 3.° A ———

const TEC = 'tec'
const tecGrades = (name: string) => grades(name).find(g => g.subject.id === TEC)!

function GroupTabs({ children }: { children: (group: string, names: string[]) => ReactNode }) {
  const names = Object.keys(GROUPS)
  const [current, setCurrent] = useState(names[0])
  return <>
    <div role="tablist" aria-label="Grupos" className="mb-6 flex flex-wrap gap-2">{names.map(g => <button key={g} role="tab" aria-selected={g === current} onClick={() => setCurrent(g)}
      className={`press min-h-11 rounded-full px-5 font-bold ${g === current ? 'bg-azul text-blanco' : 'bg-blanco text-azul hover:bg-amarillo'}`}>{g}</button>)}</div>
    {children(current, GROUPS[current])}
  </>
}

function StudentPicker({ children }: { children: (who: string) => ReactNode }) {
  const [who, setWho] = useState(CLASS[0])
  return <>
    <label className="mb-6 block max-w-sm font-semibold print:hidden">Estudiante de 3.° A
      <select value={who} onChange={e => setWho(e.target.value)} className={input}>{CLASS.map(n => <option key={n}>{n}</option>)}</select>
    </label>
    {children(who)}
  </>
}

const TeacherNotas: View = () => <>
  <GroupTabs>{(group, names) => {
    const rows = names.map(n => ({ n, g: tecGrades(n) }))
    return <>
      <Stats items={[['Promedio periodo 1', formatGrade(avg(rows.map(r => r.g.p1))!)], ['Promedio periodo 2', formatGrade(avg(rows.map(r => r.g.p2))!), 'Parcial'], ['Estudiantes', String(names.length)], ['Por debajo de 3,5', String(rows.filter(r => r.g.p2 < 3.5).length)]]} />
      <div className="mt-6"><Table caption={`Tecnología e Informática, ${group}`} head={['Estudiante', 'Periodo 1', 'Periodo 2 (parcial)', 'Acumulado', 'Desempeño']}>
        {rows.map(({ n, g }) => <tr key={n}><th scope="row" className={td + ' text-left font-semibold'}>{n}</th><td className={td}><GradeChip nota={g.p1} /></td><td className={td}><GradeChip nota={g.p2} /></td><td className={td}><GradeChip nota={avg([g.p1, g.p2])!} /></td><td className={td}>{performance(avg([g.p1, g.p2])!)}</td></tr>)}
      </Table></div>
    </>
  }}</GroupTabs>
  <p className="mt-4 text-sm">Las notas de las actividades de los kits están en <Link href="/panel/notas" className="font-bold text-azul underline">IA y Mecatrónica → Notas</Link>.</p>
</>

const TeacherParciales: View = () => <GroupTabs>{(group, names) => <Table caption={`Notas parciales, ${group}`} head={['Estudiante', ...P2_ITEMS, 'Parcial']}>
  {names.map(n => { const g = tecGrades(n); return <tr key={n}><th scope="row" className={td + ' text-left font-semibold'}>{n}</th>
    {g.items.map((v, i) => <td key={i} className={td}>{v === null ? <span className="text-sm text-carbon/60">Pendiente</span> : <GradeChip nota={v} />}</td>)}<td className={td}><GradeChip nota={g.p2} /></td></tr> })}
</Table>}</GroupTabs>

const TeacherLogros: View = () => <GroupTabs>{(_, names) => <div className="grid gap-4 md:grid-cols-2">{([1, 2] as const).map(p => {
  const levels = ['Superior', 'Alto', 'Básico', 'Bajo'].map(l => [l, names.filter(n => performance(p === 1 ? tecGrades(n).p1 : tecGrades(n).p2) === l).length] as const)
  return <section key={p} className={box}>
    <p className="text-sm font-bold text-purpura">{p === 1 ? 'Primer periodo' : 'Segundo periodo, en curso'}</p>
    <h2 className="mt-1 text-lg font-extrabold text-azul">{ACHIEVEMENTS[TEC][p - 1]}</h2>
    <ul className="mt-4 grid gap-2">{levels.map(([l, c]) => <li key={l} className="flex items-center gap-3"><span className="w-20 text-sm font-semibold">{l}</span><span className="h-3 flex-1 overflow-hidden rounded-full bg-cielo"><span className="block h-full rounded-full bg-azul" style={{ width: c / names.length * 100 + '%' }} /></span><span className="w-6 text-right font-bold tabular-nums">{c}</span></li>)}</ul>
  </section>
})}</div>}</GroupTabs>

const TeacherRecs = (period: 1 | 2): View => function Recs() {
  return <GroupTabs>{(_, names) => <ul className="grid gap-4 md:grid-cols-2">{names.map(n => {
    const nota = period === 1 ? tecGrades(n).p1 : tecGrades(n).p2
    return <li key={n} className={box}><div className="flex items-center justify-between gap-3"><h2 className="font-extrabold text-azul">{n}</h2><GradeChip nota={nota} className="mr-0" /></div><p className="mt-2">{recommendation(n, TEC, nota, period)}</p></li>
  })}</ul>}</GroupTabs>
}

const TeacherPanel: View = () => {
  const account = useAccount()
  const [read] = useStored<string[]>(account.email + ':leidos', [])
  const all = Object.values(GROUPS).flat()
  const risk = CLASS.filter(n => avg(grades(n).map(g => g.p2))! < 3.5)
  return <>
    <Stats items={[['Grupos', String(Object.keys(GROUPS).length)], ['Estudiantes', String(all.length)], ['Mensajes sin leer', String(TEACHER_MESSAGES.filter(m => !read.includes(m.id)).length)], ['En riesgo en 3.° A', String(risk.length), 'Promedio general menor a 3,5']]} />
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <section className={box}><h2 className="text-lg font-extrabold text-azul">Mis clases de la semana</h2>
        <ul className="mt-3 divide-y-2 divide-cielo">{TEACHER_SCHEDULE.map(([day, block, what, group]) => <li key={day + '-' + block} className="flex justify-between gap-3 py-2.5"><span><span className="font-semibold">{what}</span><span className="block text-sm">{group}</span></span><span className="text-sm font-bold text-purpura">{DAYS[day]}, {BLOCKS[block].split(' – ')[0]}</span></li>)}</ul>
      </section>
      <section className={box}><h2 className="text-lg font-extrabold text-azul">Estudiantes por acompañar en 3.° A</h2>
        {risk.length === 0 ? <p className="mt-3">Nadie está por debajo de 3,5.</p> : <ul className="mt-3 divide-y-2 divide-cielo">{risk.map(n => <li key={n} className="flex justify-between gap-3 py-2.5"><span className="font-semibold">{n}</span><GradeChip nota={avg(grades(n).map(g => g.p2))!} className="mr-0" /></li>)}</ul>}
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
  const sent = [...mine.map(t => ({ ...t, nueva: true })), ...TASKS.filter(t => t.materia === TEC).map(t => ({ titulo: t.titulo, grupo: 'Robótica 3.° A', entrega: date(t.entrega), detalle: t.detalle, nueva: false }))]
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
      return <td key={day} className={td + ' text-sm'}>{c ? <span className="block rounded-xl bg-amarillo px-2 py-1.5 text-azul"><span className="block font-bold">{c[2]}</span>{c[3]} · {c[4]}</span> : '—'}</td> })}
  </tr>)}
</Table>

const TeacherReportes: View = () => <section className={box}>
  <h2 className="text-lg font-extrabold text-azul">Promedios de 3.° A por asignatura</h2>
  <div className="mt-4"><Legend items={['Periodo 1', 'Periodo 2 (parcial)']} />
    <Bars rows={SUBJECTS.map(s => ({ label: s.nombre, values: [avg(CLASS.map(n => grades(n).find(g => g.subject.id === s.id)!.p1)), avg(CLASS.map(n => grades(n).find(g => g.subject.id === s.id)!.p2))] }))} />
  </div>
</section>

const TeacherReportesParciales: View = () => <Table caption="Asignaturas por reforzar en 3.° A" head={['Estudiante', 'Promedio parcial', 'Asignaturas por debajo de 3,5']}>
  {CLASS.map(n => { const list = grades(n); const low = list.filter(g => g.p2 < 3.5)
    return <tr key={n}><th scope="row" className={td + ' text-left font-semibold'}>{n}</th><td className={td}><GradeChip nota={avg(list.map(g => g.p2))!} /></td>
      <td className={td + ' text-sm'}>{low.length ? low.map(g => g.subject.nombre).join(', ') : <span className={pill('ok')}>Ninguna</span>}</td></tr> })}
</Table>

const TEACHER_VIEWS: Record<string, View> = {
  logros: TeacherLogros, notas: TeacherNotas, 'notas-parciales': TeacherParciales,
  'recomendaciones-boletin': TeacherRecs(1), 'recomendaciones-parciales': TeacherRecs(2), 'plan-actividad-academica': () => <Plan initial={TEC} />,
  'panel-de-control': TeacherPanel, 'bandeja-de-entrada': () => <Inbox messages={TEACHER_MESSAGES} />,
  'enviar-tareas': TeacherTareas, 'control-lectura-tareas': TeacherLectura,
  fallas: TeacherFallas, inasistencias: TeacherInasistencias, 'horario-estudiante': TeacherHorario,
  'imprimir-boletines': () => <StudentPicker>{who => <Report who={who} period={1} />}</StudentPicker>,
  'imprimir-parciales': () => <StudentPicker>{who => <Report who={who} period={2} />}</StudentPicker>,
  reportes: TeacherReportes, 'reportes-parciales': TeacherReportesParciales,
}
