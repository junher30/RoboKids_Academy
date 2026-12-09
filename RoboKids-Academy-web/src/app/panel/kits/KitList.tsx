'use client'

import Link from 'next/link'
import type { KitSummary } from '@/api'
import { Icon } from '@/components/Icon'
import { KitArt } from '@/components/KitArt'
import { Load, Progress } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount } from '../account'

const grounds = ['bg-azul/10', 'bg-amarillo/25', 'bg-naranja/15', 'bg-purpura/10']

export function KitList() {
  const student = useAccount().permisos.includes('aprendizaje.participar')
  const { data, error, load } = useApi<KitSummary[]>('/kits')
  return <>
    <h1 className="text-3xl font-extrabold md:text-4xl">Proyectos de aula</h1>
    <p className="mt-2 max-w-prose text-lg">Cada kit trae su cuento, videos, piezas, armado 3D y la ruta para construirlo.</p>
    <div className="mt-6">{!data ? <Load error={error} retry={load} /> : data.length === 0 && <p>Todavía no hay kits publicados.</p>}</div>
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{data?.map((kit, i) =>
      <li key={kit.id}><Link href={'/panel/kits/' + kit.versionId} className="lift group flex h-full flex-col overflow-hidden rounded-3xl border-2 border-gris hover:border-purpura">
        <span className={`grid h-52 place-items-center overflow-hidden p-4 ${grounds[i % grounds.length]}`}>
          {kit.imagen
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={kit.imagen} alt="" className="max-h-full max-w-full object-contain transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />
            : <KitArt category={kit.categoria} className="h-28 text-azul" />}
        </span>
        <div className="flex flex-1 flex-col gap-3 p-5">
          <p className="text-sm font-bold text-purpura">{kit.nivel} · {kit.categoria}</p>
          <h2 className="text-2xl font-extrabold break-words">{kit.titulo}</h2>
          <p className="flex-1">{kit.descripcion}</p>
          {kit.tieneArmado && <p className="flex items-center gap-2 text-sm font-semibold"><Icon name="cubo" className="size-5" /> Incluye armado 3D</p>}
          {student && (kit.completadas === kit.etapas ? <p className="flex items-center gap-2 font-bold text-purpura"><Icon name="check" /> Kit completado</p> : <Progress value={kit.completadas} max={kit.etapas} label="Etapas" />)}
        </div>
      </Link></li>)}
    </ul>
  </>
}
