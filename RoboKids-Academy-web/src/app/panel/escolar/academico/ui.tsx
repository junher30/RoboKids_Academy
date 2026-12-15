'use client'

import { useState, type ReactNode } from 'react'
import { ApiError } from '@/api'

export const box = 'rounded-3xl bg-blanco p-6 shadow-[0_18px_40px_-24px_rgb(63_81_181/.5)]'
export const th = 'px-3 py-3 text-left text-sm font-bold'
export const td = 'px-3 py-3'
export const campo = 'mt-1.5 block min-h-12 w-full rounded-xl border-2 border-carbon/40 bg-blanco px-4 font-normal'
export const boton = 'press inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-azul px-6 font-bold text-blanco hover:bg-marino disabled:opacity-50'
export const botonSuave = 'press inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-azul px-4 font-bold text-azul hover:bg-cielo disabled:opacity-50'

/** Pestañas en forma de píldora: periodos, asignaturas o grupos. */
export function Pestanas<T extends string>({ label, opciones, valor, onChange }: {
  label: string; opciones: { id: T; nombre: ReactNode }[]; valor: T | undefined; onChange: (id: T) => void
}) {
  return <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">{opciones.map(o => <button key={o.id} role="tab" aria-selected={o.id === valor} onClick={() => onChange(o.id)}
    className={`press min-h-11 rounded-full px-4 text-sm font-bold ${o.id === valor ? 'bg-azul text-blanco' : 'bg-blanco text-carbon hover:bg-amarillo'}`}>{o.nombre}</button>)}</div>
}

export function Tabla({ head, children, caption, min = '34rem' }: { head: ReactNode[]; children: ReactNode; caption: string; min?: string }) {
  return <div className={box + ' relative overflow-x-auto p-0'}>
    <table className="w-full border-collapse" style={{ minWidth: min }}>
      <caption className="sr-only">{caption}</caption>
      <thead><tr className="bg-azul text-blanco">{head.map((h, i) => <th key={i} scope="col" className={th}>{h}</th>)}</tr></thead>
      <tbody className="[&>tr]:border-b-2 [&>tr]:border-cielo [&>tr:last-child]:border-0">{children}</tbody>
    </table>
  </div>
}

export function Cifras({ items }: { items: [string, ReactNode, string?][] }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{items.map(([label, value, note]) => <div key={label} className="rounded-2xl bg-blanco p-5 shadow-[0_10px_24px_-18px_rgb(63_81_181/.6)]">
    <p className="text-sm font-semibold text-carbon/75">{label}</p>
    <p className="mt-1 text-3xl font-extrabold text-azul tabular-nums">{value}</p>
    {note && <p className="mt-1 text-sm font-semibold text-purpura">{note}</p>}
  </div>)}</div>
}

export const Vacio = ({ children }: { children: ReactNode }) => <p className={box + ' text-lg'}>{children}</p>

export function Etiqueta({ tono, children }: { tono: 'ok' | 'mal' | 'info'; children: ReactNode }) {
  return <span className={`inline-block rounded-full px-3 py-0.5 text-sm font-bold ${tono === 'ok' ? 'bg-amarillo text-carbon' : tono === 'mal' ? 'bg-rojo text-blanco' : 'bg-cielo text-azul'}`}>{children}</span>
}

export function Barra({ valor, tono = 'bg-amarillo' }: { valor: number; tono?: string }) {
  return <span aria-hidden="true" className="mt-1.5 block h-3 overflow-hidden rounded-full bg-cielo"><span className={`block h-full rounded-full ${tono}`} style={{ width: `${Math.min(100, Math.max(0, valor))}%` }} /></span>
}

/** Ejecuta un cambio en la API: evita envíos dobles y guarda el aviso para mostrarlo con <Aviso>. */
export function useAccion() {
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string }>()
  async function ejecutar(accion: () => Promise<unknown>, listo = '') {
    setOcupado(true); setAviso(undefined)
    try { await accion(); setAviso(listo ? { ok: true, texto: listo } : undefined); return true }
    catch (e) { setAviso({ ok: false, texto: e instanceof ApiError ? e.message : 'Ocurrió un problema. Intenta de nuevo.' }); return false }
    finally { setOcupado(false) }
  }
  return { ocupado, aviso, ejecutar }
}
export const Aviso = ({ aviso }: { aviso?: { ok: boolean; texto: string } }) =>
  <p role={aviso?.ok ? 'status' : 'alert'} className={`rounded-xl p-3 font-semibold empty:hidden ${aviso?.ok ? 'bg-cielo' : 'border-2 border-rojo'}`}>{aviso?.texto}</p>
