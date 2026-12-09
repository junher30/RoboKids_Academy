'use client'

import Link from 'next/link'
import { useState } from 'react'
import { api, type Project } from '@/api'
import { Button } from '@/components/Button'

import { Consola } from '@/python/Consola'
import { lecciones } from '@/python/lecciones'

export function PythonEditor({ project }: { project?: Project }) {
  const [codigo, editar] = useState(project?.contenido?.codigo ?? lecciones[0].codigo)
  const [version, actualizarVersion] = useState(project?.version ?? 0)
  const [guardado, registrar] = useState(project?.contenido?.codigo)
  const [ocupado, esperar] = useState(false)
  const [error, informar] = useState('')

  async function guardar() {
    if (!project) return
    esperar(true)
    informar('')
    try {
      const result = await api<{ version: number }>('/projects/' + project.id + '/versions',
        { expectedVersion: version, contenido: { codigo } }, 'PUT')
      actualizarVersion(result.version)
      registrar(codigo)
    } catch (e) { informar(e instanceof Error ? e.message : 'No se pudo guardar el programa.') }
    finally { esperar(false) }
  }

  function descargar() {
    const url = URL.createObjectURL(new Blob([codigo], { type: 'text/plain;charset=utf-8' }))
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = 'programa.py'
    enlace.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <section className="mx-auto max-w-4xl space-y-5">
    {project && <Link href="/panel/python" className="font-bold underline">Volver a Python</Link>}
    <h1 className="text-3xl font-extrabold">{project?.titulo ?? 'Laboratorio de Python'}</h1>
    <Consola codigo={codigo} editar={editar}/>
    <div className="flex flex-wrap items-center gap-3">
      {project && <Button variant="principal" disabled={ocupado || codigo === guardado} onClick={guardar}>Guardar versión</Button>}
      <Button variant="contorno" onClick={descargar}>Descargar .py</Button>
      {project && <span role="status">{ocupado ? 'Guardando…' : codigo === guardado ? 'Versión ' + version + ' guardada' : 'Cambios sin guardar'}</span>}
    </div>
    {error && <p role="alert">{error}</p>}
  </section>
}
