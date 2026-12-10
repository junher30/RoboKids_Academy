'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ApiError, api, type Project } from '@/api'
import { miniaturas } from './formas'
import { Escena, type EscenaApi, type Modo } from './Escena'
import {
  COLORES, FORMAS, MAX_PIEZAS, agrupar, cambiar, crearPieza, desagrupar, deshacer, duplicar, eliminar, expandir, iniciar, leer, mover,
  registrar, rehacer, type Forma, type Historial, type Modelo, type Vec3,
} from './modelo'
import { ViewCube } from './ViewCube'

const herramienta = 'press inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold hover:bg-azul/10 disabled:opacity-40 aria-pressed:bg-azul aria-pressed:text-blanco'
const campo = 'min-h-10 w-full min-w-0 rounded-lg border-2 border-carbon/30 bg-blanco px-2 text-right tabular-nums'
const ejes = ['X', 'Y', 'Z'] as const
const formato = (n: number) => String(Math.round(n * 10) / 10)

/** Editor del Taller 3D: construir figuras con formas básicas, al estilo de los editores 3D escolares. */
export function Taller({ project }: { project: Project }) {
  const escena = useRef<EscenaApi>(null)
  const [historial, setHistorial] = useState<Historial>(() => iniciar(leer(project.contenido)))
  const [seleccion, setSeleccion] = useState<string[]>([])
  const [modo, setModo] = useState<Modo>('mover')
  const [ajustar, setAjustar] = useState(true)
  const [camara, setCamara] = useState('')
  const [fotos, setFotos] = useState<Partial<Record<Forma, string>>>({})
  const [mensaje, setMensaje] = useState('')
  const [guardando, setGuardando] = useState(false)
  const version = useRef(project.version)
  const guardado = useRef(JSON.stringify(historial.presente))
  const modelo = historial.presente
  const sucio = JSON.stringify(modelo) !== guardado.current
  const elegidas = modelo.piezas.filter(p => seleccion.includes(p.id))
  const una = elegidas.length === 1 ? elegidas[0] : null
  const agrupadas = elegidas.length > 0 && elegidas.every(p => p.grupo && p.grupo === elegidas[0].grupo)

  useEffect(() => { setFotos(miniaturas(FORMAS)) }, [])
  // Avisa antes de salir con cambios sin guardar.
  useEffect(() => {
    if (!sucio) return
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', aviso)
    return () => removeEventListener('beforeunload', aviso)
  }, [sucio])

  const aplicar = (siguiente: Modelo, nuevaSeleccion = seleccion) => {
    setHistorial(h => registrar(h, siguiente))
    setSeleccion(nuevaSeleccion.filter(id => siguiente.piezas.some(p => p.id === id)))
  }

  function agregar(forma: Forma) {
    if (modelo.piezas.length >= MAX_PIEZAS) return setMensaje(`El modelo admite hasta ${MAX_PIEZAS} piezas.`)
    const pieza = crearPieza(modelo, forma)
    aplicar({ piezas: [...modelo.piezas, pieza] }, [pieza.id])
    setMensaje(`${FORMAS.find(f => f.forma === forma)!.nombre} añadida al plano.`)
  }

  const acciones = {
    duplicar: () => { if (!seleccion.length) return; const r = duplicar(modelo, seleccion); aplicar(r.modelo, r.ids); setMensaje('Selección duplicada.') },
    eliminar: () => { if (!seleccion.length) return; aplicar(eliminar(modelo, seleccion), []); setMensaje('Selección eliminada.') },
    agrupar: () => { aplicar(agrupar(modelo, seleccion)); setMensaje('Piezas agrupadas: ahora se mueven juntas.') },
    desagrupar: () => { aplicar(desagrupar(modelo, seleccion), seleccion.slice(0, 1)); setMensaje('Grupo separado.') },
    deshacer: () => setHistorial(deshacer),
    rehacer: () => setHistorial(rehacer),
    // Baja o sube la selección hasta que su punto más bajo toque el plano.
    apoyar: () => {
      const minimo = escena.current?.alturaMinima(expandir(modelo, seleccion))
      if (minimo != null && Math.abs(minimo) > 0.01) aplicar(mover(modelo, seleccion, [0, -minimo, 0]))
    },
  }

  function teclado(e: KeyboardEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('input, select')) return
    const ctrl = e.ctrlKey || e.metaKey
    const paso = e.shiftKey ? 10 : 1
    const flechas: Record<string, Vec3> = { ArrowLeft: [-paso, 0, 0], ArrowRight: [paso, 0, 0], ArrowUp: [0, 0, -paso], ArrowDown: [0, 0, paso], PageUp: [0, paso, 0], PageDown: [0, -paso, 0] }
    let hecho = true
    if (ctrl && e.key.toLowerCase() === 'z') (e.shiftKey ? acciones.rehacer : acciones.deshacer)()
    else if (ctrl && e.key.toLowerCase() === 'y') acciones.rehacer()
    else if (ctrl && e.key.toLowerCase() === 'a') setSeleccion(modelo.piezas.map(p => p.id))
    else if (ctrl && e.key.toLowerCase() === 'd') acciones.duplicar()
    else if (ctrl && e.key.toLowerCase() === 'g') (e.shiftKey ? acciones.desagrupar : acciones.agrupar)()
    else if (e.key === 'Delete' || e.key === 'Backspace') acciones.eliminar()
    else if (e.key === 'Escape') setSeleccion([])
    else if (flechas[e.key] && seleccion.length) aplicar(mover(modelo, seleccion, flechas[e.key]))
    else if (!ctrl && e.key.toLowerCase() === 'm') setModo('mover')
    else if (!ctrl && e.key.toLowerCase() === 'r') setModo('rotar')
    else if (!ctrl && e.key.toLowerCase() === 'e') setModo('escalar')
    else hecho = false
    if (hecho) e.preventDefault()
  }

  async function guardar() {
    const enviado = JSON.stringify(modelo)
    setGuardando(true)
    try {
      const r = await api<{ version: number }>(`/projects/${project.id}/versions`, { contenido: JSON.parse(enviado), expectedVersion: version.current }, 'PUT')
      version.current = r.version
      guardado.current = enviado
      setMensaje('Modelo guardado.')
    } catch (p) { setMensaje(p instanceof ApiError ? p.message : 'No se pudo guardar.') } finally { setGuardando(false) }
  }

  function descargar() {
    const stl = escena.current?.stl()
    if (!stl) return setMensaje('Agrega piezas antes de descargar.')
    const enlace = document.createElement('a')
    enlace.href = URL.createObjectURL(stl)
    enlace.download = (project.titulo.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'modelo') + '.stl'
    enlace.click()
    setTimeout(() => URL.revokeObjectURL(enlace.href), 1000)
  }

  // Cambia un eje de la posición, el giro o las medidas de la pieza elegida.
  const editar = (clave: 'posicion' | 'rotacion' | 'tamano', eje: number, valor: string) => {
    const n = Number(valor.replace(',', '.'))
    if (!una || !Number.isFinite(n)) return
    aplicar(cambiar(modelo, [una.id], p => ({ [clave]: p[clave].map((v, i) => i === eje ? n : v) as Vec3 })))
  }

  return <div onKeyDown={teclado}>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-azul px-4 py-2 text-blanco">
      <h1 className="text-2xl font-extrabold break-words">{project.titulo}</h1>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">{sucio ? 'Cambios sin guardar' : 'Guardado'}</span>
        <button className="press min-h-11 rounded-xl bg-blanco/15 px-4 font-bold hover:bg-blanco/25" onClick={descargar}>Descargar STL</button>
        <button className="press min-h-11 rounded-xl bg-blanco px-5 font-bold text-azul hover:bg-amarillo hover:text-carbon disabled:opacity-60" onClick={guardar} disabled={guardando || !sucio}>{guardando ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </div>

    <div className="mt-3 grid items-start gap-3 xl:grid-cols-[9.5rem_minmax(0,1fr)_16rem]">
      <section aria-labelledby="formas" className="rounded-2xl border-2 border-gris bg-blanco p-2">
        <h2 id="formas" className="px-1 text-sm font-bold">Formas básicas</h2>
        <ul className="mt-1 grid grid-cols-4 gap-1 sm:grid-cols-7 xl:grid-cols-1">{FORMAS.map(f => <li key={f.forma}>
          <button onClick={() => agregar(f.forma)} className="press flex w-full flex-col items-center rounded-xl p-1 text-xs font-semibold hover:bg-cielo xl:flex-row xl:gap-2 xl:text-sm">
            {fotos[f.forma] ? <img src={fotos[f.forma]} alt="" className="size-12" /> : <span className="size-12" />}
            {f.nombre}
          </button>
        </li>)}</ul>
      </section>

      <section aria-label="Plano de trabajo" className="min-w-0 overflow-hidden rounded-2xl border-2 border-gris bg-blanco">
        <div role="toolbar" aria-label="Herramientas" className="flex flex-wrap items-center gap-1 border-b-2 border-gris px-2 py-1">
          {(['mover', 'rotar', 'escalar'] as const).map(m => <button key={m} aria-pressed={modo === m} className={herramienta} onClick={() => setModo(m)}
            title={`${m[0].toUpperCase() + m.slice(1)} (tecla ${m === 'escalar' ? 'E' : m[0].toUpperCase()})`}>{m[0].toUpperCase() + m.slice(1)}</button>)}
          <span className="mx-1 h-6 w-px bg-gris" />
          <button className={herramienta} disabled={!historial.pasado.length} onClick={acciones.deshacer} title="Deshacer (Ctrl+Z)">↶ Deshacer</button>
          <button className={herramienta} disabled={!historial.futuro.length} onClick={acciones.rehacer} title="Rehacer (Ctrl+Y)">↷ Rehacer</button>
          <span className="mx-1 h-6 w-px bg-gris" />
          <button className={herramienta} disabled={!seleccion.length} onClick={acciones.duplicar} title="Duplicar (Ctrl+D)">Duplicar</button>
          <button className={herramienta} disabled={expandir(modelo, seleccion).length < 2 || agrupadas} onClick={acciones.agrupar} title="Agrupar (Ctrl+G)">Agrupar</button>
          <button className={herramienta} disabled={!elegidas.some(p => p.grupo)} onClick={acciones.desagrupar} title="Desagrupar (Ctrl+Mayús+G)">Desagrupar</button>
          <button className={herramienta} disabled={!seleccion.length} onClick={acciones.apoyar} title="Bajar hasta el plano">Apoyar en el plano</button>
          <button className={herramienta} disabled={!seleccion.length} onClick={acciones.eliminar} title="Eliminar (Supr)">Eliminar</button>
          <label className="ml-auto flex min-h-11 items-center gap-2 px-2 text-sm font-semibold">
            <input type="checkbox" className="size-5 accent-azul" checked={ajustar} onChange={e => setAjustar(e.target.checked)} />Ajustar a la cuadrícula
          </label>
        </div>
        <div className="relative h-[min(36rem,70dvh)] min-h-80" tabIndex={0} aria-label="Plano 3D. Toca una pieza para elegirla; con Mayús eliges varias. Flechas: mover; Re Pág y Av Pág: subir y bajar.">
          <Escena ref={escena} modelo={modelo} seleccion={seleccion} modo={modo} ajustar={ajustar} onCamara={setCamara}
            onSeleccionar={(id, sumar) => setSeleccion(actual => {
              if (!id) return sumar ? actual : []
              const grupo = expandir(modelo, [id])
              if (!sumar) return grupo
              return actual.includes(id) ? actual.filter(x => !grupo.includes(x)) : [...actual, ...grupo]
            })}
            onTransformar={cambios => aplicar({ piezas: modelo.piezas.map(p => cambios.has(p.id) ? cambiar({ piezas: [p] }, [p.id], () => cambios.get(p.id)!).piezas[0] : p) })} />
          <div className="absolute top-3 right-3 grid justify-items-center gap-2">
            <ViewCube transform={camara} onView={v => escena.current?.vista(v)} />
            <div className="flex flex-col overflow-hidden rounded-lg border border-gris bg-blanco/95 shadow">
              <button aria-label="Acercar" className="press grid size-10 place-items-center text-xl font-bold hover:bg-cielo" onClick={() => escena.current?.zoom(0.8)}>+</button>
              <button aria-label="Alejar" className="press grid size-10 place-items-center border-t border-gris text-xl font-bold hover:bg-cielo" onClick={() => escena.current?.zoom(1.25)}>−</button>
              <button aria-label="Ver todo el modelo" title="Ver todo" className="press grid size-10 place-items-center border-t border-gris text-sm font-bold hover:bg-cielo" onClick={() => escena.current?.vista('inicio')}>⌂</button>
            </div>
          </div>
          {modelo.piezas.length === 0 && <p className="pointer-events-none absolute inset-x-0 top-6 mx-auto w-fit rounded-full bg-blanco/90 px-4 py-2 text-center font-semibold shadow">Elige una forma para empezar a construir.</p>}
        </div>
        <p role="status" className="min-h-10 border-t-2 border-gris px-3 py-2 text-sm font-semibold">{mensaje}</p>
      </section>

      <section aria-labelledby="propiedades" className="rounded-2xl border-2 border-gris bg-blanco p-3">
        <h2 id="propiedades" className="font-bold">{una ? FORMAS.find(f => f.forma === una.forma)!.nombre : elegidas.length ? `${elegidas.length} piezas${agrupadas ? ' (grupo)' : ''}` : 'Nada elegido'}</h2>
        {!elegidas.length && <p className="mt-2 text-sm">Toca una pieza en el plano para moverla, girarla o cambiar su tamaño. Con Mayús eliges varias y puedes agruparlas.</p>}
        {una && ([['posicion', 'Posición (mm)'], ['tamano', 'Medidas (mm)'], ['rotacion', 'Giro (grados)']] as const).map(([clave, titulo]) => <fieldset key={clave} className="mt-3">
          <legend className="text-sm font-bold text-purpura">{titulo}</legend>
          <div className="mt-1 grid grid-cols-3 gap-1.5">{ejes.map((eje, i) => <label key={eje} className="text-xs font-semibold">
            {clave === 'tamano' ? ['Ancho', 'Alto', 'Fondo'][i] : clave === 'posicion' ? ['X', 'Altura', 'Z'][i] : eje}
            <input key={una.id + clave + una[clave][i]} defaultValue={formato(una[clave][i])} inputMode="decimal" className={campo}
              onBlur={e => editar(clave, i, e.target.value)} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
          </label>)}</div>
        </fieldset>)}
        {elegidas.length > 0 && <fieldset className="mt-3">
          <legend className="text-sm font-bold text-purpura">Color</legend>
          <div className="mt-1 grid grid-cols-6 gap-1.5">{COLORES.map(c => <button key={c} aria-label={`Color ${c}`} aria-pressed={elegidas.every(p => p.color === c)}
            onClick={() => aplicar(cambiar(modelo, seleccion, () => ({ color: c })))}
            className="press size-8 rounded-full border-2 border-carbon/20 aria-pressed:ring-4 aria-pressed:ring-azul" style={{ background: c }} />)}</div>
        </fieldset>}
        <details className="mt-4 text-sm">
          <summary className="min-h-11 py-2 font-bold">Atajos de teclado</summary>
          <ul className="grid gap-1">
            <li>M, R, E: mover, rotar, escalar</li><li>Flechas: mover 1 mm (con Mayús, 10)</li><li>Re Pág / Av Pág: subir y bajar</li>
            <li>Ctrl+A: elegir todo · Esc: soltar</li><li>Ctrl+D: duplicar · Supr: eliminar</li><li>Ctrl+G: agrupar · Ctrl+Mayús+G: desagrupar</li><li>Ctrl+Z / Ctrl+Y: deshacer y rehacer</li>
          </ul>
        </details>
      </section>
    </div>
  </div>
}
