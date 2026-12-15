'use client'

import { useEffect, useState } from 'react'
import { GradeChip } from '@/components/Grade'
import { recognitions } from '@/components/badges'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'

type GradeChange = { id: string; fecha: string; nota: number | null; notaAnterior: number | null; profesor: string; estudiante: string; actividad: string; grupo: string }
type Event = { id: string; fecha: string; accion: string; entidad: string; detalle: string | null; actor: string; afectado: string | null }

const box = 'rounded-3xl bg-blanco shadow-[0_18px_40px_-24px_rgb(63_81_181/.5)]'
const input = 'mt-1.5 block min-h-12 w-full rounded-xl border-2 border-carbon/40 bg-blanco px-4 font-normal'
const when = (date: string) => new Date(date).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

const permissionLabels: Record<string, string> = {
  'aprendizaje.participar': 'usar kits y actividades', 'entregas.revisar': 'revisar entregas', 'grupos.administrar': 'administrar grupos',
  'metas.definir': 'definir metas', 'horarios.ver': 'ver horarios',
  'usuarios.ver': 'ver cuentas', 'usuarios.administrar': 'crear y editar cuentas', 'usuarios.silenciar': 'silenciar cuentas',
  'usuarios.suspender': 'suspender cuentas', 'permisos.otorgar': 'otorgar permisos', 'historial.ver': 'ver el historial',
  'academico.consultar': 'consultar sus notas', 'academico.calificar': 'calificar en la plataforma escolar', 'academico.administrar': 'administrar la estructura académica',
}
const roleLabels: Record<string, string> = { estudiante: 'estudiante', profesor: 'docente', administrador: 'administrativo' }

/** Frase legible para cada acción registrada. */
function describe(e: Event) {
  const who = e.afectado ?? 'una cuenta'
  const perm = e.detalle ? permissionLabels[e.detalle] ?? e.detalle : ''
  const award = recognitions.find(r => r.design === e.detalle)?.titulo ?? e.detalle ?? ''
  const key = e.entidad + ':' + e.accion
  const texts: Record<string, string> = {
    'usuario:crear': `creó la cuenta de ${who}${e.detalle ? ' como ' + (roleLabels[e.detalle] ?? e.detalle) : ''}`,
    'usuario:editar': `editó los datos de ${who}`,
    'usuario:restablecer-clave': `restableció la clave de ${who}`,
    'usuario:asignar-clave': `definió una clave nueva para ${who}`,
    'usuario:ver-clave': `consultó la clave de ${who}`,
    'usuario:reconocer': `entregó a ${who} el reconocimiento «${award}»`,
    'usuario:retirar-reconocimiento': `retiró a ${who} el reconocimiento «${award}»`,
    'usuario:silenciar': `silenció a ${who}`,
    'usuario:quitar-silencio': `quitó el silencio a ${who}`,
    'usuario:suspender': `suspendió a ${who}`,
    'usuario:reactivar': `reactivó a ${who}`,
    'usuario:otorgar-permiso': `otorgó a ${who} el permiso de ${perm}`,
    'usuario:retirar-permiso': `retiró a ${who} el permiso de ${perm}`,
    'usuario:autorizar-foto': `autorizó la foto de perfil de ${who}`,
    'usuario:rechazar-foto': `rechazó la foto de perfil de ${who}`,
    'usuario:aceptar-excusa': `aceptó la excusa de ${who} del ${e.detalle}`,
    'usuario:rechazar-excusa': `rechazó la excusa de ${who} del ${e.detalle}`,
    'demo-venta:preparar': 'empezó a preparar el colegio de demostración',
    'demo-venta:terminar': 'terminó de preparar el colegio de demostración',
    'importacion:importar-estudiantes': `importó ${e.detalle} estudiantes`,
    'curso:imprimir-fichas': `consultó las claves de ${e.detalle} para imprimir sus fichas`,
    'matricula:mover': `movió estudiantes de curso (${e.detalle})`,
    'circular:publicar': `publicó la circular ${e.detalle ?? ''}`,
    'circular:retirar': `retiró la circular ${e.detalle ?? ''}`,
    'eleccion:preparar': `preparó la elección de ${e.detalle}`,
    'eleccion:abrir': `abrió la votación de ${e.detalle}`,
    'eleccion:cerrar': `cerró la votación de ${e.detalle}`,
    'usuario:cambiar-clave': 'cambió su propia clave',
    'evaluacion:validar': 'revisó y validó una entrega',
    'evaluacion:revisar': 'revisó una entrega',
    'meta:definir': 'definió una meta',
    'adjudicacion:otorgar': 'otorgó una insignia',
    'periodo:cerrar': `cerró el ${(e.detalle ?? 'periodo').toLowerCase()}`,
    'periodo:reabrir': `reabrió el ${(e.detalle ?? 'periodo').toLowerCase()}`,
    'horario:agregar-bloque': `agregó al horario ${e.detalle ?? 'un bloque'}`,
    'horario:quitar-bloque': `quitó del horario ${e.detalle ?? 'un bloque'}`,
  }
  return texts[key] ?? `${e.accion} (${e.entidad})`
}

