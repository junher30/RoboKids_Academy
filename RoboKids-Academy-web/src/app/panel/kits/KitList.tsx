'use client'

import Link from 'next/link'
import type { KitSummary } from '@/api'
import { Load, Progress } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount } from '../account'

const colors = ['bg-azul', 'bg-rojo', 'bg-naranja', 'bg-purpura']

export function KitList() {
  const student = useAccount().permisos.includes('aprendizaje.participar')
  const { data, error, load } = useApi<KitSummary[]>('/kits')
  return <>
    <h1 className="text-3xl font-extrabold">Kits</h1>
    <div className="mt-6">{!data ? <Load error={error} retry={load} /> : data.length === 0 && <p>Todavía no hay kits publicados.</p>}</div>
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data?.map((kit, i) =>
      <li key={kit.id}><Link href={'/panel/kits/' + kit.versionId} className="flex h-full flex-col overflow-hidden rounded-2xl border-2 border-gris hover:border-purpura">
        {/* Marcador hasta disponer de la imagen del kit. */}
        <span aria-hidden="true" className={`grid h-32 place-items-center text-6xl font-extrabold text-blanco ${colors[i % colors.length]}`}>{kit.titulo[0]}</span>
        <div className="flex flex-1 flex-col gap-3 p-5">
          <h2 className="text-xl font-bold break-words">{kit.titulo}</h2>
          <p className="flex-1">{kit.descripcion}</p>
          <p className="text-sm font-semibold">{kit.categoria}, nivel {kit.nivel.toLowerCase()}{kit.tieneArmado && ', con armado 3D'}</p>
          {student && <Progress value={kit.completadas} max={kit.etapas} label="Etapas" />}
        </div>
      </Link></li>)}
    </ul>
  </>
}
