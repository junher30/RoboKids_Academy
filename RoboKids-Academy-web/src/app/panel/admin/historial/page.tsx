import type { Metadata } from 'next'
import { Historial } from './Historial'

export const metadata: Metadata = { title: 'Historial' }

export default function Page() {
  return <section className="enter max-w-5xl"><Historial /></section>
}
