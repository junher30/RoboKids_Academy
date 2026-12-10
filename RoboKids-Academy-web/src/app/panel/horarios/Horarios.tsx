'use client'

import { useState, type FormEvent } from 'react'
import { ApiError, api } from '@/api'
import { Button } from '@/components/Button'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount } from '../account'

type Schedule = { id: string; nombre: string; horario: string | null; propuesta?: string | null; solicitud?: string | null }
type Session = { dia: string; inicio: string; fin: string; lugar: string }

const days = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const
const tones = ['bg-azul/15 border-azul', 'bg-naranja/20 border-naranja', 'bg-purpura/15 border-purpura', 'bg-amarillo/30 border-[#B07F00]']
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const cap = (d: string) => d[0].toUpperCase() + d.slice(1)

/** Las sesiones guardadas, o null si el horario es un texto libre antiguo. */
function parse(value: string | null | undefined): Session[] | null {
  if (!value) return []
  try {
    const data = JSON.parse(value)
    return Array.isArray(data) ? data : null
  } catch { return null }
}

export function Horarios() {
  const { permisos } = useAccount()
  const { data, error, load } = useApi<Schedule[]>('/schedules')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState('')

  async function send(path: string, values: object, success: string) {
    setBusy(true)
    setNotice('')
    try {
      await api(path, values)
      setNotice(success)
      setEditing('')
    } catch (e) { setNotice(e instanceof ApiError ? e.message : 'No se pudo guardar el cambio.') }
    finally { await load(); setBusy(false) }
  }

  if (!data) return <Load error={error} retry={load} />
  const all = data.flatMap((g, i) => (parse(g.horario) ?? []).map(s => ({ ...s, grupo: g.nombre, tone: tones[i % tones.length] })))
  return <>
    <h1 className="text-3xl font-extrabold md:text-4xl">Horarios</h1>
    <p className="mt-2 max-w-prose text-lg">Las sesiones de robótica de la semana. Un cambio se publica cuando lo autoriza la superadministración.</p>
    <p role="status" className="mt-3 font-semibold empty:hidden">{notice}</p>
    {data.length === 0 ? <p className="mt-6">No tienes grupos asignados.</p> : <>
      <Week sessions={all} />
      <div className="mt-10 grid gap-6">{data.map((group, i) => {
        const current = parse(group.horario)
        const proposal = group.solicitud ? parse(group.propuesta) : null
        return <article key={group.id} className="rounded-3xl border-2 border-gris p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-3 text-2xl font-extrabold"><span aria-hidden="true" className={`size-4 rounded-full border-2 ${tones[i % tones.length]}`} />{group.nombre}</h2>
            {permisos.includes('horarios.proponer') && !group.solicitud && editing !== group.id &&
              <Button variant="contorno" onClick={() => setEditing(group.id)}>Proponer cambio</Button>}
          </div>
          {current === null ? <p className="mt-3 whitespace-pre-line">{group.horario}</p>
            : current.length === 0 ? <p className="mt-3">Horario por definir.</p>
            : <SessionList sessions={current} />}
          {group.solicitud && <div className="mt-5 rounded-2xl bg-amarillo/25 p-5">
            <p className="font-extrabold">Cambio pendiente de autorización</p>
            {proposal ? <SessionList sessions={proposal} /> : <p className="mt-2 whitespace-pre-line">{group.propuesta}</p>}
            {permisos.includes('horarios.autorizar') && <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="cta" disabled={busy} onClick={() => send(`/schedules/${group.id}/decisions/${group.solicitud}`, { aprobar: true }, 'Horario publicado.')}>Autorizar y publicar</Button>
              <Button variant="contorno" disabled={busy} onClick={() => send(`/schedules/${group.id}/decisions/${group.solicitud}`, { aprobar: false }, 'Solicitud rechazada.')}>Rechazar</Button>
            </div>}
          </div>}
          {editing === group.id && <Editor initial={current ?? []} busy={busy} onCancel={() => setEditing('')}
            onSend={sesiones => send(`/schedules/${group.id}/proposals`, { sesiones }, 'Solicitud enviada a la superadministración.')} />}
        </article>
      })}</div>
    </>}
  </>
}

function SessionList({ sessions }: { sessions: Session[] }) {
  return <ul className="mt-3 grid gap-2 sm:grid-cols-2">{sessions.map((s, i) =>
    <li key={i} className="rounded-xl bg-gris/40 px-4 py-2"><strong>{cap(s.dia)}</strong>, {s.inicio} a {s.fin}{s.lugar && <> · {s.lugar}</>}</li>)}
  </ul>
}

