'use client'
import { useAccount } from '../account'
import { Projects } from '../programar/Projects'
import { PythonEditor } from '@/code/PythonEditor'

export default function Page() {
  const account = useAccount()
  if (!account.permisos.includes('aprendizaje.participar')) return <p>El laboratorio está disponible para estudiantes.</p>
  return <><PythonEditor/><Projects tipo="python"/></>
}
