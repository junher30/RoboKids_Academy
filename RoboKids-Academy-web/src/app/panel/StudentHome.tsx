'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import type { Assignment, KitSummary, RewardsData } from '@/api'
import { Badge } from '@/components/Badge'
import { GradeChip, formatGrade, performance } from '@/components/Grade'
import { buttonClass } from '@/components/Button'
import { KitArt } from '@/components/KitArt'
import { Load, Progress } from '@/components/Load'
import { Stage } from '@/code/Stage'
import { crearEscena, retos } from '@/code/retos'
import { useApi } from '@/useApi'

export function StudentHome() {
  const kits = useApi<KitSummary[]>('/kits')
  const learning = useApi<Assignment[]>('/learning')
  const rewards = useApi<RewardsData>('/rewards/me')
  const escena = useMemo(() => crearEscena(retos[3]), [])
  const pending = learning.data?.flatMap(a => a.actividades.map(task => ({ ...task, grupo: a.grupo }))).filter(a => !a.entrega)
  const started = kits.data?.filter(k => k.completadas > 0 && k.completadas < k.etapas)
  const next = started?.[0] ?? kits.data?.find(k => k.tieneArmado && k.completadas === 0) ?? kits.data?.find(k => k.completadas === 0)

  const notas = learning.data?.flatMap(a => a.actividades.flatMap(t => t.entrega?.evaluacion?.nota != null ? [t.entrega.evaluacion.nota] : []))
  const avg = notas?.length ? Math.round(notas.reduce((x, y) => x + y, 0) / notas.length * 10) / 10 : null
  const recent = learning.data?.flatMap(a => a.actividades.map(t => ({ ...t, kit: a.kit ?? a.grupo })))
    .filter(t => t.entrega?.evaluacion?.nota != null).sort((x, y) => y.entrega!.enviadaAt.localeCompare(x.entrega!.enviadaAt)).slice(0, 3)
  const reviewing = learning.data?.flatMap(a => a.actividades).filter(t => t.entrega && !t.entrega.evaluacion).length

  return <>
    {avg !== null && <section aria-labelledby="mis-notas" className="enter mt-6 grid gap-5 rounded-3xl bg-blanco p-6 shadow-[0_18px_40px_-24px_rgb(63_81_181/.5)] md:grid-cols-[14rem_1fr]">
      <div className="flex items-center gap-4 md:flex-col md:items-start">
        <span className="grid size-20 place-items-center rounded-3xl bg-amarillo text-3xl font-extrabold text-carbon tabular-nums">{formatGrade(avg)}</span>
        <div>
          <h2 id="mis-notas" className="text-xl font-extrabold text-azul">Mi promedio</h2>
          <p className="font-semibold text-purpura">Desempeño {performance(avg).toLowerCase()}</p>
          <p className="text-sm">{notas!.length} con nota{reviewing ? `, ${reviewing} en revisión` : ''}{pending?.length ? `, ${pending.length} por entregar` : ''}</p>
        </div>
      </div>
      <div>
        <h3 className="font-bold">Últimas notas</h3>
        <ul className="mt-2 divide-y-2 divide-cielo">{recent!.map(t => <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
          <span className="min-w-0"><span className="block font-semibold break-words">{t.titulo}</span><span className="text-sm text-carbon/75">{t.kit}</span></span>
          <GradeChip nota={t.entrega!.evaluacion!.nota!} className="mr-0" />
        </li>)}</ul>
        <Link href="/panel/escolar/notas" className="mt-2 inline-flex min-h-11 items-center font-bold text-azul underline underline-offset-4 hover:text-purpura">Ver todas mis notas</Link>
      </div>
    </section>}
    {!kits.data ? <div className="mt-6"><Load error={kits.error} retry={kits.load} /></div> : next && <section className="enter mt-6 grid overflow-hidden rounded-3xl bg-azul text-blanco md:grid-cols-[1fr_20rem]">
      <div className="p-7 sm:p-10">
        <p className="font-semibold">{next.completadas ? `${next.completadas} de ${next.etapas} etapas completadas` : `${next.etapas} etapas`}</p>
        <h2 className="mt-1 text-3xl font-extrabold text-balance break-words">{next.completadas ? 'Continúa con' : 'Empieza con'} {next.titulo}</h2>
        <p className="mt-2 max-w-prose text-lg">{next.descripcion}</p>
        <Link href={'/panel/kits/' + next.versionId} className="press mt-6 inline-flex min-h-12 items-center rounded-xl bg-amarillo px-6 text-lg font-bold text-carbon hover:bg-blanco">{next.completadas ? 'Continuar el kit' : 'Empezar el kit'}</Link>
      </div>
      <div className="hidden place-items-center bg-purpura p-6 md:grid"><KitArt category={next.categoria} className="w-full" /></div>
    </section>}

    <section className="mt-10 grid items-center gap-6 rounded-3xl border-2 border-gris p-6 sm:p-8 md:grid-cols-[1fr_1.1fr]">
      <div>
        <h2 className="text-2xl font-extrabold">Programa tu robot</h2>
        <p className="mt-2 text-lg">Conecta bloques para llevarlo a la meta. Hay {retos.length} retos.</p>
        <Link href="/panel/programar" className={buttonClass('principal', 'mt-5')}>Abrir mis proyectos</Link>
      </div>
      <div className="mx-auto w-full max-w-md"><Stage escena={escena} estado={escena.inicio} /></div>
    </section>

    <div className="mt-10 grid gap-10 md:grid-cols-2">
      <section>
        <h2 className="text-2xl font-extrabold">Actividades por entregar</h2>
        {!pending ? <div className="mt-4"><Load error={learning.error} retry={learning.load} /></div> : pending.length === 0 ? <p className="mt-3">No tienes actividades por entregar.</p>
          : <ul className="mt-3 divide-y-2 divide-gris border-y-2 border-gris">{pending.map(a => <li key={a.id}>
            <Link className="group block py-4" href="/panel/actividades"><span className="font-bold break-words underline-offset-4 group-hover:text-purpura group-hover:underline">{a.titulo}</span><span className="block text-sm">{a.grupo}</span></Link>
          </li>)}</ul>}
      </section>
      <section>
        <h2 className="text-2xl font-extrabold">Mis insignias</h2>
        {!rewards.data ? <div className="mt-4"><Load error={rewards.error} retry={rewards.load} /></div>
          : rewards.data.insignias.length === 0 ? <p className="mt-3">Entrega una actividad con meta para ganar tu primera insignia.</p>
          : <ul className="mt-4 flex flex-wrap gap-4">{rewards.data.insignias.slice(0, 4).map(i => <li key={i.id} className="w-24 text-center text-sm font-semibold break-words"><span className="flex justify-center"><Badge earned /></span>{i.nombre}</li>)}</ul>}
        <Link href="/panel/escolar/logros" className="mt-3 inline-flex min-h-11 items-center font-bold text-azul underline underline-offset-4 hover:text-purpura">Ver mis logros</Link>
      </section>
    </div>

    {started && started.length > 1 && <section className="mt-10">
      <h2 className="text-2xl font-extrabold">Otros kits empezados</h2>
      <ul className="mt-4 grid gap-6 md:grid-cols-2">{started.slice(1).map(kit => <li key={kit.id}><Link href={'/panel/kits/' + kit.versionId} className="block hover:text-purpura"><Progress value={kit.completadas} max={kit.etapas} label={kit.titulo} /></Link></li>)}</ul>
    </section>}
  </>
}
