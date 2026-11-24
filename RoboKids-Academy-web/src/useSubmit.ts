'use client'

import { useState } from 'react'
import { ApiError, api } from './api'

export const field = 'mt-1.5 w-full rounded-xl border-2 border-carbon/60 px-4 font-normal'

// Envía un formulario y recarga los datos. Devuelve la respuesta, o undefined si falló.
export function useSubmit(reload: () => Promise<void>) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function send<T>(path: string, body: unknown, done = '', method = 'POST') {
    setBusy(true)
    setMessage('')
    try {
      const result = await api<T>(path, body, method)
      await reload()
      setMessage(done)
      return result ?? ({} as T)
    } catch (p) { setMessage(p instanceof ApiError ? p.message : 'No se pudo guardar.') } finally { setBusy(false) }
  }
  return { busy, message, send }
}
