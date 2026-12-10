'use client'

import { redirect, useParams } from 'next/navigation'
import type { Project } from '@/api'
import { PythonEditor } from '@/code/PythonEditor'
import { Editor } from '@/code/Editor'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'

export function EditorPage({ python = false }: { python?: boolean }) {
  const { id } = useParams<{ id: string }>()
  const { data, error, load } = useApi<Project>('/projects/' + id)
  if (data?.tipo === 'modelo3d') redirect('/panel/taller-3d/' + id)
  if (data && python !== (data.tipo === 'python')) redirect((python ? '/panel/programar/' : '/panel/python/') + id)
  if (data?.tipo === 'python') return <PythonEditor key={id} project={data} />
  return data ? <Editor key={id} project={data} /> : <Load error={error} retry={load} />
}
