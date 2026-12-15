'use client'

import type { ReactNode } from 'react'
import type { RewardsData } from '@/api'
import { Badge } from '@/components/Badge'
import { designFor, recognitions, robotics, type Design, type SchoolDesign, type TeacherDesign } from '@/components/badges'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount } from '../account'
import type { Reconocimiento } from '../admin/reconocimientos/Reconocer'
import type { MiAcademico } from './academico/datos'
import { catalogoEscolar, insigniasEscolares } from './academico/insignias'
import { box } from './academico/ui'

/** Catálogo de «Logros»: cada cuenta ve las insignias que puede ganar y cómo; docentes y administración, también las de los estudiantes. */
export function TodasLasInsignias() {
  const { permisos } = useAccount()
  if (permisos.includes('academico.calificar')) return <><DelDocente /><DeEstudiantes /></>
  if (permisos.includes('academico.consultar')) return <DelEstudiante />
  return <><Docentes /><DeEstudiantes /></>
}

function DelEstudiante() {
  const academico = useApi<MiAcademico>('/academic/me')
  const robotica = useApi<RewardsData>('/rewards/me')
  if (!academico.data) return <Load error={academico.error} retry={academico.load} />
  if (!robotica.data) return <Load error={robotica.error} retry={robotica.load} />
  const ganadas = new Set(robotica.data.insignias.map(i => designFor(i.nombre)))
  const metas = robotica.data.metas.filter(m => !m.alcanzadaAt)
  return <>
    <Colegio lista={academico.data.curso ? insigniasEscolares(academico.data) : catalogoEscolar()} estado />
    <Robotica ganadas={ganadas}>
      {metas.length > 0 && <div className="mt-4 rounded-2xl bg-cielo p-4">
        <h3 className="font-bold">Las que tu profesor ya tiene listas para ti</h3>
        <ul className="mt-1 list-disc pl-5">{metas.map(m => <li key={m.id} className="break-words"><strong>{m.insignia ?? m.nombre}</strong>: {m.nombre}, en la actividad «{m.actividad}».</li>)}</ul>
      </div>}
    </Robotica>
  </>
}

function DelDocente() {
  const { data, error, load } = useApi<Reconocimiento[]>('/recognitions/me')
  return data ? <Docentes ganadas={new Set(data.map(r => r.tipo))} /> : <Load error={error} retry={load} />
}

const DeEstudiantes = () => <><Colegio lista={catalogoEscolar()} /><Robotica /></>

function Docentes({ ganadas }: { ganadas?: Set<TeacherDesign> }) {
  return <Seccion titulo="Reconocimientos para docentes" texto="Los entregan la administración y la superadministración. Se pueden recibir más de una vez.">
    {recognitions.map(r => <Insignia key={r.design} design={r.design} titulo={r.titulo} como={r.texto} ganada={ganadas?.has(r.design)} />)}
  </Seccion>
}

function Colegio({ lista, estado }: { lista: { design: SchoolDesign; titulo: string; como: string; periodos: string[] }[]; estado?: boolean }) {
  return <Seccion titulo="Insignias del colegio" texto="Las ganan los estudiantes con sus notas. Se entregan solas cuando la administración cierra el periodo.">
    {lista.map(i => <Insignia key={i.design} design={i.design} titulo={i.titulo} como={i.como} ganada={estado ? i.periodos.length > 0 : undefined} />)}
  </Seccion>
}

function Robotica({ ganadas, children }: { ganadas?: Set<Design>; children?: ReactNode }) {
  return <Seccion titulo="Insignias de Robótica" despues={children}
    texto="Se ganan al cumplir la meta de una actividad: el estudiante la entrega y, cuando el profesor la valida, recibe la insignia. El profesor le pone nombre, y de ese nombre sale el diseño.">
    {robotics.map(r => <Insignia key={r.design} name={r.ejemplo} titulo={r.titulo} como={r.texto} ganada={ganadas?.has(r.design)} />)}
  </Seccion>
}

function Seccion({ titulo, texto, children, despues }: { titulo: string; texto: string; children: ReactNode; despues?: ReactNode }) {
  return <section className={box + ' mb-6'}>
    <h2 className="text-2xl font-extrabold text-azul">{titulo}</h2>
    <p className="mt-1 max-w-prose">{texto}</p>
    <ul className="mt-5 grid gap-x-6 gap-y-5 md:grid-cols-2">{children}</ul>
    {despues}
  </section>
}

/** Sin `ganada` (consulta de docentes y administración) se muestra a color y sin estado. */
function Insignia({ titulo, como, ganada, ...which }: { titulo: string; como: string; ganada?: boolean } & ({ name: string } | { design: SchoolDesign | TeacherDesign })) {
  return <li className="flex items-center gap-4">
    <Badge {...which} earned={ganada !== false} />
    <div className="min-w-0 break-words">
      <h3 className="font-bold">{titulo}</h3>
      <p className="text-sm">{como}</p>
      {ganada !== undefined && <p className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${ganada ? 'bg-amarillo text-carbon' : 'bg-cielo text-azul'}`}>{ganada ? 'Ganada' : 'Por ganar'}</p>}
    </div>
  </li>
}
