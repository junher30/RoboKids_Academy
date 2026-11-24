'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import type { KitDetail } from '@/api'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount } from '../../../account'

const Assembly = dynamic(() => import('@/assembly/Assembly').then(m => m.Assembly), { ssr: false, loading: () => <p role="status">Cargando el modelo…</p> })

export function AssemblyPage() {
  const { id } = useParams<{ id: string }>()
  const canSave = useAccount().permisos.includes('aprendizaje.participar')
  const { data, error, load } = useApi<KitDetail>('/kits/versions/' + id)
  if (!data) return <Load error={error} retry={load} />
  return <>
    <Link className="font-semibold text-azul underline hover:text-purpura" href={'/panel/kits/' + id}>Volver a la ruta</Link>
    <h1 className="mt-2 text-3xl font-extrabold break-words">Armado 3D: {data.titulo}</h1>
    {data.armado ? <Assembly kit={data} pieces={data.armado.pasos} canSave={canSave} /> : <p className="mt-4">Este kit no tiene armado 3D.</p>}
  </>
}
