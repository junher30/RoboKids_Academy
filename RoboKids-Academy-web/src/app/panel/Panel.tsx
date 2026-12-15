'use client'

import Link from 'next/link'
import { Icon } from '@/components/Icon'
import { AdminHome } from './AdminHome'
import { MisReconocimientos } from './MisReconocimientos'
import { useAccount } from './account'
import { SchoolShortcuts } from './SchoolShortcuts'
import { StudentBadges } from './StudentBadges'
import { StudentHome } from './StudentHome'
import { TeacherGroups } from './TeacherGroups'

export function Panel() {
  const account = useAccount()
  return <>
    <h1 className="text-3xl font-extrabold break-words md:text-4xl">Hola, {account.nombre}</h1>
    <p className="mt-2 inline-block rounded-full bg-amarillo px-3 py-0.5 text-sm font-bold capitalize">{account.roles.join(', ')}</p>
    {account.silenciado && <p role="status" className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-amarillo bg-amarillo/20 p-4 font-semibold">
      <Icon name="silencio" className="size-6 shrink-0" />Tu cuenta está silenciada: puedes usar la plataforma, pero no enviar mensajes. Si crees que es un error, habla con la coordinación.
    </p>}
    {account.permisos.includes('usuarios.ver') && <AdminHome />}
    {account.permisos.includes('academico.calificar') && <MisReconocimientos />}
    {account.permisos.includes('aprendizaje.participar') && <StudentBadges />}
    {!account.permisos.includes('academico.administrar') && <SchoolShortcuts teacher={account.permisos.includes('grupos.administrar')} />}
    {account.permisos.includes('aprendizaje.participar') && <StudentHome />}
    {account.permisos.includes('grupos.administrar') && <>
      <Link href="/panel/escolar/notas" className="press mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-amarillo px-5 font-bold text-carbon">Ver la planilla de notas</Link>
      <TeacherGroups />
    </>}
  </>
}
