'use client'

import { useEffect, useState, type ChangeEvent } from 'react'
import { api } from '@/api'
import { Icon } from '@/components/Icon'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { esAdmin, useAccount } from '../../account'
import { Aviso, Cifras, Etiqueta, Pestanas, Tabla, Vacio, box, boton, botonSuave, campo, td, useAccion } from '../../escolar/academico/ui'
import { decodificar, leerLista, plantilla, type Fila } from './lista'

type Revisada = Fila & { estado: 'nueva' | 'existente' | 'error'; mensaje: string }
type Ficha = { nombre: string; acceso: string; curso: string; clave: string | null }
type Resultado = { nuevas: number; existentes: number; errores: number; filas: Revisada[]; fichas: Ficha[] | null }
const orden = { error: 0, nueva: 1, existente: 2 }

export function Importar() {
  const account = useAccount(), superadmin = account.roles.includes('superadministrador')
  const [vista, setVista] = useState<'lista' | 'fichas'>('lista')
  if (!account.permisos.includes('usuarios.administrar') || !esAdmin(account)) return <Vacio>Tu cuenta no puede importar estudiantes.</Vacio>
  return <>
    <div className="print:hidden">
      <p className="font-bold text-purpura">Administración</p>
      <h1 className="mt-1 text-3xl font-extrabold text-azul md:text-4xl">Importar estudiantes</h1>
      <p className="mt-2 max-w-prose text-lg">Crea las cuentas de todo el colegio con una lista. Cada estudiante entra con su código y una clave propia.</p>
      {superadmin && <div className="mt-6"><Pestanas label="Importar" valor={vista} onChange={setVista} opciones={[{ id: 'lista', nombre: 'Subir una lista' }, { id: 'fichas', nombre: 'Volver a imprimir fichas' }]} /></div>}
    </div>
    <div className="mt-6">{vista === 'lista' ? <Subir /> : <Reimprimir />}</div>
  </>
}

function Subir() {
  const [archivo, setArchivo] = useState(''), [filas, setFilas] = useState<Fila[]>([]), [malo, setMalo] = useState('')
  const [revision, setRevision] = useState<Resultado>(), [fichas, setFichas] = useState<Ficha[]>()
  const { ocupado, aviso, ejecutar } = useAccion()
  const enviar = (lista: Fila[], confirmar: boolean) => ejecutar(async () => {
    const r = await api<Resultado>('/admin/import/students', { filas: lista, confirmar })
    if (r.fichas) { setFichas(r.fichas); setRevision(undefined); setFilas([]) } else setRevision(r)
  })
  async function elegir(event: ChangeEvent<HTMLInputElement>) {
    const f = event.target.files?.[0]
    event.target.value = ''
    if (!f) return
    setArchivo(f.name); setMalo(''); setRevision(undefined)
    const leida = leerLista(decodificar(await f.arrayBuffer()))
    if (leida.error) return setMalo(leida.error)
    setFilas(leida.filas)
    await enviar(leida.filas, false)
  }
  function descargar() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([plantilla], { type: 'text/csv;charset=utf-8' }))
    a.download = 'plantilla-estudiantes.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }
  if (fichas) return <Fichas fichas={fichas} nuevas onSalir={() => setFichas(undefined)} />
  return <div className="grid gap-6">
    <section className={box + ' grid gap-4'}>
      <ol className="grid list-decimal gap-2 pl-5">
        <li>Descarga la plantilla y ábrela en Excel. Pon un estudiante por fila: nombre, código y curso. El correo es opcional.</li>
        <li>Los cursos deben existir en «Estructura académica».</li>
        <li>Guárdala como <strong>CSV</strong> y súbela. Primero verás una revisión; nada se crea hasta que confirmes.</li>
      </ol>
      <div className="flex flex-wrap gap-3">
        <button className={botonSuave + ' min-h-12'} onClick={descargar}>Descargar plantilla</button>
        <label className={boton + ' cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-purpura'}>Elegir la lista<input type="file" accept=".csv,text/csv,text/plain" disabled={ocupado} onChange={elegir} className="sr-only" /></label>
      </div>
      {archivo && <p className="text-sm break-all">Archivo: {archivo}</p>}
      {malo && <p role="alert" className="rounded-xl border-2 border-rojo p-3 font-semibold">{malo}</p>}
    </section>
    {ocupado && <p role="status" className="font-semibold">{revision ? 'Creando las cuentas. Con listas grandes tarda unos segundos; no cierres esta página.' : 'Revisando la lista…'}</p>}
    <Aviso aviso={aviso} />
    {revision && <>
      <Cifras items={[['Cuentas por crear', revision.nuevas], ['Ya tienen cuenta', revision.existentes], ['Con errores', revision.errores]]} />
      {revision.errores > 0 ? <p className="rounded-xl bg-amarillo/40 p-3 font-semibold">Corrige las filas con errores en Excel y sube la lista otra vez.</p>
        : revision.nuevas > 0 && <button disabled={ocupado} className={boton + ' justify-self-start'} onClick={() => { if (confirm(`¿Crear ${revision.nuevas} cuentas?`)) void enviar(filas, true) }}>Crear {revision.nuevas} {revision.nuevas === 1 ? 'cuenta' : 'cuentas'}</button>}
      <Revision filas={revision.filas} />
    </>}
  </div>
}

