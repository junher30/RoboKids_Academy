import type { Metadata } from 'next'
import { Cuentas } from './Cuentas'

export const metadata: Metadata = { title: 'Cuentas y permisos' }

export default function Page() {
  return <section className="enter max-w-5xl"><Cuentas /></section>
}
