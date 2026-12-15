'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount } from '../../account'
import { EtiquetaDemo } from '../EtiquetaDemo'
import { TodasLasInsignias } from '../TodasLasInsignias'
import { actual, delAnio, type Periodo } from './datos'
import { Carga, VistaDocente } from './Docente'
import { VistaEstudiante } from './Estudiante'
import { Pestanas, Vacio, campo } from './ui'

/** Módulos académicos (fase 2) con datos reales para todas las cuentas. */
export function Academico({ slug }: { slug: string }) {
  const account = useAccount()
  const has = (p: string) => account.permisos.includes(p)
  const [vista, setVista] = useState<'mios' | 'todas'>('mios')
  const todas = slug === 'logros' && vista === 'todas'
  return <>
    <EtiquetaDemo />
    {slug === 'logros' && <div className="mt-6"><Pestanas label="Logros" valor={vista} onChange={setVista} opciones={[
      { id: 'mios', nombre: has('academico.calificar') || has('academico.consultar') ? 'Mis logros' : 'Logros por asignatura' },
      { id: 'todas', nombre: 'Todas las insignias y cómo ganarlas' },
    ]} /></div>}
    <div className="mt-6">{todas ? <TodasLasInsignias /> : has('academico.calificar') ? <VistaDocente slug={slug} />
      : has('academico.consultar') ? <VistaEstudiante slug={slug} verTodas={() => { setVista('todas'); window.scrollTo({ top: 0 }) }} />
      : has('academico.administrar') ? <VistaAdministracion slug={slug} />
      : <Vacio>Tu cuenta no tiene acceso a la información académica.</Vacio>}</div>
  </>
}

type Estructura = {
  periodos: Periodo[]; cursos: { id: string; nombre: string }[]
  asignaturas: { id: string; nombre: string }[]; cargas: { id: string; cursoId: string; asignaturaId: string }[]
}

/** La administración consulta cualquier curso y asignatura; los cambios los hace el docente. */
function VistaAdministracion({ slug }: { slug: string }) {
  const { data, error, load } = useApi<Estructura>('/academic/admin')
  const [cargaId, setCarga] = useState<string>()
  const [periodoId, setPeriodo] = useState<string>()
  if (!data) return <Load error={error} retry={load} />
  const nombre = (id: string) => data.asignaturas.find(a => a.id === id)?.nombre ?? ''
  const curso = (id: string) => data.cursos.find(c => c.id === id)?.nombre ?? ''
  const cargas = [...data.cargas].sort((a, b) => curso(a.cursoId).localeCompare(curso(b.cursoId)) || nombre(a.asignaturaId).localeCompare(nombre(b.asignaturaId)))
  const carga = cargaId ?? cargas[0]?.id
  const periodo = periodoId ?? actual(data.periodos)?.id
  const aviso = <p className="mb-6">La administración consulta las notas de todos los cursos. Para crear cursos, periodos o asignar docentes, ve a <Link href="/panel/admin/academico" className="font-bold text-azul underline">Estructura académica</Link>.</p>
  if (!carga || !periodo) return <>{aviso}<Vacio>Aún no hay {!periodo ? 'periodos' : 'carga académica'} registrados.</Vacio></>
  return <>
    {aviso}
    <div className="mb-6 grid gap-4">
      <label className="block max-w-md font-semibold">Curso y asignatura
        <select value={carga} onChange={e => setCarga(e.target.value)} className={campo}>
          {cargas.map(c => <option key={c.id} value={c.id}>{curso(c.cursoId)} · {nombre(c.asignaturaId)}</option>)}
        </select>
      </label>
      <Pestanas label="Periodos" valor={periodo} onChange={setPeriodo} opciones={delAnio(data.periodos).map(p => ({ id: p.id, nombre: p.nombre + (p.cerrado ? ' · cerrado' : '') }))} />
    </div>
    <Carga key={carga + periodo} cargaId={carga} periodoId={periodo} slug={slug} />
  </>
}
