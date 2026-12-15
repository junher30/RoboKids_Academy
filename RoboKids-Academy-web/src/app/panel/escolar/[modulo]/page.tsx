import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { schoolGroups } from '../../menu'
import { ChangePassword } from '../ChangePassword'
import { Boletines } from '../Boletines'
import { HorarioClases } from '../HorarioClases'
import { Mensajes } from '../Mensajes'
import { Otros } from '../Otros'
import { Academico } from '../academico/Academico'
import { Fallas, HorarioAtencion, Inasistencias } from '../Asistencia'
import { Agenda, Circulares, LecturaTareas, Tareas } from '../Comunicacion'
import { EtiquetaDemo } from '../EtiquetaDemo'
import { FotoPerfil } from '../FotoPerfil'
import { Gobierno } from '../Gobierno'
import { PanelControl } from '../PanelControl'
import { Reportes, ReportesParciales } from '../Reportes'

/** Cada apartado y su vista. Los del grupo Académico comparten una sola. */
const vistas: Record<string, ReactNode> = {
  'panel-de-control': <PanelControl />, 'agenda-virtual': <Agenda />, 'bandeja-de-entrada': <Mensajes />,
  'enviar-tareas': <Tareas />, 'control-lectura-tareas': <LecturaTareas />, circulares: <Circulares />,
  fallas: <Fallas />, inasistencias: <Inasistencias />, 'horario-clases': <HorarioClases />, 'horario-atencion': <HorarioAtencion />,
  personero: <Gobierno key="personero" cargo="personero" />, procurador: <Gobierno key="procurador" cargo="procurador" />, contralor: <Gobierno key="contralor" cargo="contralor" />,
  'imprimir-boletines': <Boletines tipo="boletin" />, 'imprimir-parciales': <Boletines tipo="parcial" />,
  reportes: <Reportes />, 'reportes-parciales': <ReportesParciales />,
  'foto-de-perfil': <FotoPerfil />, 'cambiar-clave': <ChangePassword />,
}

type Props = { params: Promise<{ modulo: string }> }

function find(slug: string) {
  for (const group of schoolGroups) {
    const item = group.items.find(i => i.slug === slug)
    if (item) return { group, item }
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { modulo } = await params
  return { title: find(modulo)?.item.label ?? 'Plataforma escolar' }
}

export default async function SchoolModule({ params }: Props) {
  const { modulo } = await params
  const found = find(modulo)
  if (!found) notFound()
  const { group, item } = found
  const Vista = vistas[item.slug]
  return <section className="enter max-w-5xl">
    <p className="font-bold text-purpura print:hidden">Plataforma escolar · {group.title}</p>
    <h1 className="mt-1 text-3xl font-extrabold text-azul md:text-4xl print:hidden">{item.label}</h1>
    {Vista ? <><EtiquetaDemo /><div className="mt-6">{Vista}</div></> : <Academico slug={item.slug} />}
    <Otros grupo={group.title} actual={item.slug} />
  </section>
}
