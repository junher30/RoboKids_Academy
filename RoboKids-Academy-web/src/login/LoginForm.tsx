'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ApiError, api, type Account } from '@/api'
import { buttonClass } from '@/components/Button'
import { Icon } from '@/components/Icon'
import type { Mood } from './LoginScene'

type Errors = { email?: string; password?: string; form?: string }
const field = 'login-field mt-2 h-14 w-full rounded-2xl border-2 bg-blanco px-4 text-lg font-normal outline-none'

export function LoginForm({ onMood, onError }: { onMood: (mood: Mood) => void; onError: () => void }) {
  const router = useRouter()
  const email = useRef<HTMLInputElement>(null)
  const password = useRef<HTMLInputElement>(null)
  const [visible, setVisible] = useState(false)
  const [caps, setCaps] = useState(false)
  const [status, setStatus] = useState<'ready' | 'sending' | 'done'>('ready')
  const [errors, setErrors] = useState<Errors>({})

  // Con una sesión recordada no hace falta volver a entrar.
  useEffect(() => {
    let active = true
    api<Account>('/me').then(() => { if (active) router.replace('/panel') }).catch(() => {})
    return () => { active = false }
  }, [router])

  function fail(next: Errors) {
    setErrors(next)
    onError()
    const target = next.email ? email : password
    target.current?.focus()
    target.current?.select()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status !== 'ready') return
    const input = email.current!
    const missing: Errors = {}
    if (!input.value.trim()) missing.email = 'Escribe tu correo o tu código.'
    else if (input.value.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim())) missing.email = 'Revisa el correo. Ejemplo: nombre@colegio.edu'
    if (!password.current!.value) missing.password = 'Escribe tu contraseña.'
    if (missing.email || missing.password) return fail(missing)
    setErrors({})
    setStatus('sending')
    try {
      await api<Account>('/auth/login', {
        email: input.value, password: password.current!.value, remember: new FormData(event.currentTarget).has('remember'),
      })
      setStatus('done')
      onMood('success')
      router.replace('/panel')
    } catch (problem) {
      setStatus('ready')
      fail({ form: problem instanceof ApiError ? problem.message : 'No se pudo iniciar sesión. Intenta de nuevo.' })
    }
  }

  const watchCaps = (event: KeyboardEvent) => setCaps(event.getModifierState('CapsLock'))
  function toggle() {
    setVisible(!visible)
    if (document.activeElement === password.current) onMood(visible ? 'hidden' : 'visible')
  }
  const border = (invalid: unknown) => invalid ? ' border-rojo' : ' border-carbon/50'

  return (
    <form method="post" noValidate onSubmit={submit} className="mt-6 grid gap-5">
      <div className="login-line [--d:130ms]">
        <label className="font-bold" htmlFor="email">Correo o código</label>
        <input ref={email} id="email" name="email" type="text" autoCapitalize="none" spellCheck={false} autoComplete="username" maxLength={254} required
          aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined}
          onFocus={() => onMood('email')} onBlur={() => onMood('idle')} onChange={() => setErrors(e => ({ ...e, email: undefined, form: undefined }))}
          className={field + border(errors.email)} />
        {errors.email && <p id="email-error" className="enter mt-2 font-semibold">{errors.email}</p>}
      </div>
      <div className="login-line [--d:170ms]">
        <label className="font-bold" htmlFor="password">Contraseña</label>
        <div className="relative">
          <input ref={password} id="password" name="password" type={visible ? 'text' : 'password'} autoCapitalize="none" spellCheck={false} autoComplete="current-password" maxLength={256} required
            aria-invalid={Boolean(errors.password)} aria-describedby={['caps', errors.password && 'password-error'].filter(Boolean).join(' ')}
            onFocus={() => onMood(visible ? 'visible' : 'hidden')} onBlur={() => { onMood('idle'); setCaps(false) }} onKeyDown={watchCaps} onKeyUp={watchCaps}
            onChange={() => setErrors(e => ({ ...e, password: undefined, form: undefined }))}
            className={field + ' pr-28' + border(errors.password)} />
          {/* No quita el foco del campo: quien escribe puede seguir. */}
          <button type="button" aria-controls="password" aria-pressed={visible} onPointerDown={e => e.preventDefault()} onClick={toggle} aria-label="Mostrar contraseña"
            className="press absolute right-1.5 bottom-1.5 h-11 rounded-xl px-3 font-bold text-azul hover:text-purpura">{visible ? 'Ocultar' : 'Mostrar'}</button>
        </div>
        <p id="caps" role="status" className="mt-2 font-semibold empty:hidden">{caps ? 'Las mayúsculas están activadas.' : ''}</p>
        {errors.password && <p id="password-error" className="enter mt-2 font-semibold">{errors.password}</p>}
      </div>
      <label className="login-line flex min-h-11 items-start gap-3 [--d:210ms]">
        <input type="checkbox" name="remember" className="mt-0.5 size-6 shrink-0 accent-purpura" />
        <span><span className="block font-semibold">Recordar mi sesión</span><span className="block text-sm">No lo marques en un equipo compartido.</span></span>
      </label>
      <div role="alert" className="empty:hidden">{errors.form && <p className="enter rounded-2xl border-2 border-rojo p-4 font-semibold">{errors.form}</p>}</div>
      <div className="login-line [--d:250ms]">
        <button disabled={status !== 'ready'} className={buttonClass('cta', 'h-14 w-full rounded-2xl text-lg disabled:opacity-100')}>
          <span key={status} className="enter inline-flex items-center gap-2">
            {status === 'sending' && <span aria-hidden="true" className="size-5 animate-spin rounded-full border-3 border-blanco/40 border-t-blanco [animation-duration:600ms] motion-reduce:hidden" />}
            {status === 'done' && <Icon name="check" draw />}
            {status === 'ready' ? 'Entrar a mi cuenta' : status === 'sending' ? 'Entrando…' : 'Listo'}
          </span>
        </button>
      </div>
    </form>
  )
}
