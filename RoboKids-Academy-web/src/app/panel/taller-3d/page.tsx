'use client'
import { useAccount } from '../account'
import { Projects } from '../programar/Projects'

export default function Page() {
  const account = useAccount()
  if (!account.permisos.includes('aprendizaje.participar')) return <p>El Taller 3D está disponible para estudiantes.</p>
  return <Projects tipo="modelo3d" />
}
