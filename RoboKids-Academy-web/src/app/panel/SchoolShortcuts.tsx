'use client'

import Link from 'next/link'
import { Icon, type IconName } from '@/components/Icon'

const STUDENT: [string, string, IconName][] = [
  ['panel-de-control', 'Panel de control', 'tablero'], ['notas', 'Notas', 'nota'], ['notas-parciales', 'Notas parciales', 'parcial'], ['fallas', 'Fallas', 'alerta'],
  ['bandeja-de-entrada', 'Mensajes', 'bandeja'], ['circulares', 'Circulares', 'circular'], ['agenda-virtual', 'Agenda', 'agenda'], ['imprimir-boletines', 'Boletín', 'imprimir'],
]
const TEACHER: [string, string, IconName][] = [
  ['panel-de-control', 'Panel de control', 'tablero'], ['notas', 'Planilla de notas', 'nota'], ['notas-parciales', 'Notas parciales', 'parcial'], ['fallas', 'Registrar fallas', 'alerta'],
  ['bandeja-de-entrada', 'Mensajes', 'bandeja'], ['enviar-tareas', 'Enviar tareas', 'enviar'], ['control-lectura-tareas', 'Lectura de tareas', 'lectura'], ['reportes-parciales', 'Reporte parcial', 'reporte'],
]

/** Accesos a la plataforma escolar simulada, en el inicio de las cuentas de demostración. */
export function SchoolShortcuts({ teacher }: { teacher: boolean }) {
  return <section aria-labelledby="escolar" className="mt-6 rounded-3xl bg-azul p-6 text-blanco">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="escolar" className="text-xl font-extrabold">Plataforma escolar</h2>
      <p className="text-sm font-semibold text-amarillo">Datos simulados a mitad de año</p>
    </div>
    <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{(teacher ? TEACHER : STUDENT).map(([slug, label, icon]) => <li key={slug}>
      <Link href={'/panel/escolar/' + slug} className="press flex min-h-20 flex-col justify-center gap-2 rounded-2xl bg-blanco/10 p-4 font-bold hover:bg-amarillo hover:text-azul">
        <Icon name={icon} className="size-6" />{label}
      </Link>
    </li>)}</ul>
  </section>
}
