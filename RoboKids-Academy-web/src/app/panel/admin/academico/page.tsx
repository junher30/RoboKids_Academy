import type { Metadata } from 'next'
import { Estructura } from './Estructura'

export const metadata: Metadata = { title: 'Estructura académica' }

export default function Page() {
  return <section className="enter max-w-5xl"><Estructura /></section>
}
