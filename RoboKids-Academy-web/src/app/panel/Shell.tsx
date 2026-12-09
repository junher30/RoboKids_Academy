'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { api, type Account } from '@/api'
import { Icon, type IconName } from '@/components/Icon'
import { Load } from '@/components/Load'
import { Logo } from '@/components/Logo'
import { useApi } from '@/useApi'
import { AccountContext } from './account'

type Section = readonly [href: string, label: string, icon: IconName]
const common: Section[] = [['/panel', 'Inicio', 'inicio'], ['/panel/kits', 'Kits', 'kits']]
const studentOnly: Section[] = [['/panel/programar', 'Bloques', 'programar'], ['/panel/python', 'Python', 'python'], ['/panel/actividades', 'Actividades', 'actividades'], ['/panel/logros', 'Logros', 'logros']]

// Nombres cortos para la barra inferior del teléfono, donde caben siete secciones.
const short: Record<string, string> = { Actividades: 'Tareas', Horarios: 'Horario' }

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter()
  const path = usePathname()
  const { data: account, error, load } = useApi<Account>('/me')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const schedules: Section[] = account?.permisos.includes('horarios.ver') ? [['/panel/horarios', 'Horarios', 'horario']] : []
  const links = [...common, ...schedules, ...(account?.permisos.includes('aprendizaje.participar') ? studentOnly : [])]
  const isActive = (href: string) => href === '/panel' ? path === href : path.startsWith(href)

  async function logout() {
    setBusy(true)
    try {
      await api('/auth/logout', undefined, 'POST')
      router.replace('/')
    } catch { setProblem('No se pudo cerrar la sesión. Intenta de nuevo.'); setBusy(false) }
  }

  return (
    <>
      <a href="#contenido" className="sr-only rounded-xl bg-azul px-4 py-3 font-bold text-blanco focus:outline-blanco focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-20 focus:px-4 focus:py-3">Saltar al contenido</a>
      <header className="bg-azul text-blanco">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-3">
          <Link href="/panel" aria-label="RoboKids Academy, inicio" className="press flex items-center gap-3 rounded-xl">
            <Logo loops={2} className="h-12 sm:h-14" />
            <span className="text-lg leading-none font-extrabold">RoboKids<span className="mt-1 block text-sm font-semibold">Academy</span></span>
          </Link>
          {account && <>
            <nav aria-label="Secciones" className="hidden flex-1 flex-wrap gap-1 lg:flex">
              {links.map(([href, label]) => <Link key={href} href={href} aria-current={isActive(href) ? 'page' : undefined}
                className={`press flex min-h-11 items-center rounded-xl px-4 font-bold whitespace-nowrap ${isActive(href) ? 'bg-blanco text-azul' : 'hover:bg-purpura'}`}>{label}</Link>)}
            </nav>
            <button className="press ml-auto min-h-11 font-bold underline underline-offset-4 hover:text-amarillo disabled:opacity-60" disabled={busy} onClick={logout}>Cerrar sesión</button>
          </>}
        </div>
      </header>
      <main id="contenido" tabIndex={-1} className="mx-auto max-w-6xl px-5 pt-8 pb-28 outline-none lg:pb-16">
        {problem && <p role="alert" className="mb-4 font-semibold">{problem}</p>}
        {account ? <AccountContext value={account}>{children}</AccountContext> : <Load error={error} retry={load} />}
      </main>
      {account && <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-10 flex border-t-2 border-gris bg-blanco pb-[env(safe-area-inset-bottom)] overflow-x-auto lg:hidden">
        {links.map(([href, label, icon]) => <Link key={href} href={href} aria-current={isActive(href) ? 'page' : undefined}
          className={`press flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-bold tracking-tight ${isActive(href) ? 'text-purpura' : ''}`}>
          <span className={`rounded-full px-3 py-0.5 ${isActive(href) ? 'bg-purpura text-blanco' : ''}`}><Icon name={icon} /></span><span className="max-w-full truncate">{short[label] ?? label}</span>
        </Link>)}
      </nav>}
    </>
  )
}
