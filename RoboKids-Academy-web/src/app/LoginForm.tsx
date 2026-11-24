'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { ApiError, api, type Account } from '@/api'
import { Button } from '@/components/Button'

const field = 'mt-1.5 min-h-12 w-full rounded-xl border-2 border-carbon/60 px-4'

export function LoginForm() {
  const router = useRouter()
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await api<Account>('/auth/login', {
        email: form.get('email'), password: form.get('password'), remember: form.has('remember'),
      })
      router.replace('/panel')
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'No se pudo iniciar sesión.')
      setBusy(false)
    }
  }

  return (
    <form method="post" onSubmit={submit} className="mt-6 grid gap-5">
      <label className="font-semibold">Correo electrónico
        <input className={field + ' font-normal'} name="email" type="email" autoComplete="username" maxLength={254} required />
      </label>
      <div>
        <label className="font-semibold" htmlFor="password">Contraseña</label>
        <input className={field} id="password" name="password" type={visible ? 'text' : 'password'}
          autoComplete="current-password" maxLength={256} required />
        <button type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}
          className="mt-1 min-h-11 font-semibold text-azul underline hover:text-purpura">
          Mostrar contraseña
        </button>
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="remember" className="size-5 accent-purpura" /> Recordar mi sesión
      </label>
      <Button variant="cta" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</Button>
      <p role="alert" className="font-semibold empty:hidden">{error}</p>
    </form>
  )
}
