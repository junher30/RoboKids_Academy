'use client'

import { useAccount } from './account'
import { StudentHome } from './StudentHome'
import { TeacherGroups } from './TeacherGroups'

export function Panel() {
  const account = useAccount()
  return <>
    <h1 className="text-3xl font-extrabold break-words md:text-4xl">Hola, {account.nombre}</h1>
    <p className="mt-2 inline-block rounded-full bg-amarillo px-3 py-0.5 text-sm font-bold capitalize">{account.roles.join(', ')}</p>
    {account.permisos.includes('aprendizaje.participar') && <StudentHome />}
    {account.permisos.includes('grupos.administrar') && <TeacherGroups />}
  </>
}
