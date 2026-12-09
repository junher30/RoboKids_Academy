import type { Metadata } from 'next'
import { LoginExperience } from '@/login/LoginExperience'

export const metadata: Metadata = { title: 'Iniciar sesión' }

export default function LoginPage() {
  return <LoginExperience />
}
