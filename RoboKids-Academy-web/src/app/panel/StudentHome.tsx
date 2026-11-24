'use client'

import Link from 'next/link'
import type { Assignment, KitSummary } from '@/api'
import { Load, Progress } from '@/components/Load'
import { useApi } from '@/useApi'

const sections = [
  ['/panel/programar', 'Programar', 'Mueve un robot conectando bloques.', 'bg-azul text-blanco'],
  ['/panel/kits', 'Armar y explorar', 'Conoce los kits y ármalos en 3D.', 'bg-purpura text-blanco'],
  ['/panel/actividades', 'Mis actividades', 'Mira lo que te asignó tu profesor.', 'bg-amarillo text-carbon'],
  ['/panel/logros', 'Mis logros', 'Revisa tus metas e insignias.', 'bg-naranja text-carbon'],
] as const

export function StudentHome() {
  const kits = useApi<KitSummary[]>('/kits')
  const learning = useApi<Assignment[]>('/learning')
  const pending = learning.data?.flatMap(a => a.actividades).filter(a => !a.entrega)
  const started = kits.data?.filter(k => k.completadas > 0)
  return <>
    <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{sections.map(([href, title, text, color]) =>
      <li key={href}><Link href={href} className={`block h-full rounded-2xl p-6 hover:outline-4 hover:outline-offset-2 hover:outline-purpura ${color}`}>
        <h2 className="text-2xl font-bold">{title}</h2><p className="mt-1 font-medium">{text}</p>
      </Link></li>)}
    </ul>
    <div className="mt-10 grid gap-10 md:grid-cols-2">
      <section>
        <h2 className="text-2xl font-bold">Mi avance</h2>
        <div className="mt-4 grid gap-5">
          {!kits.data ? <Load error={kits.error} retry={kits.load} /> : started?.length === 0 && <p>Completa la primera etapa de un kit para ver tu avance aquí.</p>}
          {started?.map(kit => <Link key={kit.id} href={'/panel/kits/' + kit.versionId} className="rounded-2xl border-2 border-gris p-5 hover:border-purpura">
            <Progress value={kit.completadas} max={kit.etapas} label={kit.titulo} /></Link>)}
        </div>
      </section>
      <section>
        <h2 className="text-2xl font-bold">Pendiente</h2>
        <div className="mt-4">
          {!pending ? <Load error={learning.error} retry={learning.load} /> : pending.length === 0 ? <p>No tienes actividades pendientes.</p>
            : <ul className="grid gap-3">{pending.map(a => <li key={a.id}><Link className="block rounded-2xl border-2 border-gris p-5 font-bold break-words hover:border-purpura" href="/panel/actividades">{a.titulo}</Link></li>)}</ul>}
        </div>
      </section>
    </div>
  </>
}
