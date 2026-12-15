'use client'

import { useState, type ReactNode } from 'react'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { Vacio, campo } from './academico/ui'

export type CursoVisible = { id: string; nombre: string; dirige: boolean; dicta: boolean }

/** Elige uno de los cursos de la cuenta: todos para la administración; los que dicta o dirige, para el docente. */
export function ElegirCurso({ children }: { children: (curso: CursoVisible) => ReactNode }) {
  const { data, error, load } = useApi<{ cursos: CursoVisible[] }>('/academic/schedule')
  const [id, setId] = useState('')
  if (!data) return <Load error={error} retry={load} />
  const curso = data.cursos.find(c => c.id === id) ?? data.cursos.find(c => c.dirige) ?? data.cursos[0]
  if (!curso) return <Vacio>Aún no hay cursos asignados a tu cuenta.</Vacio>
  return <div className="grid gap-6">
    {data.cursos.length > 1 && <label className="max-w-sm font-semibold">Curso
      <select value={curso.id} onChange={e => setId(e.target.value)} className={campo}>{data.cursos.map(c => <option key={c.id} value={c.id}>{c.nombre}{c.dirige ? ' · director' : ''}</option>)}</select>
    </label>}
    <div key={curso.id} className="grid gap-6">{children(curso)}</div>
  </div>
}
