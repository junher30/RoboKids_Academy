'use client'

import Link from 'next/link'
import type { RewardsData } from '@/api'
import { Badge } from '@/components/Badge'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import type { MiAcademico } from './escolar/academico/datos'
import { insigniasEscolares } from './escolar/academico/insignias'

const item = 'w-28 text-center text-sm font-semibold break-words'

/** Insignias ganadas por el estudiante, al comienzo de su inicio: las del colegio y las de Robótica. */
export function StudentBadges() {
  const rewards = useApi<RewardsData>('/rewards/me')
  const academic = useApi<MiAcademico>('/academic/me')
  const school = academic.data ? insigniasEscolares(academic.data).filter(i => i.periodos.length) : []
  const robotics = rewards.data?.insignias ?? []
  const pending = rewards.data && academic.data ? null : !rewards.data && rewards.error ? rewards : !academic.data && academic.error ? academic : rewards.data ? academic : rewards
  return <section className="mt-6 rounded-3xl bg-blanco p-6 shadow-[0_18px_40px_-24px_rgb(63_81_181/.5)]" aria-labelledby="mis-insignias">
    <div className="flex flex-wrap items-center justify-between gap-x-4">
      <h2 id="mis-insignias" className="text-2xl font-extrabold text-azul">Mis insignias</h2>
      <Link href="/panel/escolar/logros" className="inline-flex min-h-11 items-center font-bold text-azul underline underline-offset-4 hover:text-purpura">Ver mis logros</Link>
    </div>
    {school.length + robotics.length > 0 && <ul className="mt-3 flex flex-wrap gap-4">
      {school.map(i => <li key={i.design} className={item}><Badge design={i.design} earned />{i.titulo}</li>)}
      {robotics.slice(0, 6).map(i => <li key={i.id} className={item}><Badge name={i.nombre} earned />{i.nombre}</li>)}
    </ul>}
    {pending ? <div className="mt-3"><Load error={pending.error} retry={pending.load} /></div>
      : school.length + robotics.length === 0 && <p className="mt-2">Gana insignias con tus notas de cada periodo y con las metas de Robótica.</p>}
  </section>
}
