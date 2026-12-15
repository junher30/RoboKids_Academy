import { Badge } from '@/components/Badge'
import type { MiAcademico } from './datos'
import { insigniasEscolares } from './insignias'
import { botonSuave } from './ui'

/** Insignias por notas, responsabilidad y asignaturas. Aquí van las ganadas; las demás, con cómo conseguirlas, están en «Todas las insignias». */
export function InsigniasEscolares({ datos, verTodas }: { datos: MiAcademico; verTodas: () => void }) {
  const todas = insigniasEscolares(datos)
  const ganadas = todas.filter(i => i.periodos.length), faltan = todas.filter(i => !i.periodos.length)
  return <section className="mb-10" aria-labelledby="insignias-colegio">
    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
      <h2 id="insignias-colegio" className="text-2xl font-bold">Insignias del colegio</h2>
      <p className="font-semibold text-purpura">{ganadas.length} de {todas.length} ganadas</p>
    </div>
    <p className="mt-1">Se ganan con tus notas al cerrar cada periodo.</p>
    {ganadas.length > 0 && <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{ganadas.map((i, n) => <li key={i.design}
      className="celebrate flex flex-col items-center gap-3 rounded-2xl bg-marino p-6 text-center text-blanco" style={{ animationDelay: Math.min(n, 5) * 60 + 'ms' }}>
      <Badge design={i.design} earned className="w-44" />
      <div className="w-full min-w-0 break-words"><h3 className="text-lg font-bold">{i.titulo}</h3><p className="text-sm">Ganada en: {i.periodos.join(', ').toLowerCase()}</p></div>
    </li>)}</ul>}
    {faltan.length > 0 && <button onClick={verTodas} className={botonSuave + ' mt-4 bg-blanco'}>Ver cómo ganar {faltan.length === 1 ? 'la que falta' : `las ${faltan.length} que faltan`}</button>}
  </section>
}
