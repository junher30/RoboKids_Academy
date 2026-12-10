'use client'

import { redirect, useParams } from 'next/navigation'
import type { Project } from '@/api'
import { Load } from '@/components/Load'
import { Taller } from '@/taller3d/Taller'
import { useApi } from '@/useApi'

export default function Page() {
  const { id } = useParams<{ id: string }>()
  const { data, error, load } = useApi<Project>('/projects/' + id)
  if (data && data.tipo !== 'modelo3d') redirect((data.tipo === 'python' ? '/panel/python/' : '/panel/programar/') + id)
  return data ? <Taller key={id} project={data} /> : <Load error={error} retry={load} />
}
