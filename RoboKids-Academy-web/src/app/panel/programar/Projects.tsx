'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { ApiError, api, type ProjectSummary } from '@/api'
import { Button } from '@/components/Button'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'

export function Projects() {
  const router = useRouter()
  const { data, error, load } = useApi<ProjectSummary[]>('/projects')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const titulo = new FormData(event.currentTarget).get('titulo')
    setBusy(true)
    setProblem('')
    try {
      const project = await api<{ id: string }>('/projects', { titulo, tipo: 'bloques' })
      router.push('/panel/programar/' + project.id)
    } catch (p) { setProblem(p instanceof ApiError ? p.message : 'No se pudo crear.'); setBusy(false) }
  }

  return <>
    <h1 className="text-3xl font-extrabold">Programar con bloques</h1>
    <p className="mt-2 text-lg">Crea un proyecto, conecta bloques y mira cómo se mueve el robot.</p>
    <form onSubmit={create} className="mt-6 flex max-w-xl flex-wrap items-end gap-3">
      <label className="flex-1 font-semibold">Nombre del proyecto
        <input name="titulo" required maxLength={80} className="mt-1.5 min-h-12 w-full rounded-xl border-2 border-carbon/60 px-4 font-normal" />
      </label>
      <Button variant="principal" disabled={busy}>Crear proyecto</Button>
      <p role="alert" className="w-full font-semibold empty:hidden">{problem}</p>
    </form>
    <h2 className="mt-10 text-2xl font-bold">Mis proyectos</h2>
    <div className="mt-4">{!data ? <Load error={error} retry={load} /> : data.length === 0 && <p>Aún no tienes proyectos.</p>}</div>
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data?.map(p =>
      <li key={p.id}><Link href={'/panel/programar/' + p.id} className="block rounded-2xl border-2 border-gris p-5 hover:border-purpura">
        <h3 className="text-lg font-bold break-words">{p.titulo}</h3><p className="text-sm">Creado el {new Date(p.createdAt).toLocaleDateString('es-CO')}</p>
      </Link></li>)}</ul>
  </>
}