/** Vista semanal: columnas por día y bloques ubicados según su hora. */
function Week({ sessions }: { sessions: (Session & { grupo: string; tone: string })[] }) {
  if (!sessions.length) return <p className="mt-6 rounded-2xl bg-gris/40 p-5">Todavía no hay sesiones publicadas.</p>
  const shown = days.filter((d, i) => i < 5 || sessions.some(s => s.dia === d))
  const from = Math.floor(Math.min(...sessions.map(s => minutes(s.inicio))) / 60) * 60
  const to = Math.ceil(Math.max(...sessions.map(s => minutes(s.fin))) / 60) * 60
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60)
  const hour = 56
  return <section aria-label="Semana" className="mt-6 overflow-x-auto rounded-3xl border-2 border-gris">
    <div className="grid min-w-[40rem]" style={{ gridTemplateColumns: `4rem repeat(${shown.length}, 1fr)` }}>
      <div className="border-b-2 border-gris" />
      {shown.map(d => <div key={d} className="border-b-2 border-l border-gris py-3 text-center font-extrabold">{cap(d)}</div>)}
      <div className="relative" style={{ height: (to - from) / 60 * hour }}>
        {hours.slice(0, -1).map(h => <span key={h} className="absolute right-2 text-xs font-semibold text-carbon/70" style={{ top: (h - from) / 60 * hour + 4 }}>{String(h / 60).padStart(2, '0')}:00</span>)}
      </div>
      {shown.map(d => <div key={d} className="relative border-l border-gris" style={{ height: (to - from) / 60 * hour, backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${hour - 1}px, var(--color-gris) ${hour - 1}px ${hour}px)` }}>
        {sessions.filter(s => s.dia === d).map((s, i) => <div key={i}
          className={`absolute inset-x-1 overflow-hidden rounded-xl border-l-4 px-2 py-1 text-sm ${s.tone}`}
          style={{ top: (minutes(s.inicio) - from) / 60 * hour + 2, height: Math.max(28, (minutes(s.fin) - minutes(s.inicio)) / 60 * hour - 4) }}>
          <p className="font-extrabold leading-tight">{s.grupo}</p><p className="leading-tight">{s.inicio}–{s.fin}</p>{s.lugar && <p className="truncate text-xs">{s.lugar}</p>}
        </div>)}
      </div>)}
    </div>
  </section>
}

function Editor({ initial, busy, onSend, onCancel }: { initial: Session[]; busy: boolean; onSend: (s: Session[]) => void; onCancel: () => void }) {
  const [rows, setRows] = useState<Session[]>(initial.length ? initial : [{ dia: 'lunes', inicio: '08:00', fin: '09:00', lugar: '' }])
  const set = (i: number, key: keyof Session, value: string) => setRows(rows.map((r, k) => k === i ? { ...r, [key]: value } : r))
  const field = 'mt-1 min-h-11 w-full rounded-xl border-2 border-carbon/50 bg-blanco px-3'
  function submit(e: FormEvent) {
    e.preventDefault()
    onSend(rows)
  }
  return <form onSubmit={submit} className="mt-5 grid gap-3 rounded-2xl border-2 border-azul p-5">
    <p className="font-extrabold">Nuevo horario</p>
    {rows.map((r, i) => <fieldset key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_7rem_7rem_1.4fr_auto]">
      <legend className="sr-only">Sesión {i + 1}</legend>
      <label className="text-sm font-semibold">Día<select className={field} value={r.dia} onChange={e => set(i, 'dia', e.target.value)}>{days.map(d => <option key={d} value={d}>{cap(d)}</option>)}</select></label>
      <label className="text-sm font-semibold">Inicio<input type="time" required className={field} value={r.inicio} onChange={e => set(i, 'inicio', e.target.value)} /></label>
      <label className="text-sm font-semibold">Fin<input type="time" required className={field} value={r.fin} onChange={e => set(i, 'fin', e.target.value)} /></label>
      <label className="text-sm font-semibold">Lugar (opcional)<input maxLength={60} className={field} value={r.lugar} onChange={e => set(i, 'lugar', e.target.value)} /></label>
      <button type="button" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, k) => k !== i))} className="min-h-11 font-semibold text-azul underline disabled:opacity-40">Quitar</button>
    </fieldset>)}
    <div className="flex flex-wrap gap-3">
      <button type="button" disabled={rows.length >= 20} onClick={() => setRows([...rows, { ...rows[rows.length - 1] }])} className="min-h-11 font-bold text-azul underline">+ Agregar sesión</button>
      <span className="flex-1" />
      <Button variant="contorno" type="button" onClick={onCancel}>Cancelar</Button>
      <Button variant="cta" disabled={busy}>Enviar para autorizar</Button>
    </div>
  </form>
}
