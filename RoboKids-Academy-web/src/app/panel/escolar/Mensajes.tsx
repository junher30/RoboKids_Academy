'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, api } from '@/api'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount } from '../account'
import { Pestanas, box, boton, botonSuave, campo } from './academico/ui'

// Bandeja de entrada real. La API decide a quién se puede escribir: estudiantes con docentes y administración,
// docentes con administración y estudiantes, administración con docentes y estudiantes.

type Persona = { id: string; nombre: string; tipo: string | null }
type Resumen = { id: string; asunto: string; fecha: string; leido: boolean; de: Persona; para: Persona }
type Bandeja = { sinLeer: number; mensajes: Resumen[] }
type Detalle = {
  id: string; asunto: string; cuerpo: string; fecha: string; de: Persona; para: Persona; enviado: boolean; respondible: boolean
  respuestaA: { id: string; asunto: string; cuerpo: string; fecha: string; de: string } | null
}
type Carpeta = 'recibidos' | 'enviados'

const fecha = (iso: string, larga = false) => new Date(iso).toLocaleDateString('es-CO', larga
  ? { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short' })
const quien = (p: Persona) => p.tipo ? `${p.nombre} · ${p.tipo}` : p.nombre
const reglas: Record<string, string> = {
  estudiante: 'Puedes escribir a tus docentes y a la administración.',
  docente: 'Puedes escribir a la administración y a los estudiantes.',
  administracion: 'Puedes escribir a docentes y estudiantes.',
}
const tipoPropio = (roles: string[]) => roles.some(r => r === 'administrador' || r === 'superadministrador') ? 'administracion'
  : roles.includes('profesor') ? 'docente' : 'estudiante'

/** Cuántos mensajes recibidos faltan por leer; null mientras carga. */
export function useSinLeer() {
  const [n, setN] = useState<number | null>(null)
  useEffect(() => { api<Bandeja>('/messages').then(b => setN(b.sinLeer), () => setN(null)) }, [])
  return n
}

export function Mensajes() {
  const account = useAccount()
  const [carpeta, setCarpeta] = useState<Carpeta>('recibidos')
  const [abierto, setAbierto] = useState<string | null>(null)
  const [nuevo, setNuevo] = useState<{ para?: string; asunto?: string; respuestaA?: string } | null>(null)
  const { data, error, load } = useApi<Bandeja>('/messages' + (carpeta === 'enviados' ? '?carpeta=enviados' : ''))

  function cambiar(c: Carpeta) { setCarpeta(c); setAbierto(null); setNuevo(null) }
  async function enviado() { setNuevo(null); setCarpeta('enviados'); setAbierto(null); await load() }

  return <div className="mt-6 grid gap-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <Pestanas label="Carpeta" valor={carpeta} onChange={cambiar} opciones={[
        { id: 'recibidos', nombre: <>Recibidos{data && carpeta === 'recibidos' && data.sinLeer > 0 && <span className="ml-2 rounded-full bg-purpura px-2 text-blanco">{data.sinLeer}</span>}</> },
        { id: 'enviados', nombre: 'Enviados' },
      ]} />
      {account.silenciado ? <p className="font-semibold">Tu cuenta está silenciada: puedes leer, pero no enviar mensajes.</p>
        : <button className={boton} onClick={() => { setNuevo({}); setAbierto(null) }}>Nuevo mensaje</button>}
    </div>
    <p className="text-carbon/80">{reglas[tipoPropio(account.roles)]}</p>
    {!data ? <Load error={error} retry={load} /> : <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
      <ul className={box + ' min-w-0 self-start p-2'}>
        {data.mensajes.length === 0 && <li className="p-3">{carpeta === 'recibidos' ? 'No tienes mensajes.' : 'Aún no has enviado mensajes.'}</li>}
        {data.mensajes.map(m => {
          const nuevoMsg = carpeta === 'recibidos' && !m.leido && m.id !== abierto
          return <li key={m.id}>
            <button onClick={() => { setAbierto(m.id); setNuevo(null) }} aria-current={m.id === abierto || undefined}
              className={`press w-full rounded-2xl p-3 text-left ${m.id === abierto ? 'bg-cielo' : 'hover:bg-cielo/60'}`}>
              <span className="flex items-center justify-between gap-2">
                <span className={`truncate ${nuevoMsg ? 'font-extrabold text-azul' : 'font-semibold'}`}>
                  {nuevoMsg && <span className="mr-2 inline-block size-2.5 rounded-full bg-purpura" aria-label="Sin leer" />}
                  {carpeta === 'recibidos' ? m.de.nombre : 'Para: ' + m.para.nombre}
                </span>
                <span className="shrink-0 text-xs">{fecha(m.fecha)}</span>
              </span>
              <span className="block truncate text-sm">{m.asunto}</span>
            </button>
          </li>
        })}
      </ul>
      <section className={box + ' min-w-0 break-words'} aria-live="polite">
        {nuevo ? <Redactar key={JSON.stringify(nuevo)} inicial={nuevo} onCancel={() => setNuevo(null)} onSent={enviado} />
          : abierto ? <Leer key={abierto} id={abierto} onLeido={load} onResponder={d => setNuevo({
            para: d.enviado ? d.para.id : d.de.id, asunto: d.asunto.startsWith('Re: ') ? d.asunto : 'Re: ' + d.asunto, respuestaA: d.id,
          })} />
          : <p className="text-lg">{carpeta === 'recibidos' ? `Elige un mensaje para leerlo. Tienes ${data.sinLeer} sin leer.` : 'Elige un mensaje enviado para verlo.'}</p>}
      </section>
    </div>}
  </div>
}

