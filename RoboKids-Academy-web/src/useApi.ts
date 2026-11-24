'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ApiError, api } from './api'

// Consulta un recurso; si la sesión caducó, vuelve al acceso.
export function useApi<T>(path: string) {
  const router = useRouter()
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setError('')
    try { setData(await api<T>(path)) } catch (problem) {
      if (problem instanceof ApiError && problem.status === 401) router.replace('/')
      else setError(problem instanceof ApiError ? problem.message : 'Ocurrió un problema. Intenta de nuevo.')
    }
  }, [path, router])
  useEffect(() => { void load() }, [load])
  return { data, error, load }
}
