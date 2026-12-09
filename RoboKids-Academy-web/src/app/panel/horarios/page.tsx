import type { Metadata } from 'next'
import { Horarios } from './Horarios'

export const metadata: Metadata = { title: 'Horarios' }

export default function Page() {
  return <Horarios />
}