const tabs = [['notas', 'Notas'], ['acciones', 'Acciones'], ['mensajes', 'Mensajes']] as const

export function Historial() {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>('notas')
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  useEffect(() => { const t = setTimeout(() => setSearch(q.trim()), 250); return () => clearTimeout(t) }, [q])

  return <>
    <h1 className="text-3xl font-extrabold text-azul md:text-4xl">Historial</h1>
    <p className="mt-2 max-w-prose text-lg">Cada cambio de nota y cada acción de administración queda registrado con quién y cuándo. Solo lo ve la superadministración.</p>
    <div role="tablist" aria-label="Tipo de historial" className="mt-6 inline-flex flex-wrap gap-1 rounded-full bg-blanco p-1 shadow-[0_6px_16px_-12px_rgb(63_81_181/.8)]">
      {tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
        className={`press min-h-11 rounded-full px-5 font-bold ${tab === id ? 'bg-azul text-blanco' : 'text-azul hover:bg-cielo'}`}>{label}</button>)}
    </div>
    {tab !== 'mensajes' && <label className="mt-4 block max-w-md font-semibold">
      {tab === 'notas' ? 'Buscar por estudiante, docente o actividad' : 'Buscar por persona o acción'}
      <input type="search" value={q} onChange={e => setQ(e.target.value)} className={input} />
    </label>}
    <div role="tabpanel" className="mt-6">
      {tab === 'notas' && <Grades q={search} />}
      {tab === 'acciones' && <Events q={search} />}
      {tab === 'mensajes' && <p className={box + ' p-6 text-lg'}>El historial de mensajes aparecerá aquí cuando la bandeja de entrada funcione con datos reales, en la fase de comunicación.</p>}
    </div>
  </>
}

function Grades({ q }: { q: string }) {
  const { data, error, load } = useApi<GradeChange[]>('/admin/history/grades' + (q ? '?q=' + encodeURIComponent(q) : ''))
  if (!data) return <Load error={error} retry={load} />
  if (!data.length) return <p className={box + ' p-6 text-lg'}>No hay cambios de nota{q && ' con esa búsqueda'}.</p>
  return <div className={box + ' relative overflow-x-auto'}>
    <table className="w-full min-w-[44rem] border-collapse text-left">
      <thead className="bg-azul text-sm text-blanco"><tr>
        <th scope="col" className="px-4 py-3">Fecha</th><th scope="col" className="px-4 py-3">Estudiante</th>
        <th scope="col" className="px-4 py-3">Actividad</th><th scope="col" className="px-4 py-3">Docente</th><th scope="col" className="px-4 py-3">Cambio</th>
      </tr></thead>
      <tbody className="divide-y-2 divide-cielo">{data.map(r => <tr key={r.id}>
        <td className="px-4 py-3 text-sm whitespace-nowrap">{when(r.fecha)}</td>
        <td className="px-4 py-3 font-semibold">{r.estudiante}</td>
        <td className="px-4 py-3">{r.actividad}<span className="block text-sm text-carbon/70">{r.grupo}</span></td>
        <td className="px-4 py-3">{r.profesor}</td>
        <td className="px-4 py-3 whitespace-nowrap">
          {r.notaAnterior === null ? <span className="mr-2 text-sm font-semibold text-carbon/70">Nueva</span> : <><GradeChip nota={r.notaAnterior} className="opacity-60" /><span aria-label="cambió a" className="mr-2">→</span></>}
          {r.nota === null ? <span className="text-sm font-semibold">Sin nota</span> : <GradeChip nota={r.nota} />}
        </td>
      </tr>)}</tbody>
    </table>
  </div>
}

function Events({ q }: { q: string }) {
  const { data, error, load } = useApi<Event[]>('/admin/history/events' + (q ? '?q=' + encodeURIComponent(q) : ''))
  if (!data) return <Load error={error} retry={load} />
  if (!data.length) return <p className={box + ' p-6 text-lg'}>No hay acciones registradas{q && ' con esa búsqueda'}.</p>
  return <ol className={box + ' divide-y-2 divide-cielo'}>{data.map(e => <li key={e.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-5 py-3">
    <span className="w-40 shrink-0 text-sm text-carbon/75">{when(e.fecha)}</span>
    <span className="min-w-0 flex-1"><strong className="text-azul">{e.actor}</strong> {describe(e)}.</span>
  </li>)}</ol>
}
