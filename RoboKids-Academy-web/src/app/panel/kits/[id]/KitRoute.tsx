'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { ApiError, api, type KitDetail } from '@/api'
import { Button, buttonClass } from '@/components/Button'
import { Icon } from '@/components/Icon'
import { KitArt } from '@/components/KitArt'
import { Load, Progress } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount } from '../../account'

const kinds: Record<string, string> = {
  contextualizacion: 'Cuento', 'saberes-previos': 'Saberes previos', video: 'Video', saberes: 'Saberes', componentes: 'Piezas', arte: 'Arte',
  juego: 'Juego', construccion: 'Construcción', experimentacion: 'Experimento', evidencias: 'Evidencias', exploracion: 'Exploración', logica: 'Contar y comparar', matematicas: 'Matemáticas',
  lenguaje: 'Lenguaje', convivencia: 'Convivencia', diseno: 'Diseño', autoevaluacion: 'Autoevaluación',
}
// Solo se admiten enlaces de YouTube; el reproductor no se inserta en la página.
const youtube = (url: string) => /^https:\/\/(www\.)?youtube\.com\/watch\?v=[\w-]{6,}$/.test(url)

export function KitRoute() {
  const { id } = useParams<{ id: string }>()
  const { data, error, load } = useApi<KitDetail>('/kits/versions/' + id)
  const { permisos } = useAccount()
  const student = permisos.includes('aprendizaje.participar')
  const [selected, select] = useState('')
  const [busy, setBusy] = useState(false)
  const [justDone, setJustDone] = useState('')
  const [problem, setProblem] = useState('')
  if (!data) return <Load error={error} retry={load} />
  const stage = data.etapas.find(e => e.id === selected) ?? data.etapas.find(e => !e.completada) ?? data.etapas[0]
  const next = data.etapas[data.etapas.indexOf(stage) + 1]
  const done = data.etapas.filter(e => e.completada).length

  async function mark(completada: boolean) {
    setBusy(true)
    setProblem('')
    try {
      await api(`/kits/stages/${stage.id}/progress`, { completada }, 'PUT')
      setJustDone(completada ? stage.id : '')
      select(completada && next ? next.id : stage.id)
      await load()
    } catch (p) { setProblem(p instanceof ApiError ? p.message : 'No se pudo guardar.') } finally { setBusy(false) }
  }

  return <>
    <header className="grid items-center gap-6 overflow-hidden rounded-3xl bg-azul text-blanco md:grid-cols-[1fr_22rem]">
      <div className="p-7 sm:p-10">
        <p className="font-semibold">Proyecto de aula · {data.nivel} · {data.categoria}</p>
        <h1 className="mt-1 text-4xl font-extrabold break-words md:text-5xl">{data.titulo}</h1>
        <p className="mt-3 max-w-prose text-lg">{data.descripcion}</p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          {data.armado && <Link href={`/panel/kits/${id}/armado`} className="press inline-flex min-h-12 items-center gap-2 rounded-xl bg-amarillo px-5 font-bold text-carbon hover:bg-blanco"><Icon name="cubo" className="size-5" /> Abrir armado 3D</Link>}
          {student && <div className="w-56"><Progress value={done} max={data.etapas.length} label="Etapas completadas" /></div>}
        </div>
      </div>
      <div className="grid h-full min-h-56 place-items-center bg-blanco p-5">
        {data.imagen
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={data.imagen} alt={`Modelo terminado de ${data.titulo}`} className="max-h-72 w-full object-contain" />
          : <KitArt category={data.categoria} className="w-full text-azul" />}
      </div>
    </header>
    {data.objetivos && <section className="mt-8 max-w-4xl"><h2 className="text-xl font-extrabold">Propósitos de aprendizaje</h2><p className="mt-2 text-lg">{data.objetivos}</p></section>}

    <div className="mt-10 grid items-start gap-8 md:grid-cols-[18rem_1fr]">
      <nav aria-label="Etapas" className="min-w-0 md:sticky md:top-4"><ol className="-mx-5 flex gap-1 overflow-x-auto px-5 pb-2 md:mx-0 md:block md:overflow-visible md:p-0">{data.etapas.map((e, i) =>
        <li key={e.id} className="relative shrink-0">
          {i > 0 && <span aria-hidden="true" className={`absolute top-[-0.5rem] left-[1.9375rem] hidden h-4 w-0.5 md:block ${data.etapas[i - 1].completada ? 'bg-purpura' : 'bg-gris'}`} />}
          <button onClick={() => select(e.id)} aria-current={e === stage ? 'step' : undefined}
            className={`press relative flex min-h-12 w-full items-center gap-3 rounded-xl px-4 py-1 text-left whitespace-nowrap hover:text-purpura md:whitespace-normal ${e === stage ? 'bg-purpura/10 font-extrabold text-purpura' : 'font-semibold'}`}>
            <span className={`grid size-8 shrink-0 place-items-center rounded-full border-2 font-bold ${e.completada ? 'border-purpura bg-purpura text-blanco' : e === stage ? 'border-purpura bg-blanco' : 'border-gris bg-blanco text-carbon'}`}>{e.completada ? <Icon name="check" className="size-5" draw={e.id === justDone} /> : e.orden}</span>
            <span><span className="block text-xs font-bold tracking-wide text-carbon/70">{kinds[e.tipo] ?? 'Etapa'}</span>{e.titulo}</span>
            {e.completada && <span className="sr-only">completada</span>}
          </button></li>)}</ol></nav>

      {stage && <article aria-live="polite" className="min-w-0 rounded-3xl border-2 border-gris p-6 sm:p-9"><div key={stage.id} className="enter">
        <p className="font-bold text-purpura">Etapa {stage.orden} de {data.etapas.length} · {kinds[stage.tipo] ?? 'Etapa'}</p>
        <h2 className="mt-1 text-3xl font-extrabold">{stage.titulo}</h2>
        <div className={`mt-4 grid gap-6 ${stage.imagen ? 'lg:grid-cols-[1fr_16rem]' : ''}`}>
          <div>{stage.contenido.split('\n\n').map((p, i) => <p key={i} className="mt-3 max-w-prose text-lg break-words first:mt-0">{p}</p>)}</div>
          {stage.imagen && <div className="grid place-items-center self-start rounded-2xl bg-gris/40 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={stage.imagen} alt="" className="max-h-64 w-full object-contain" />
          </div>}
        </div>
        {stage.video && youtube(stage.video) && <a href={stage.video} target="_blank" rel="noreferrer"
          className="press mt-6 flex max-w-xl items-center gap-4 rounded-2xl bg-carbon p-4 text-blanco hover:bg-purpura">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-rojo"><Icon name="video" className="size-7" /></span>
          <span><span className="block text-lg font-bold">Ver el video en YouTube</span><span className="block text-sm">Se abre en una pestaña nueva. Revísalo con tu docente.</span></span>
        </a>}
        {stage.tipo === 'construccion' && data.armado && <Link href={`/panel/kits/${id}/armado`} className={buttonClass('cta', 'mt-6')}><Icon name="cubo" className="size-5" /> Practicar en el armado 3D</Link>}
        {student && <div className="mt-8 flex flex-wrap items-center gap-4 border-t-2 border-gris pt-6">{stage.completada
          ? <Button variant="contorno" disabled={busy} onClick={() => mark(false)}>Marcar como pendiente</Button>
          : <Button variant="principal" disabled={busy} onClick={() => mark(true)}>Completé esta etapa</Button>}
          {next && <button className="min-h-11 font-bold text-azul underline underline-offset-4 hover:text-purpura" onClick={() => select(next.id)}>Siguiente: {next.titulo}</button>}</div>}
        <p role="alert" className="mt-3 font-semibold empty:hidden">{problem}</p>
      </div></article>}
    </div>

    {data.materiales.length > 0 && <section className="mt-14">
      <h2 className="text-2xl font-extrabold">Piezas del kit</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.materiales.map(m => <li key={m.id} className="flex gap-4 rounded-2xl border-2 border-gris p-4">
        {m.imagen
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={m.imagen} alt="" className="size-20 shrink-0 rounded-xl bg-gris/40 object-contain p-1" />
          : <span aria-hidden="true" className="grid size-20 shrink-0 place-items-center rounded-xl bg-azul/10 text-2xl font-extrabold text-azul">{m.cantidad}</span>}
        <div className="min-w-0"><h3 className="text-lg font-bold break-words">{m.cantidad} × {m.nombre}</h3><p>{m.funcion}.</p>
          {m.seguridad && <p className="mt-2 rounded-lg bg-amarillo p-2 text-sm font-semibold">Seguridad: {m.seguridad}</p>}</div>
      </li>)}</ul>
    </section>}

    {data.guiaDocente && permisos.includes('grupos.administrar') && <section className="mt-14 rounded-3xl bg-gris/40 p-6 sm:p-9">
      <h2 className="text-2xl font-extrabold">Guía para el docente</h2>
      {data.guiaDocente.split('\n\n').map((p, i) => <p key={i} className="mt-3 max-w-prose text-lg">{p}</p>)}
    </section>}
  </>
}
