'use client'

import { useAccount } from './account'
import { StudentHome } from './StudentHome'
import { TeacherGroups } from './TeacherGroups'

export function Panel() {
  const account = useAccount()
  return <>
    <p className="inline-block rounded-full bg-amarillo px-4 py-1 font-bold capitalize">{account.roles.join(', ')}</p>
    <h1 className="mt-3 text-3xl font-extrabold break-words md:text-4xl">Hola, {account.nombre}</h1>
    {account.permisos.includes('aprendizaje.participar') && <StudentHome />}
    {account.permisos.includes('grupos.administrar') && <TeacherGroups />}
  </>
}
