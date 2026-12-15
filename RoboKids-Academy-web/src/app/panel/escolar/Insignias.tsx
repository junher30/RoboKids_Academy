'use client'

import type { RewardsData } from '@/api'
import { Badge } from '@/components/Badge'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'

const date = (value: string) => new Date(value).toLocaleDateString('es-CO')

/** Insignias y metas de las actividades de Robótica. Se muestran en Logros de la plataforma escolar. */
export function Insignias() {
  const { data, error, load } = useApi<RewardsData>('/rewards/me')
  const pending = data?.metas.filter(m => !m.alcanzadaAt) ?? []
  const reached = data?.metas.filter(m => m.alcanzadaAt) ?? []
  return <>
    {!data ? <div className="mt-6"><Load error={error} retry={load} /></div> : <>
      <section className="mt-8">
        <h2 className="text-2xl font-bold">Insignias de Robótica</h2>
        {data.insignias.length === 0 && <p className="mt-3">Cuando tu profesor valide una meta, tu insignia aparecerá aquí.</p>}
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.insignias.map((i, n) => <li key={i.id} className="celebrate flex flex-col items-center gap-3 rounded-2xl bg-marino p-6 text-center text-blanco" style={{ animationDelay: Math.min(n, 5) * 60 + 'ms' }}>
          <Badge name={i.nombre} earned className="w-44" />
          <div className="w-full min-w-0 break-words"><h3 className="text-lg font-bold">{i.nombre}</h3><p>{i.meta}</p><p className="text-sm">Obtenida el {date(i.otorgadaAt)}</p></div>
        </li>)}</ul>
      </section>
      <section className="mt-10">
        <h2 className="text-2xl font-bold">Metas de Robótica pendientes</h2>
        {pending.length === 0 && <p className="mt-3">No tienes metas pendientes.</p>}
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{pending.map(m => <li key={m.id} className="flex items-center gap-4 border-t-2 border-gris py-5">
          <Badge name={m.insignia ?? m.nombre} earned={false} />
          <div className="min-w-0 break-words"><h3 className="text-lg font-bold">{m.nombre}</h3><p>Actividad: {m.actividad}</p>{m.insignia && <p className="text-sm">Insignia: {m.insignia}</p>}</div>
        </li>)}</ul>
      </section>
      {reached.length > 0 && <section className="mt-10">
        <h2 className="text-2xl font-bold">Metas alcanzadas</h2>
        <ul className="mt-4 grid gap-2">{reached.map(m => <li key={m.id} className="break-words"><strong>{m.nombre}</strong>, el {date(m.alcanzadaAt!)}</li>)}</ul>
      </section>}
    </>}
  </>
}
