'use client'

import { useState } from 'react'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import type { User } from '../cuentas/Cuentas'
import { Reconocer } from './Reconocer'

/** La administración elige un docente y le entrega reconocimientos. */
export function Reconocimientos() {
  const { data, error, load } = useApi<{ usuarios: User[] }>('/admin/users?rol=profesor&porPagina=300')
  const [id, setId] = useState('')
  const docentes = data?.usuarios.filter(u => u.gestionable)
  const docente = docentes?.find(u => u.id === id)
  return <>
    <h1 className="text-3xl font-extrabold text-azul md:text-4xl">Reconocimientos</h1>
    <p className="mt-2 max-w-prose text-lg">Entrega insignias a los docentes. Cada uno las ve en su inicio y en «Logros».</p>
    {!docentes ? <div className="mt-6"><Load error={error} retry={load} /></div> : docentes.length === 0
      ? <p className="mt-6 rounded-3xl bg-blanco p-6 text-lg">Aún no hay cuentas de docentes.</p>
      : <div className="mt-6 rounded-3xl bg-blanco p-6 shadow-[0_18px_40px_-24px_rgb(63_81_181/.5)]">
        <label className="block max-w-md font-semibold">Docente
          <select value={id} onChange={e => setId(e.target.value)} className="mt-1.5 block min-h-12 w-full rounded-xl border-2 border-carbon/40 bg-blanco px-4 font-normal">
            <option value="" disabled>Elige un docente</option>
            {docentes.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}
          </select>
        </label>
        {docente && <div className="enter mt-6 border-t-2 border-cielo pt-6" key={docente.id}><Reconocer docente={docente} /></div>}
      </div>}
  </>
}
