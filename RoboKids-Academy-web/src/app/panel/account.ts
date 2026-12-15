'use client'
import { createContext, useContext } from 'react'
import type { Account } from '@/api'

export const AccountContext = createContext<Account | null>(null)
export const useAccount = () => useContext(AccountContext)!
/** Vuelve a pedir la cuenta, por ejemplo después de cambiar la foto. */
export const RefreshContext = createContext<() => void>(() => {})
export const useRefreshAccount = () => useContext(RefreshContext)

/** Cuentas de demostración que crea `npm run seed`. */
export const isDemo = (email: string | null) => !!email && (email.endsWith('.demo@example.test') || email.endsWith('@demo.example.test'))
export const esAdmin = (a: Account) => a.permisos.includes('academico.administrar')
export const esDocente = (a: Account) => a.permisos.includes('academico.calificar')
export const esEstudiante = (a: Account) => a.permisos.includes('academico.consultar')
