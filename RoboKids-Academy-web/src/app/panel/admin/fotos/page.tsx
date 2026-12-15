import type { Metadata } from 'next'
import { Fotos } from './Fotos'

export const metadata: Metadata = { title: 'Fotos por autorizar' }

export default function Page() {
  return <section className="enter max-w-5xl"><Fotos /></section>
}
