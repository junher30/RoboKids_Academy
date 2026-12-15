'use client'

import { useState, type FormEvent } from 'react'
import { ApiError, api } from '@/api'
import { Badge } from '@/components/Badge'
import { recognitions, type TeacherDesign } from '@/components/badges'
import { Button } from '@/components/Button'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'

export type Reconocimiento = { id: string; tipo: TeacherDesign; motivo: string | null; fecha: string; autor: string }
export const tituloDe = (tipo: TeacherDesign) => recognitions.find(r => r.design === tipo)?.titulo ?? tipo
export const dia = (fecha: string) => new Date(fecha).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })

/** Entregar y retirar reconocimientos de un docente. Se usa en «Reconocimientos» y en su perfil de «Cuentas y permisos». */
export function Reconocer({ docente }: { docente: { id: string; nombre: string } }) {
  const path = `/admin/users/${docente.id}/recognitions`
  const { data, error, load } = useApi<Reconocimiento[]>(path)
  const [cambios, setCambios] = useState<Reconocimiento[]>()
  const [tipo, setTipo] = useState<TeacherDesign>()
  const [motivo, setMotivo] = useState('')
  const [busy, setBusy] = useState(false)
  const [aviso, setAviso] = useState('')
  const [problema, setProblema] = useState('')
  const lista = cambios ?? data

  async function guardar(hacer: () => Promise<Reconocimiento[]>, listo: string) {
    setBusy(true); setAviso(''); setProblema('')
    try { setCambios(await hacer()); setAviso(listo); return true }
    catch (e) { setProblema(e instanceof ApiError ? e.message : 'No se pudo guardar el cambio.'); return false }
    finally { setBusy(false) }
  }
  async function entregar(event: FormEvent) {
    event.preventDefault()
    if (!tipo) return setProblema('Elige un reconocimiento.')
    if (await guardar(() => api(path, { tipo, motivo: motivo.trim() }), `${docente.nombre} recibió «${tituloDe(tipo)}».`)) { setTipo(undefined); setMotivo('') }
  }

  if (!lista) return <Load error={error} retry={load} />
  return <div className="grid gap-5">
    <form onSubmit={entregar} className="grid gap-4">
      <fieldset>
        <legend className="font-semibold">Elige el reconocimiento</legend>
        <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">{recognitions.map(r => <label key={r.design}
          className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-gris p-3 text-center hover:bg-cielo has-checked:border-azul has-checked:bg-cielo has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-purpura">
          <input type="radio" name={'tipo-' + docente.id} value={r.design} checked={tipo === r.design} onChange={() => setTipo(r.design)} className="sr-only" />
          <Badge design={r.design} earned className="w-24" />
          <span className="text-sm font-bold">{r.titulo}</span><span className="text-xs">{r.texto}</span>
        </label>)}</div>
      </fieldset>
      <label className="font-semibold">Motivo (opcional)
        <input value={motivo} onChange={e => setMotivo(e.target.value)} maxLength={160} autoComplete="off" placeholder="Por ejemplo: organizó la feria de robótica"
          className="mt-1.5 block min-h-12 w-full rounded-xl border-2 border-carbon/40 bg-blanco px-4 font-normal" />
      </label>
      <Button variant="cta" disabled={busy || !tipo} className="justify-self-start">Entregar reconocimiento</Button>
    </form>
    <p role="status" className="rounded-xl bg-cielo px-4 py-3 font-semibold empty:hidden">{aviso}</p>
    <p role="alert" className="rounded-xl border-2 border-rojo px-4 py-3 font-semibold empty:hidden">{problema}</p>
    <div>
      <h4 className="font-bold">Recibidos ({lista.length})</h4>
      {lista.length === 0 ? <p className="mt-1 text-sm">Aún no tiene reconocimientos.</p>
        : <ul className="mt-2 divide-y-2 divide-cielo">{lista.map(r => <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
          <Badge design={r.tipo} earned className="w-20" />
          <div className="min-w-0 flex-1 break-words"><p className="font-bold">{tituloDe(r.tipo)}</p>{r.motivo && <p className="text-sm">{r.motivo}</p>}
            <p className="text-sm text-carbon/75">{r.autor}, {dia(r.fecha)}</p></div>
          <Button variant="contorno" disabled={busy} aria-label={`Retirar ${tituloDe(r.tipo)}`} onClick={() => guardar(() => api(`${path}/${r.id}`, undefined, 'DELETE'), `Se retiró «${tituloDe(r.tipo)}».`)}>Retirar</Button>
        </li>)}</ul>}
    </div>
  </div>
}
