'use client'

import { useState, type FormEvent } from 'react'
import { api } from '@/api'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { diaDe, fecha } from './academico/datos'
import { Aviso, Barra, Vacio, box, boton, botonSuave, campo, useAccion } from './academico/ui'

export type Cargo = 'personero' | 'procurador' | 'contralor'
type Candidato = { id: string; nombre: string; curso: string | null; votos: number | null; propuestas: { id: string; texto: string; avance: number }[] }
type Eleccion = { id: string; anio: number; estado: 'preparacion' | 'abierta' | 'cerrada'; cerrada: string | null; candidatos: Candidato[]; blancos: number | null; votaron: number; habilitados: number; yaVoto: boolean; puedeVotar: boolean }
type Datos = { editable: boolean; anioActual: number; eleccion: Eleccion | null; estudiantes: { id: string; nombre: string; curso: string }[] }

const cargos: Record<Cargo, [string, string]> = {
  personero: ['Personería estudiantil', 'Promueve los derechos y deberes de los estudiantes.'],
  procurador: ['Procuraduría estudiantil', 'Vigila que se cumpla el manual de convivencia y ayuda a resolver conflictos entre estudiantes.'],
  contralor: ['Contraloría estudiantil', 'Vela por el buen uso de los recursos y bienes del colegio.'],
}

export function Gobierno({ cargo }: { cargo: Cargo }) {
  const { data, error, load } = useApi<Datos>('/school/government/' + cargo)
  const { ocupado, aviso, ejecutar } = useAccion()
  if (!data) return <Load error={error} retry={load} />
  const hacer = async (path: string, body?: unknown, metodo = 'POST', listo = '') => { const ok = await ejecutar(() => api('/school/government/' + path, body, metodo), listo); if (ok) void load(); return ok }
  const e = data.eleccion
  return <div className="grid gap-6">
    <div><h2 className="text-xl font-extrabold text-azul">{cargos[cargo][0]}{e && ` ${e.anio}`}</h2><p>{cargos[cargo][1]}</p></div>
    <Aviso aviso={aviso} />
    {!e && <Vacio>{data.editable ? 'Aún no hay elección. Prepárala, agrega los candidatos y luego abre la votación.' : 'Aún no hay elección. Cuando se abra la votación, aparecerá aquí.'}</Vacio>}
    {data.editable && (!e || e.anio < data.anioActual) && <button disabled={ocupado} className={boton + ' justify-self-start'} onClick={() => hacer(cargo)}>Preparar la elección de {data.anioActual}</button>}
    {e?.estado === 'preparacion' && <Preparacion e={e} estudiantes={data.estudiantes} ocupado={ocupado} hacer={hacer} />}
    {e?.estado === 'abierta' && <>
      <section className={box}><p className="font-bold text-purpura">Votación abierta</p>
        <p className="mt-1 text-lg">Han votado <strong>{e.votaron}</strong> de {e.habilitados} estudiantes.</p><Barra valor={e.habilitados ? e.votaron / e.habilitados * 100 : 0} />
        <p className="mt-3 text-sm">El voto es secreto. Los resultados se ven cuando la administración cierre la votación.</p>
        {data.editable && <button disabled={ocupado} className={boton + ' mt-4'} onClick={() => { if (confirm('¿Cerrar la votación? Ya no se podrá votar ni volver a abrir, y todos verán el resultado.')) void hacer(`elections/${e.id}/status`, { estado: 'cerrada' }, 'POST', 'Votación cerrada.') }}>Cerrar la votación</button>}
      </section>
      {e.yaVoto && <p role="status" className={box + ' font-bold'}>Tu voto ya quedó registrado. ¡Gracias por participar!</p>}
      {e.puedeVotar ? <Votar e={e} ocupado={ocupado} votar={candidatoId => hacer(`elections/${e.id}/vote`, { candidatoId })} /> : <Candidatos lista={e.candidatos} />}
    </>}
    {e?.estado === 'cerrada' && <Resultado e={e} editable={data.editable} ocupado={ocupado} avance={(id, avance) => hacer(`proposals/${id}`, { avance }, 'POST', 'Avance guardado.')} />}
  </div>
}

