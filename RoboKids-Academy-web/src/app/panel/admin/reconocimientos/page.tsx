import type { Metadata } from 'next'
import { Reconocimientos } from './Reconocimientos'

export const metadata: Metadata = { title: 'Reconocimientos' }

export default function Page() {
  return <section className="enter max-w-5xl"><Reconocimientos /></section>
}
