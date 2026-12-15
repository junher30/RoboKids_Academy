'use client'

import { useState, type FormEvent } from 'react'
import { ApiError, api } from '@/api'
import { Button } from '@/components/Button'
import { esAdmin, useAccount } from '../account'
import { Vacio } from './academico/ui'

const input = 'mt-1.5 block min-h-12 w-full rounded-xl border-2 border-carbon/40 bg-blanco px-4 font-normal'

/** Solo la administración cambia su propia clave; la de estudiantes y docentes la define el colegio. */
export function ChangePassword() {
  return esAdmin(useAccount()) ? <Formulario /> : <Vacio>Tu clave la administra el colegio. Si la olvidaste o alguien más la conoce, pide una nueva a la administración.</Vacio>
}

/** Las demás sesiones abiertas se cierran. */
function Formulario() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string }>()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const f = new FormData(form)
    if (f.get('nueva') !== f.get('repite')) return setMessage({ ok: false, text: 'Las dos claves nuevas no coinciden.' })
    setBusy(true); setMessage(undefined)
    try {
      await api('/me/password', { actual: f.get('actual'), nueva: f.get('nueva') })
      form.reset()
      setMessage({ ok: true, text: 'Listo, tu clave cambió. Si tenías la cuenta abierta en otro equipo, allí se cerró la sesión.' })
    } catch (e) {
      setMessage({ ok: false, text: e instanceof ApiError ? e.message : 'No se pudo cambiar la clave. Intenta de nuevo.' })
    } finally { setBusy(false) }
  }

  return <form onSubmit={submit} className="mt-6 grid max-w-lg gap-4 rounded-3xl bg-blanco p-6 shadow-[0_18px_40px_-24px_rgb(63_81_181/.5)]">
    <label className="font-semibold">Clave actual<input name="actual" type="password" required autoComplete="current-password" className={input} /></label>
    <label className="font-semibold">Clave nueva<input name="nueva" type="password" required minLength={10} maxLength={128} autoComplete="new-password" aria-describedby="clave-ayuda" className={input} /></label>
    <p id="clave-ayuda" className="-mt-2 text-sm">Mínimo 10 caracteres. Una frase corta es más fácil de recordar.</p>
    <label className="font-semibold">Repite la clave nueva<input name="repite" type="password" required minLength={10} maxLength={128} autoComplete="new-password" className={input} /></label>
    <Button variant="cta" disabled={busy} className="justify-self-start">Cambiar clave</Button>
    <p role={message?.ok ? 'status' : 'alert'} className={`font-semibold empty:hidden ${message?.ok ? 'text-azul' : 'text-rojo'}`}>{message?.text}</p>
  </form>
}