function Revision({ filas }: { filas: Revisada[] }) {
  const lista = [...filas].sort((a, b) => orden[a.estado] - orden[b.estado] || Number(!a.mensaje) - Number(!b.mensaje) || a.fila - b.fila)
  return <>
    <Tabla caption="Revisión de la lista" head={['Fila', 'Nombre', 'Código', 'Curso', 'Resultado']}>{lista.slice(0, 100).map(f => <tr key={f.fila}>
      <td className={td}>{f.fila}</td><th scope="row" className={td + ' text-left font-semibold'}>{f.nombre || '—'}</th><td className={td}>{f.codigo || '—'}</td><td className={td}>{f.curso || '—'}</td>
      <td className={td}><Etiqueta tono={f.estado === 'error' ? 'mal' : f.estado === 'nueva' ? 'ok' : 'info'}>{{ error: 'Error', nueva: 'Se creará', existente: 'Ya existe' }[f.estado]}</Etiqueta>{f.mensaje && <span className="mt-1 block text-sm">{f.mensaje}</span>}</td>
    </tr>)}</Tabla>
    {lista.length > 100 && <p className="text-sm">Se muestran 100 de {lista.length} filas, primero las que tienen errores.</p>}
  </>
}

/** Una ficha por estudiante, agrupadas por curso: cada curso empieza en una hoja nueva. */
function Fichas({ fichas, nuevas = false, onSalir }: { fichas: Ficha[]; nuevas?: boolean; onSalir: () => void }) {
  const [impresas, setImpresas] = useState(false)
  useEffect(() => {
    if (!nuevas || impresas) return
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', avisar)
    return () => removeEventListener('beforeunload', avisar)
  }, [nuevas, impresas])
  const cursos = [...new Set(fichas.map(f => f.curso))]
  return <>
    <div className="grid gap-4 print:hidden">
      <p role="status" className="rounded-xl bg-cielo p-4 text-lg font-bold">{nuevas ? `Listo: ${fichas.length} ${fichas.length === 1 ? 'cuenta creada' : 'cuentas creadas'}.` : `${fichas.length} fichas.`}</p>
      {nuevas && <p>Imprime las fichas ahora: al salir de esta página las claves ya no se muestran. Después solo la superadministración puede volver a imprimirlas.</p>}
      <div className="flex flex-wrap gap-3"><button className={boton} onClick={() => { print(); setImpresas(true) }}><Icon name="imprimir" className="size-5" />Imprimir las fichas</button>
        <button className={botonSuave + ' min-h-12'} onClick={() => { if (!nuevas || impresas || confirm('¿Salir sin imprimir? Las claves ya no se mostrarán.')) onSalir() }}>Terminar</button></div>
    </div>
    {cursos.map(c => <section key={c} className="mt-8 break-after-page last:break-after-auto print:mt-0">
      <h2 className="text-xl font-extrabold text-azul">{c}</h2>
      <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 print:grid-cols-2 print:gap-0">{fichas.filter(f => f.curso === c).map(f => <li key={f.acceso} className="break-inside-avoid rounded-2xl border-2 border-dashed border-carbon/40 bg-blanco p-4 print:rounded-none">
        <p className="font-extrabold break-words text-azul">{f.nombre}</p><p className="text-sm">RoboKids Academy · {f.curso}</p>
        <dl className="mt-2 grid grid-cols-[4.5rem_1fr] gap-x-2 text-sm"><dt>Entra en</dt><dd className="break-all">{location.host}</dd><dt>{f.acceso.includes('@') ? 'Correo' : 'Código'}</dt><dd className="font-mono font-bold break-all">{f.acceso}</dd><dt>Clave</dt><dd className="font-mono font-bold break-all">{f.clave ?? 'Pídela a la administración'}</dd></dl>
      </li>)}</ul>
    </section>)}
  </>
}

function Reimprimir() {
  const { data, error, load } = useApi<{ cursos: { id: string; nombre: string }[] }>('/academic/schedule')
  const { ocupado, aviso, ejecutar } = useAccion()
  const [fichas, setFichas] = useState<Ficha[]>(), [cursoId, setCursoId] = useState('')
  if (!data) return <Load error={error} retry={load} />
  if (fichas) return <Fichas fichas={fichas} onSalir={() => setFichas(undefined)} />
  const elegido = cursoId || data.cursos[0]?.id
  if (!elegido) return <Vacio>Aún no hay cursos.</Vacio>
  return <section className={box + ' grid max-w-xl gap-4'}>
    <p>Muestra las claves de un curso. Cada consulta queda en el historial.</p>
    <label className="font-semibold">Curso<select value={elegido} onChange={e => setCursoId(e.target.value)} className={campo}>{data.cursos.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
    <button disabled={ocupado} className={boton + ' justify-self-start'} onClick={() => ejecutar(async () => setFichas(await api<Ficha[]>('/admin/import/slips', { cursoId: elegido })))}>Ver las fichas</button>
    <Aviso aviso={aviso} />
  </section>
}
