import type { Metadata } from 'next'
import { Importar } from './Importar'

export const metadata: Metadata = { title: 'Importar estudiantes' }

export default function Page() {
  return <section className="enter max-w-5xl"><Importar /></section>
}