function Leer({ id, onLeido, onResponder }: { id: string; onLeido: () => void; onResponder: (d: Detalle) => void }) {
  const account = useAccount()
  const { data, error, load } = useApi<Detalle>('/messages/' + id)
  // Al abrirlo queda leído: se actualiza la lista para quitar la marca.
  useEffect(() => { if (data && !data.enviado) onLeido() }, [data])
  if (!data) return <Load error={error} retry={load} />
  return <>
    <p className="text-sm font-bold text-purpura">{fecha(data.fecha, true)}</p>
    <h2 className="mt-1 text-2xl font-extrabold text-azul">{data.asunto}</h2>
    <p className="font-semibold">De: {quien(data.de)}</p>
    <p className="font-semibold">Para: {quien(data.para)}</p>
    <p className="mt-4 text-lg leading-relaxed whitespace-pre-line">{data.cuerpo}</p>
    {data.respuestaA && <blockquote className="mt-6 rounded-2xl border-l-4 border-cielo bg-cielo/40 p-4 text-sm">
      <p className="font-bold">En respuesta a «{data.respuestaA.asunto}», de {data.respuestaA.de} · {fecha(data.respuestaA.fecha)}</p>
      <p className="mt-1 whitespace-pre-line">{data.respuestaA.cuerpo}</p>
    </blockquote>}
    {data.respondible && !account.silenciado && <button className={botonSuave + ' mt-6'} onClick={() => onResponder(data)}>Responder</button>}
  </>
}

function Redactar({ inicial, onCancel, onSent }: { inicial: { para?: string; asunto?: string; respuestaA?: string }; onCancel: () => void; onSent: () => void }) {
  const { data: contactos, error, load } = useApi<Persona[]>('/messages/contacts')
  const [problema, setProblema] = useState('')
  const [enviando, setEnviando] = useState(false)
  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setProblema(''); setEnviando(true)
    try {
      await api('/messages', { para: form.get('para'), asunto: form.get('asunto'), cuerpo: form.get('cuerpo'), respuestaA: inicial.respuestaA ?? null })
      onSent()
    } catch (e) {
      setProblema(e instanceof ApiError ? e.message : 'No se pudo enviar. Intenta de nuevo.')
    } finally { setEnviando(false) }
  }
  if (!contactos) return <Load error={error} retry={load} />
  const grupos = [...new Set(contactos.map(c => c.tipo ?? 'Otros'))]
  return <form onSubmit={enviar} className="grid gap-4">
    <h2 className="text-2xl font-extrabold text-azul">{inicial.respuestaA ? 'Responder' : 'Nuevo mensaje'}</h2>
    <label className="font-semibold">Para
      <select name="para" required defaultValue={inicial.para ?? ''} disabled={!!inicial.respuestaA} className={campo}>
        <option value="" disabled>Elige a quién escribir</option>
        {grupos.map(g => <optgroup key={g} label={g}>{contactos.filter(c => (c.tipo ?? 'Otros') === g).map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</optgroup>)}
      </select>
    </label>
    {/* Un select deshabilitado no se envía: en una respuesta el destinatario va oculto. */}
    {inicial.respuestaA && <input type="hidden" name="para" value={inicial.para} />}
    <label className="font-semibold">Asunto<input name="asunto" required maxLength={120} defaultValue={inicial.asunto} className={campo} /></label>
    <label className="font-semibold">Mensaje<textarea name="cuerpo" required rows={6} maxLength={4000} className={campo + ' py-2'} /></label>
    {problema && <p role="alert" className="rounded-xl border-2 border-rojo p-3 font-semibold">{problema}</p>}
    <div className="flex flex-wrap gap-3">
      <button className={boton} disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar'}</button>
      <button type="button" className={botonSuave} onClick={onCancel}>Cancelar</button>
    </div>
  </form>
}
