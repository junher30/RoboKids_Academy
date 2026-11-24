'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { api, type Account } from '@/api'
import { Button } from '@/components/Button'
import { Load } from '@/components/Load'
import { Logo } from '@/components/Logo'
import { useApi } from '@/useApi'
import { AccountContext } from './account'

const studentOnly = [['/panel/programar', 'Programar'], ['/panel/actividades', 'Actividades'], ['/panel/logros', 'Logros']] as const

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter()
  const path = usePathname()
  const { data: account, error, load } = useApi<Account>('/me')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const links = [['/panel', 'Inicio'], ['/panel/kits', 'Kits'], ...(account?.permisos.includes('aprendizaje.participar') ? studentOnly : [])] as [string, string][]

  async function logout() {
    setBusy(true)
    try {
      await api('/auth/logout', undefined, 'POST')
      router.replace('/')
    } catch { setProblem('No se pudo cerrar la sesión. Intenta de nuevo.'); setBusy(false) }
  }

  return (
    <>
      <header className="border-b-2 border-gris">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3">
          <Logo className="h-12 sm:h-16" />
          {account && <>
            <nav aria-label="Secciones" className="order-last flex w-full gap-1 overflow-x-auto md:order-none md:w-auto md:flex-1">
              {links.map(([href, label]) => {
                const active = href === '/panel' ? path === href : path.startsWith(href)
                return <Link key={href} href={href} aria-current={active ? 'page' : undefined}
                  className={`flex min-h-11 items-center rounded-xl px-4 font-bold whitespace-nowrap hover:text-purpura ${active ? 'bg-purpura text-blanco hover:text-blanco' : ''}`}>{label}</Link>
              })}
            </nav>
            <Button variant="contorno" className="ml-auto" disabled={busy} onClick={logout}>Cerrar sesión</Button>
          </>}
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8">
        {problem && <p role="alert" className="mb-4 font-semibold">{problem}</p>}
        {account ? <AccountContext value={account}>{children}</AccountContext> : <Load error={error} retry={load} />}
      </main>
    </>
  )
}
