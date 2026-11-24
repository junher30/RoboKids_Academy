import type { Metadata } from 'next'
import { AssemblyPage } from './AssemblyPage'

export const metadata: Metadata = { title: 'Armado 3D' }

export default function Page() {
  return <AssemblyPage />
}
