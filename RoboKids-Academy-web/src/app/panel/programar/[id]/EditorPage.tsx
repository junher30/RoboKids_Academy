'use client'

import { useParams } from 'next/navigation'
import type { Project } from '@/api'
import { Editor } from '@/code/Editor'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'

export function EditorPage() {
  const { id } = useParams<{ id: string }>()
  const { data, error, load } = useApi<Project>('/projects/' + id)
  return data ? <Editor key={id} project={data} /> : <Load error={error} retry={load} />
}
