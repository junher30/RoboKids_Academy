'use client'

import { Badge } from '@/components/Badge'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { dia, tituloDe, type Reconocimiento } from './admin/reconocimientos/Reconocer'

/** Insignias que la administración le ha entregado al docente. */
export function MisReconocimientos() {
  const { data, error, load } = useApi<Reconocimiento[]>('/recognitions/me')
  return <section className="mt-8 mb-10" aria-labelledby="mis-reconocimientos">
    <h2 id="mis-reconocimientos" className="text-2xl font-extrabold text-azul">Mis reconocimientos</h2>
    {!data ? <div className="mt-4"><Load error={error} retry={load} /></div> : data.length === 0
      ? <p className="mt-2">Aún no tienes reconocimientos. Cuando la administración te entregue uno, aparecerá aquí.</p>
      : <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.map((r, n) => <li key={r.id}
        className="celebrate flex flex-col items-center gap-3 rounded-2xl bg-marino p-6 text-center text-blanco" style={{ animationDelay: Math.min(n, 5) * 60 + 'ms' }}>
        <Badge design={r.tipo} earned className="w-44" />
        <div className="w-full min-w-0 break-words"><h3 className="text-lg font-bold">{tituloDe(r.tipo)}</h3>{r.motivo && <p>{r.motivo}</p>}
          <p className="text-sm">{r.autor}, {dia(r.fecha)}</p></div>
      </li>)}</ul>}
  </section>
}
