'use client'

import Link from 'next/link'
import { Icon, type IconName } from '@/components/Icon'
import { useApi } from '@/useApi'
import { useAccount } from './account'
import type { User } from './admin/cuentas/Cuentas'

/** Inicio de la administración: el estado de las cuentas y accesos a sus herramientas. */
export function AdminHome() {
  const { permisos } = useAccount()
  const { data } = useApi<User[]>('/admin/users')
  const n = (test: (u: User) => boolean) => data ? data.filter(test).length : '…'
  const stats: [string, number | string][] = [
    ['Docentes', n(u => u.roles.includes('profesor'))], ['Estudiantes', n(u => u.roles.includes('estudiante'))],
    ['Administrativos', n(u => u.roles.includes('administrador'))], ['Silenciadas', n(u => u.silenciado)], ['Suspendidas', n(u => u.estado === 'deshabilitado')],
  ]
  const tools: [string, string, string, IconName][] = [
    ['/panel/admin/cuentas', 'Cuentas y permisos', 'Crear cuentas, otorgar permisos, silenciar o suspender.', 'usuarios'],
    ...(permisos.includes('horarios.proponer') || permisos.includes('horarios.autorizar')
      ? [['/panel/horarios', 'Horarios', permisos.includes('horarios.autorizar') ? 'Autorizar los cambios de horario propuestos.' : 'Proponer cambios en los horarios de los grupos.', 'horario'] as [string, string, string, IconName]] : []),
    ...(permisos.includes('historial.ver') ? [['/panel/admin/historial', 'Historial', 'Cambios de notas y acciones de administración.', 'historial'] as [string, string, string, IconName]] : []),
  ]
  return <section className="mt-8" aria-labelledby="admin-titulo">
    <h2 id="admin-titulo" className="text-2xl font-extrabold text-azul">Administración</h2>
    <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">{stats.map(([label, value]) => <div key={label} className="rounded-2xl bg-blanco p-4 shadow-[0_10px_24px_-18px_rgb(63_81_181/.6)]">
      <dt className="text-sm font-semibold">{label}</dt><dd className="text-3xl font-extrabold text-azul tabular-nums">{value}</dd>
    </div>)}</dl>
    <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{tools.map(([href, title, text, icon]) => <li key={href}>
      <Link href={href} className="press flex h-full items-center gap-4 rounded-3xl bg-azul p-5 text-blanco transition hover:-translate-y-0.5 hover:bg-marino">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-amarillo text-carbon"><Icon name={icon} className="size-7" /></span>
        <span><span className="block text-lg font-bold">{title}</span><span className="text-sm text-blanco/80">{text}</span></span>
      </Link>
    </li>)}</ul>
  </section>
}
