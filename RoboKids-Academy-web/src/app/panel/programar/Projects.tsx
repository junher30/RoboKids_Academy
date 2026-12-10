'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { ApiError, api, type ProjectSummary } from '@/api'
import { Button } from '@/components/Button'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'

export function Projects({ tipo = 'bloques' }: { tipo?: 'bloques' | 'python' | 'modelo3d' }) {
  const router = useRouter()
  const { data, error, load } = useApi<ProjectSummary[]>('/projects')
  const base = { bloques: '/panel/programar/', python: '/panel/python/', modelo3d: '/panel/taller-3d/' }[tipo]
  const proyectos = data?.filter(p => p.tipo === tipo)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setProblem('')
    try {
      const project = await api<{ id: string }>('/projects', { titulo: form.get('titulo'), tipo })
      router.push(base + project.id)
    } catch (p) { setProblem(p instanceof ApiError ? p.message : 'No se pudo crear.'); setBusy(false) }
  }

  return <>
    {tipo === 'bloques' && <h1 className="text-3xl font-extrabold">Programación por bloques</h1>}
    {tipo === 'python' && <h2 className="mt-10 text-2xl font-bold">Proyectos de Python</h2>}
    {tipo === 'modelo3d' && <>
      <h1 className="text-3xl font-extrabold">Taller 3D</h1>
      <p className="mt-2 max-w-prose text-lg">Construye figuras en 3D con formas básicas: añádelas al plano, muévelas, gíralas, cámbiales el tamaño y agrúpalas. Puedes descargar tu modelo en STL para imprimirlo.</p>
    </>}
    <form onSubmit={create} className="mt-6 flex max-w-xl flex-wrap items-end gap-3">
      <label className="flex-1 font-semibold">{tipo === 'modelo3d' ? 'Nombre del modelo' : 'Nombre del proyecto'}
        <input name="titulo" required maxLength={80} className="mt-1.5 min-h-12 w-full rounded-xl border-2 border-carbon/60 px-4 font-normal" />
      </label>
      <Button variant="principal" disabled={busy}>Crear proyecto</Button>
      <p role="alert" className="w-full font-semibold empty:hidden">{problem}</p>
    </form>
    <h2 className="mt-10 text-2xl font-bold">{tipo === 'modelo3d' ? 'Mis modelos' : 'Mis proyectos'}</h2>
    <div className="mt-4">{!data ? <Load error={error} retry={load} /> : proyectos?.length === 0 && <p>Aún no tienes proyectos.</p>}</div>
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{proyectos?.map(p =>
      <li key={p.id}><Link href={base + p.id} className="lift block h-full rounded-2xl border-2 border-gris p-5 hover:border-purpura">
        {p.tipo === 'modelo3d' ? <span aria-hidden="true" className="mb-4 flex items-end gap-1"><span className="size-8 rounded bg-rojo" /><span className="size-10 rounded-full bg-azul" /><span className="h-6 w-8 [clip-path:polygon(50%_0,100%_100%,0_100%)] bg-amarillo" /></span> : p.tipo === 'python' ? <code className="mb-4 block font-bold text-purpura">Python · .py</code> : <span aria-hidden="true" className="mb-4 grid gap-1"><span className="h-3 w-16 rounded bg-carbon" /><span className="h-3 w-28 rounded bg-azul" /><span className="h-3 w-24 rounded bg-rojo" /><span className="ml-3 h-3 w-20 rounded bg-azul" /></span>}
        <h3 className="text-lg font-bold break-words">{p.titulo}</h3><p className="text-sm">Creado el {new Date(p.createdAt).toLocaleDateString('es-CO')}</p>
      </Link></li>)}</ul>
  </>
}
