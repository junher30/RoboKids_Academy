'use client'

import Link from 'next/link'
import { useAccount } from './account'
import { isDemo } from './escolar/simulacion'
import { SchoolShortcuts } from './SchoolShortcuts'
import { StudentHome } from './StudentHome'
import { TeacherGroups } from './TeacherGroups'

export function Panel() {
  const account = useAccount()
  return <>
    <h1 className="text-3xl font-extrabold break-words md:text-4xl">Hola, {account.nombre}</h1>
    <p className="mt-2 inline-block rounded-full bg-amarillo px-3 py-0.5 text-sm font-bold capitalize">{account.roles.join(', ')}</p>
    {isDemo(account.email) && <SchoolShortcuts teacher={account.permisos.includes('grupos.administrar')} />}
    {account.permisos.includes('aprendizaje.participar') && <StudentHome />}
    {account.permisos.includes('grupos.administrar') && <>
      <Link href="/panel/notas" className="press mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-amarillo px-5 font-bold text-azul">Ver la planilla de notas</Link>
      <TeacherGroups />
    </>}
  </>
}
