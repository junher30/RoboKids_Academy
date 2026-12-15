'use client'

import { salesDemo } from '@/demo'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode, useRef } from 'react'
import { api, type Account } from '@/api'
import { Avatar } from '@/components/Avatar'
import { Icon, type IconName } from '@/components/Icon'
import { Load } from '@/components/Load'
import { Logo } from '@/components/Logo'
import { useApi } from '@/useApi'
import { AccountContext, RefreshContext, isDemo } from './account'
import { adminItems, roboticaItems, schoolGroupsFor } from './menu'

const pill = 'press relative flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left font-semibold'
const idle = 'text-blanco/85 hover:bg-blanco/10 hover:text-blanco'
const current = 'bg-amarillo text-carbon shadow-[0_6px_18px_-8px_rgb(251_192_45/.9)]'

/** Grupo plegable del menú. El panel interior anima su alto con grid-rows. */
function Group({ label, icon, badge, open, onToggle, children }: { label: string; icon: IconName; badge?: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return <li>
    <button aria-expanded={open} onClick={onToggle} className={`${pill} ${idle}`}>
      <Icon name={icon} className="size-5" />
      <span className="flex-1">{label}</span>
      {badge && <span className="rounded-full bg-blanco/15 px-2 py-0.5 text-[0.65rem] font-bold tracking-wide uppercase">{badge}</span>}
      <Icon name="flecha" className={`size-4 transition-transform duration-300 ease-(--ease-out) motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} />
    </button>
    <div className={`grid transition-[grid-template-rows] duration-300 ease-(--ease-out) motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
      <ul className="ml-5 overflow-hidden border-l-2 border-blanco/15 pl-2" inert={!open}>{children}</ul>
    </div>
  </li>
}

/** Menú lateral en el azul de marca, con el apartado activo en amarillo. */
function Menu({ account, path, onNavigate }: { account: Account; path: string; onNavigate: () => void }) {
  const robotica = roboticaItems(account)
  const admin = adminItems(account)
  const [adminOpen, setAdminOpen] = useState(true)
  const inSchool = path.startsWith('/panel/escolar')
  const [roboticaOpen, setRoboticaOpen] = useState(true)
  // En las cuentas de demostración la plataforma escolar se muestra abierta.
  const [schoolOpen, setSchoolOpen] = useState(inSchool || isDemo(account.email))
  // Activo si es la página o una subpágina; «/escolar/notas» no marca «/escolar/notas-parciales».
  const active = (href: string) => href === '/panel' ? path === href : path === href || path.startsWith(href + '/')
  const nav = useRef<HTMLElement>(null)
  // Al abrir un apartado, el menú se desplaza hasta mostrarlo.
  useEffect(() => { nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' }) }, [path])
  const item = (href: string, label: string, icon?: IconName) => <li key={href}>
    <Link href={href} onClick={onNavigate} aria-current={active(href) ? 'page' : undefined}
      className={`${pill} my-0.5 text-[0.95rem] ${active(href) ? current : idle}`}>
      {icon ? <Icon name={icon} className="size-5" /> : <span className={`size-1.5 rounded-full ${active(href) ? 'bg-azul' : 'bg-blanco/40'}`} />}
      {label}
    </Link>
  </li>
  return <nav ref={nav} aria-label="Menú principal" className="px-3 py-4">
    <ul className="space-y-1">
      {item('/panel', 'Inicio', 'inicio')}
      {admin.length > 0 && <Group label="Administración" icon="escudo" open={adminOpen} onToggle={() => setAdminOpen(!adminOpen)}>
        {admin.map(i => item(i.href, i.label, i.icon))}
      </Group>}
      <Group label="Robótica" icon="robotica" open={roboticaOpen} onToggle={() => setRoboticaOpen(!roboticaOpen)}>
        {robotica.map(i => item(i.href, i.label, i.icon))}
      </Group>
      <Group label="Plataforma escolar" icon="escuela" open={schoolOpen} onToggle={() => setSchoolOpen(!schoolOpen)}>
        {schoolGroupsFor(account).map(g => <li key={g.title}>
          <p className="mt-3 mb-1 px-3 text-[0.7rem] font-bold tracking-wider text-blanco/80 uppercase">{g.title}</p>
          <ul>{g.items.map(i => item('/panel/escolar/' + i.slug, i.label, i.icon))}</ul>
        </li>)}
      </Group>
    </ul>
  </nav>
}

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter()
  const path = usePathname()
  const { data: account, error, load } = useApi<Account>('/me')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [drawer, setDrawer] = useState(false)
  useEffect(() => {
    if (!drawer) return
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false) }
    addEventListener('keydown', close)
    return () => removeEventListener('keydown', close)
  }, [drawer])

  async function logout() {
    setBusy(true)
    try {
      await api('/auth/logout', undefined, 'POST')
      router.replace('/')
    } catch { setProblem('No se pudo cerrar la sesión. Intenta de nuevo.'); setBusy(false) }
  }

  const side = <div className="flex h-full flex-col">
    {account && <Link href="/panel/escolar/foto-de-perfil" onClick={() => setDrawer(false)} aria-label={`${account.nombre}: cambiar mi foto de perfil`} className="press mx-3 mt-4 flex items-center gap-3 rounded-2xl bg-blanco/8 p-3 hover:bg-blanco/15">
      <Avatar id={account.id} name={account.nombre} version={account.foto} />
      <span className="min-w-0 leading-tight"><span className="block truncate font-bold text-blanco">{account.nombre}</span><span className="block truncate text-sm text-blanco/75 capitalize">{account.roles.join(', ')}</span></span>
    </Link>}
    {account && <Menu account={account} path={path} onNavigate={() => setDrawer(false)} />}
    <p className="mt-auto px-6 pb-6 text-xs text-blanco/60">RoboKids Academy</p>
  </div>

  return (
    <div className="min-h-dvh bg-cielo">
      <a href="#contenido" className="sr-only rounded-xl bg-amarillo px-4 py-3 font-bold text-carbon focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-3">Saltar al contenido</a>
      <header className="sticky top-0 z-30 border-b-4 border-marino bg-azul text-blanco print:hidden">
        <div className="flex h-[4.5rem] items-center gap-3 px-4 lg:px-6">
          {account && <button className="press grid size-11 shrink-0 place-items-center rounded-xl bg-blanco/10 text-blanco lg:hidden" aria-label="Abrir menú" aria-expanded={drawer} onClick={() => setDrawer(true)}><Icon name="menu" /></button>}
          <Link href="/panel" aria-label="RoboKids Academy, inicio" className="press flex min-w-0 items-center gap-3 rounded-xl">
            <Logo loops={2} className="h-12" />
            <span className={`text-lg leading-none font-extrabold ${salesDemo ? 'max-sm:hidden' : ''}`}>RoboKids<span className="mt-1 block text-sm font-semibold">Academy</span></span>
          </Link>
          {salesDemo && <p className="ml-auto rounded-full bg-amarillo px-3 py-1 text-xs font-bold text-carbon sm:text-sm">Demostración<span className="hidden sm:inline"> · datos ficticios</span></p>}
          {account && <button className={`press min-h-11 rounded-full bg-blanco px-5 font-bold text-azul hover:bg-cielo disabled:opacity-60 ${salesDemo ? '' : 'ml-auto'}`} disabled={busy} onClick={logout}>Salir</button>}
        </div>
      </header>
      <div className="lg:grid lg:grid-cols-[17rem_1fr] print:block">
        {account && <aside className="hidden bg-azul lg:block print:hidden"><div className="sticky top-[4.75rem] h-[calc(100dvh-4.75rem)] overflow-y-auto">{side}</div></aside>}
        <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-6xl min-w-0 px-5 pt-8 pb-16 outline-none">
          {problem && <p role="alert" className="mb-4 font-semibold">{problem}</p>}
          {account ? <AccountContext value={account}><RefreshContext value={load}>{children}</RefreshContext></AccountContext> : <Load error={error} retry={load} />}
        </main>
      </div>
      {account && <div className={`fixed inset-0 z-40 lg:hidden print:hidden ${drawer ? '' : 'pointer-events-none'}`} aria-hidden={!drawer}>
        <button tabIndex={-1} aria-label="Cerrar menú" className={`absolute inset-0 bg-marino/55 transition-opacity duration-300 ${drawer ? 'opacity-100' : 'opacity-0'}`} onClick={() => setDrawer(false)} />
        <div role="dialog" aria-modal="true" aria-label="Menú" inert={!drawer}
          className={`absolute inset-y-0 left-0 w-[min(19rem,86vw)] overflow-y-auto bg-azul shadow-2xl transition-transform duration-300 ease-(--ease-out) motion-reduce:transition-none ${drawer ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="flex items-center justify-between px-4 pt-4">
            <span className="font-extrabold text-blanco">Menú</span>
            <button className="press grid size-11 place-items-center rounded-xl bg-blanco/10 text-blanco" aria-label="Cerrar menú" onClick={() => setDrawer(false)}><Icon name="cerrar" /></button>
          </div>
          {side}
        </div>
      </div>}
    </div>
  )
}