function Propuestas({ c }: { c: Candidato }) {
  return c.propuestas.length ? <ul className="mt-2 list-disc pl-5">{c.propuestas.map(p => <li key={p.id} className="break-words">{p.texto}</li>)}</ul> : <p className="mt-2 text-sm">Sin propuestas registradas.</p>
}
const Candidatos = ({ lista }: { lista: Candidato[] }) => <ul className="grid gap-4 md:grid-cols-2">{lista.map(c => <li key={c.id} className={box}><h3 className="text-lg font-extrabold text-azul">{c.nombre}</h3><p className="text-sm font-semibold">{c.curso}</p><Propuestas c={c} /></li>)}</ul>

function Votar({ e, ocupado, votar }: { e: Eleccion; ocupado: boolean; votar: (id: string | null) => void }) {
  const [voto, setVoto] = useState('')
  const elegido = voto === 'blanco' ? 'el voto en blanco' : e.candidatos.find(c => c.id === voto)?.nombre
  const opcion = (id: string) => `flex h-full cursor-pointer items-start gap-3 ${box} ${voto === id ? 'ring-4 ring-amarillo' : ''}`
  return <form onSubmit={x => { x.preventDefault(); if (confirm(`Vas a votar por ${elegido}. No podrás cambiarlo. ¿Confirmas?`)) votar(voto === 'blanco' ? null : voto) }}>
    <fieldset><legend className="text-lg font-extrabold text-azul">Elige una opción</legend>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        {e.candidatos.map(c => <label key={c.id} className={opcion(c.id)}><input type="radio" name="voto" required value={c.id} checked={voto === c.id} onChange={() => setVoto(c.id)} className="mt-1 size-5 accent-purpura" /><span className="min-w-0"><span className="block text-lg font-extrabold text-azul">{c.nombre}</span><span className="text-sm font-semibold">{c.curso}</span><Propuestas c={c} /></span></label>)}
        <label className={opcion('blanco')}><input type="radio" name="voto" value="blanco" checked={voto === 'blanco'} onChange={() => setVoto('blanco')} className="mt-1 size-5 accent-purpura" /><span className="text-lg font-extrabold text-azul">Voto en blanco</span></label>
      </div>
    </fieldset>
    <button disabled={ocupado || !voto} className={boton + ' mt-4'}>Votar</button>
  </form>
}

function Preparacion({ e, estudiantes, ocupado, hacer }: { e: Eleccion; estudiantes: Datos['estudiantes']; ocupado: boolean; hacer: (path: string, body?: unknown, metodo?: string, listo?: string) => Promise<boolean> }) {
  const libres = estudiantes.filter(s => !e.candidatos.some(c => c.nombre === s.nombre && c.curso === s.curso))
  async function agregar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget, f = new FormData(form)
    const propuestas = String(f.get('propuestas')).split('\n').map(p => p.trim()).filter(Boolean)
    if (await hacer(`elections/${e.id}/candidates`, { estudianteId: f.get('estudiante'), propuestas }, 'POST', 'Candidato agregado.')) form.reset()
  }
  return <>
    <p className="rounded-xl bg-amarillo/40 p-3 font-semibold">En preparación: los estudiantes aún no ven esta elección.</p>
    {e.candidatos.length > 0 && <ul className="grid gap-4 md:grid-cols-2">{e.candidatos.map(c => <li key={c.id} className={box}><h3 className="text-lg font-extrabold text-azul">{c.nombre}</h3><p className="text-sm font-semibold">{c.curso}</p><Propuestas c={c} />
      <button disabled={ocupado} aria-label={`Quitar a ${c.nombre}`} className={botonSuave + ' mt-3'} onClick={() => hacer(`candidates/${c.id}`, undefined, 'DELETE')}>Quitar</button></li>)}</ul>}
    <form onSubmit={agregar} className={box + ' grid gap-4'}><h3 className="text-lg font-extrabold text-azul">Agregar un candidato</h3>
      {libres.length ? <><label className="font-semibold">Estudiante<select name="estudiante" required className={campo}>{libres.map(s => <option key={s.id} value={s.id}>{s.nombre} · {s.curso}</option>)}</select></label>
        <label className="font-semibold">Propuestas, una por línea<textarea name="propuestas" rows={4} className={campo + ' py-2'} /></label>
        <button disabled={ocupado} className={botonSuave + ' justify-self-start'}>Agregar candidato</button></> : <p>No hay más estudiantes matriculados.</p>}
    </form>
    <button disabled={ocupado || !e.candidatos.length} className={boton + ' justify-self-start'} onClick={() => { if (confirm('¿Abrir la votación? Después ya no se pueden cambiar los candidatos.')) void hacer(`elections/${e.id}/status`, { estado: 'abierta' }, 'POST', 'Votación abierta.') }}>Abrir la votación</button>
  </>
}

