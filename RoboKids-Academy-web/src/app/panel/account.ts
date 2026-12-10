'use client'
import { createContext, useContext } from 'react'
import type { Account } from '@/api'

export const AccountContext = createContext<Account | null>(null)
export const useAccount = () => useContext(AccountContext)!
