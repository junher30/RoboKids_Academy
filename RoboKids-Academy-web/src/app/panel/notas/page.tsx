import type { Metadata } from 'next'
import { Grades } from '../escolar/Grades'

export const metadata: Metadata = { title: 'Notas' }

export default function Page() {
  return <section className="enter max-w-5xl">
    <h1 className="text-3xl font-extrabold text-azul md:text-4xl">Notas</h1>
    <p className="mt-2 text-lg">Notas de IA y Mecatrónica en este año escolar.</p>
    <Grades />
  </section>
}