function Resultado({ e, editable, ocupado, avance }: { e: Eleccion; editable: boolean; ocupado: boolean; avance: (id: string, avance: number) => void }) {
  const blancos = e.blancos ?? 0, total = e.candidatos.reduce((n, c) => n + (c.votos ?? 0), blancos)
  const [primero, segundo] = e.candidatos
  const max = primero?.votos ?? 0
  // Solo hay ganador si nadie empata con él, tampoco el voto en blanco.
  const ganador = primero && max > 0 && max > (segundo?.votos ?? 0) && max > blancos ? primero : null
  return <>
    <section className={box + ' !bg-azul text-blanco'}>
      <p className="font-bold">{e.cerrada ? `Votación cerrada el ${fecha(diaDe(e.cerrada), { day: 'numeric', month: 'long' })}` : 'Votación cerrada'}</p>
      <p className="mt-1 text-3xl font-extrabold break-words">{ganador ? ganador.nombre : total === 0 ? 'Nadie votó' : blancos > max ? 'Ganó el voto en blanco' : 'Hubo un empate'}</p>
      {ganador && <p>{ganador.curso} · {Math.round(max / total * 100)} % de los votos</p>}
    </section>
    <div className="grid items-start gap-6 lg:grid-cols-2">
      {ganador && <section className={box}><h3 className="text-lg font-extrabold text-azul">Avance de sus propuestas</h3>
        {ganador.propuestas.length ? <ul className="mt-4 grid gap-4">{ganador.propuestas.map(p => <li key={p.id}><p className="flex justify-between gap-3 font-semibold"><span className="min-w-0 break-words">{p.texto}</span><span className="whitespace-nowrap tabular-nums">{p.avance} %</span></p><Barra valor={p.avance} />
          {editable && <form className="mt-2 flex items-end gap-2" onSubmit={x => { x.preventDefault(); avance(p.id, Number(new FormData(x.currentTarget).get('avance'))) }}>
            <label className="text-sm font-semibold">Avance (%)<input name="avance" type="number" min={0} max={100} required defaultValue={p.avance} className={campo + ' w-28'} /></label><button disabled={ocupado} aria-label={`Guardar el avance de ${p.texto}`} className={botonSuave + ' min-h-12'}>Guardar</button></form>}</li>)}</ul> : <p className="mt-2">No registró propuestas.</p>}
      </section>}
      <section className={box}><h3 className="text-lg font-extrabold text-azul">Resultados</h3>
        <ul className="mt-4 grid gap-4">{[...e.candidatos.map(c => ({ id: c.id, nombre: c.curso ? `${c.nombre} (${c.curso})` : c.nombre, votos: c.votos ?? 0 })), { id: 'blanco', nombre: 'Voto en blanco', votos: blancos }].map(c => <li key={c.id}>
          <p className="flex justify-between gap-3 font-semibold"><span>{c.nombre}</span><span className="whitespace-nowrap tabular-nums">{c.votos}</span></p><Barra valor={total ? c.votos / total * 100 : 0} tono={c.id === ganador?.id ? 'bg-azul' : 'bg-carbon/40'} /></li>)}</ul>
        <p className="mt-4 text-sm">{total} {total === 1 ? 'voto' : 'votos'} de {e.habilitados} estudiantes matriculados hoy.</p>
      </section>
    </div>
  </>
}
