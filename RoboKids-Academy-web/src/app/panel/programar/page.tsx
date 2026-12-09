import type { Metadata } from 'next'
import { Projects } from './Projects'

export const metadata: Metadata = { title: 'Programación por bloques' }

export default function Page() {
  return <Projects />
}
