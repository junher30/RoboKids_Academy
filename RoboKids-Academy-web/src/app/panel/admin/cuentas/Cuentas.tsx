'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ApiError, api } from '@/api'
import Link from 'next/link'
import { Button } from '@/components/Button'
import { Avatar } from '@/components/Avatar'
import { Icon } from '@/components/Icon'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { Reconocer } from '../reconocimientos/Reconocer'

export type User = {
  id: string; nombre: string; email: string | null; codigo: string | null; estado: 'habilitado' | 'deshabilitado'; silenciado: boolean; creado: string; foto: number | null
  roles: string[]; permisosRol: string[]; permisosDirectos: { codigo: string; fecha: string; autor: string }[]; gestionable: boolean
}
export type Resumen = { todas: number; docentes: number; estudiantes: number; administrativos: number; silenciadas: number; suspendidas: number }
type Pagina = { total: number; pagina: number; paginas: number; usuarios: User[] }
/** Con qué entra: el código, si tiene, o el correo. */
const acceso = (u: { email: string | null; codigo: string | null }) => u.codigo ?? u.email ?? ''
type Catalog = {
  roles: { codigo: string; etiqueta: string }[]
  permisos: { codigo: string; etiqueta: string; grupo: string; administrativo?: boolean; otorgable: boolean }[]
  acciones: { administrar: boolean; silenciar: boolean; suspender: boolean; otorgar: boolean; asignarClave: boolean; verCredenciales: boolean }
}

const roleLabels: Record<string, string> = { estudiante: 'Estudiante', profesor: 'Docente', administrador: 'Administrativo', superadministrador: 'Superadministrador' }
const roleTone: Record<string, string> = { estudiante: 'bg-cielo text-azul', profesor: 'bg-amarillo text-carbon', administrador: 'bg-purpura text-blanco', superadministrador: 'bg-azul text-blanco' }
const box = 'rounded-3xl bg-blanco shadow-[0_18px_40px_-24px_rgb(63_81_181/.5)]'
const input = 'mt-1.5 block min-h-12 w-full rounded-xl border-2 border-carbon/40 bg-blanco px-4 font-normal'
const message = (e: unknown) => e instanceof ApiError ? e.message : 'No se pudo guardar el cambio.'

export function Cuentas() {
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [rol, setRol] = useState('')
  const [estado, setEstado] = useState('')
  // La búsqueda espera a que se deje de escribir.
  useEffect(() => { const t = setTimeout(() => setSearch(q.trim()), 250); return () => clearTimeout(t) }, [q])
  const [pagina, setPagina] = useState(1)
  useEffect(() => setPagina(1), [search, rol, estado])
  const params = new URLSearchParams({ pagina: String(pagina), ...(search && { q: search }), ...(rol && { rol }), ...(estado && { estado }) })
  const { data: page, error, load, setData } = useUsers('/admin/users?' + params)
  const users = page?.usuarios
  const { data: all, load: loadAll } = useApi<Resumen>('/admin/users/summary')
  const { data: catalog } = useApi<Catalog>('/admin/catalog')
  const [open, setOpen] = useState<User | 'nueva' | null>(null)
  const [notice, setNotice] = useState('')

  const changed = (user: User) => {
    setData(p => p && { ...p, usuarios: p.usuarios.map(u => u.id === user.id ? user : u) })
    void loadAll()
    if (open && open !== 'nueva' && open.id === user.id) setOpen(user)
  }

  const filters: [string, string, string, ReactNode][] = [
    ['', '', 'Todas', all?.todas ?? '…'],
    ['profesor', '', 'Docentes', all?.docentes ?? '…'],
    ['estudiante', '', 'Estudiantes', all?.estudiantes ?? '…'],
    ['administrador', '', 'Administrativos', all?.administrativos ?? '…'],
    ['', 'silenciado', 'Silenciadas', all?.silenciadas ?? '…'],
    ['', 'suspendido', 'Suspendidas', all?.suspendidas ?? '…'],
  ]

  return <>
    <h1 className="text-3xl font-extrabold text-azul md:text-4xl">Cuentas y permisos</h1>
    <p className="mt-2 max-w-prose text-lg">Crea cuentas, otorga permisos y silencia o suspende a quien lo necesite. Solo puedes gestionar cuentas de un nivel inferior al tuyo.</p>

    <ul className="mt-6 flex flex-wrap gap-2" aria-label="Filtros rápidos">{filters.map(([r, e, label, n]) => {
      const on = rol === r && estado === e
      return <li key={label}><button aria-pressed={on} onClick={() => { setRol(r); setEstado(e) }}
        className={`press inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-bold ${on ? 'bg-azul text-blanco' : 'bg-blanco text-azul shadow-[0_6px_16px_-12px_rgb(63_81_181/.8)] hover:bg-cielo'}`}>
        {label}<span className={`rounded-full px-2 text-sm tabular-nums ${on ? 'bg-amarillo text-carbon' : 'bg-cielo'}`}>{n}</span>
      </button></li>
    })}</ul>

    <div className="mt-4 flex flex-wrap items-end gap-3">
      <label className="min-w-[14rem] flex-1 font-semibold">Buscar por nombre, código o correo
        <input type="search" value={q} onChange={e => setQ(e.target.value)} className={input} />
      </label>
      {catalog?.acciones.administrar && <Button variant="cta" onClick={() => setOpen('nueva')}><Icon name="mas" className="size-5" />Nueva cuenta</Button>}
      {catalog?.acciones.administrar && <Link href="/panel/admin/importar" className="press inline-flex min-h-12 items-center rounded-xl border-2 border-azul px-5 font-bold text-azul hover:bg-blanco">Importar estudiantes</Link>}
    </div>
    <p role="status" className="mt-3 font-semibold empty:hidden">{notice}</p>

    {!users ? <div className="mt-6"><Load error={error} retry={load} /></div> : users.length === 0
      ? <p className="mt-6 rounded-3xl bg-blanco p-6 text-lg">No hay cuentas con esos filtros.</p>
      : <ul className={box + ' mt-6 divide-y-2 divide-cielo overflow-hidden'}>{users.map(u => <li key={u.id}>
        <button onClick={() => setOpen(u)} className="press flex w-full flex-wrap items-center gap-x-4 gap-y-2 p-4 text-left hover:bg-cielo/60 sm:flex-nowrap">
          <Avatar id={u.id} version={u.foto} name={u.nombre} muted={u.estado === 'deshabilitado'} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold text-azul">{u.nombre}</span>
            <span className="block truncate text-sm text-carbon/75">{acceso(u)}</span>
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            {u.roles.map(r => <Chip key={r} className={roleTone[r]}>{roleLabels[r] ?? r}</Chip>)}
            {u.silenciado && <Chip className="bg-amarillo/40 text-azul"><Icon name="silencio" className="size-4" />Silenciada</Chip>}
            {u.estado === 'deshabilitado' && <Chip className="bg-rojo text-blanco"><Icon name="bloqueo" className="size-4" />Suspendida</Chip>}
            {u.permisosDirectos.length > 0 && <Chip className="bg-cielo text-purpura">+{u.permisosDirectos.length} {u.permisosDirectos.length === 1 ? 'permiso' : 'permisos'}</Chip>}
          </span>
          <Icon name="flecha" className="size-5 shrink-0 text-purpura" />
        </button>
      </li>)}</ul>}
    {page && page.paginas > 1 && <nav aria-label="Páginas" className="mt-4 flex flex-wrap items-center justify-center gap-4">
      <Button variant="contorno" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
      <span className="font-semibold tabular-nums">Página {page.pagina} de {page.paginas} · {page.total} cuentas</span>
      <Button variant="contorno" disabled={pagina >= page.paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</Button>
    </nav>}

    {open && catalog && <Sheet onClose={() => setOpen(null)} title={open === 'nueva' ? 'Nueva cuenta' : open.nombre}>
      {open === 'nueva'
        ? <NewAccount catalog={catalog} onCreated={(user) => { setNotice(`Cuenta creada: ${user.nombre}.`); void load(); void loadAll() }} />
        : <Detail user={open} catalog={catalog} onChange={changed} />}
    </Sheet>}
  </>
}

/** Como useApi, pero deja actualizar una fila sin volver a pedir la lista. */
function useUsers(path: string) {
  const result = useApi<Pagina>(path)
  const [local, setLocal] = useState<Pagina>()
  useEffect(() => setLocal(result.data), [result.data])
  return { ...result, data: local, setData: setLocal }
}

function Chip({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${className}`}>{children}</span>
}

/** Panel lateral modal. <dialog> da el foco atrapado y el cierre con Escape. */
function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} onClose={onClose} aria-label={title}
    className="m-0 ml-auto h-dvh max-h-none w-[min(34rem,100vw)] max-w-none overflow-y-auto bg-cielo p-0 shadow-2xl backdrop:bg-marino/55">
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b-4 border-amarillo bg-azul px-5 py-4 text-blanco">
      <h2 className="min-w-0 truncate text-xl font-extrabold">{title}</h2>
      <button className="press grid size-11 shrink-0 place-items-center rounded-xl bg-blanco/10" aria-label="Cerrar" onClick={() => ref.current?.close()}><Icon name="cerrar" /></button>
    </div>
    <div className="grid gap-5 p-5">{children}</div>
  </dialog>
}

function AccountForm({ catalog, user, busy, onSubmit, submit }: {
  catalog: Catalog; user?: User; busy: boolean; submit: string; onSubmit: (values: { nombre: string; email: string; codigo: string; rol: string }) => void
}) {
  const [rol, setRol] = useState(user?.roles[0] ?? catalog.roles[0]?.codigo ?? '')
  const [codigo, setCodigo] = useState(user?.codigo ?? '')
  const estudiante = rol === 'estudiante'
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    onSubmit({ nombre: String(f.get('nombre')), email: String(f.get('email')), codigo: estudiante ? codigo : '', rol: String(f.get('rol')) })
  }
  return <form onSubmit={send} className="grid gap-4">
    <label className="font-semibold">Nombre completo<input name="nombre" required maxLength={80} defaultValue={user?.nombre} autoComplete="off" className={input} /></label>
    <label className="font-semibold">Rol
      <select name="rol" required value={rol} onChange={e => setRol(e.target.value)} className={input}>
        {catalog.roles.map(r => <option key={r.codigo} value={r.codigo}>{r.etiqueta}</option>)}
      </select>
    </label>
    {estudiante && <label className="font-semibold">Código del estudiante<input value={codigo} onChange={e => setCodigo(e.target.value)} maxLength={20} autoComplete="off" className={input} /></label>}
    <label className="font-semibold">Correo{estudiante && codigo.trim() ? ' (opcional)' : ''}<input name="email" type="email" required={!estudiante || !codigo.trim()} maxLength={254} defaultValue={user?.email ?? ''} autoComplete="off" className={input} /></label>
    <Button variant="cta" disabled={busy} className="justify-self-start">{submit}</Button>
  </form>
}

/** Muestra una clave temporal una sola vez, con botón para copiarla. */
function TemporaryPassword({ value, email, titulo = 'Clave temporal' }: { value: string; email: string; titulo?: string }) {
  const [copied, setCopied] = useState(false)
  return <div role="status" className="rounded-2xl border-2 border-amarillo bg-amarillo/20 p-4">
    <p className="font-bold text-azul">{titulo} de {email}</p>
    <p className="mt-2 flex flex-wrap items-center gap-3">
      <code className="rounded-lg bg-blanco px-3 py-2 text-lg font-bold tracking-wider">{value}</code>
      <button className="press min-h-11 rounded-full bg-azul px-4 font-bold text-blanco" onClick={async () => { await navigator.clipboard.writeText(value); setCopied(true) }}>{copied ? 'Copiada' : 'Copiar'}</button>
    </p>
    <p className="mt-2 text-sm">Solo se muestra ahora. Entrégala en persona. Estudiantes y docentes no pueden cambiarla; si la olvidan, restablécela aquí.</p>
  </div>
}

function NewAccount({ catalog, onCreated }: { catalog: Catalog; onCreated: (user: User) => void }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [created, setCreated] = useState<{ usuario: User; claveTemporal: string }>()
  if (created) return <>
    <p className="text-lg">Listo: <strong>{created.usuario.nombre}</strong> ya tiene cuenta como {roleLabels[created.usuario.roles[0]!]?.toLowerCase()}.</p>
    <TemporaryPassword value={created.claveTemporal} email={acceso(created.usuario)} />
    <Button variant="contorno" className="justify-self-start" onClick={() => setCreated(undefined)}>Crear otra cuenta</Button>
  </>
  return <>
    <p>La cuenta queda habilitada con una clave temporal que verás al crearla.</p>
    <AccountForm catalog={catalog} busy={busy} submit="Crear cuenta" onSubmit={async values => {
      setBusy(true); setProblem('')
      try {
        const result = await api<{ usuario: User; claveTemporal: string }>('/admin/users', values)
        setCreated(result); onCreated(result.usuario)
      } catch (e) { setProblem(message(e)) } finally { setBusy(false) }
    }} />
    <p role="alert" className="font-semibold text-rojo empty:hidden">{problem}</p>
  </>
}

function Detail({ user, catalog, onChange }: { user: User; catalog: Catalog; onChange: (user: User) => void }) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState(false)
  const can = catalog.acciones
  const suspended = user.estado === 'deshabilitado'

  async function run(path: string, body: unknown, method: string, done: string) {
    setBusy(true); setNotice('')
    try { onChange(await api<User>(path, body, method)); setNotice(done) } catch (e) { setNotice(message(e)) } finally { setBusy(false) }
  }

  const groups = [...new Set(catalog.permisos.map(p => p.grupo))]
  return <>
    <div className="flex items-center gap-4">
      <Avatar id={user.id} version={user.foto} name={user.nombre} muted={suspended} />
      <div className="min-w-0">
        <p className="truncate font-semibold">{acceso(user)}</p>
        <p className="mt-1 flex flex-wrap gap-1.5">
          {user.roles.map(r => <Chip key={r} className={roleTone[r]}>{roleLabels[r] ?? r}</Chip>)}
          {user.silenciado && <Chip className="bg-amarillo/40 text-azul">Silenciada</Chip>}
          {suspended && <Chip className="bg-rojo text-blanco">Suspendida</Chip>}
        </p>
        <p className="mt-1 text-sm text-carbon/75">Cuenta creada el {new Date(user.creado).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
      </div>
    </div>
    <p role="status" className="rounded-xl bg-blanco px-4 py-3 font-semibold empty:hidden">{notice}</p>

    {!user.gestionable ? <p className={box + ' p-5'}>Esta cuenta es de tu mismo nivel o superior: puedes verla, pero no gestionarla.</p> : <>
      {can.verCredenciales && <Credenciales key={user.id + (password ? ':' + password : '')} user={user} />}
      {can.administrar && user.roles.includes('profesor') && <details className={box + ' p-5'}>
        <summary className="min-h-11 content-center text-lg font-extrabold text-azul">Reconocimientos</summary>
        <div className="mt-3"><Reconocer key={user.id} docente={user} /></div>
      </details>}
      {(can.silenciar || can.suspender) && <section className={box + ' grid gap-4 p-5'}>
        <h3 className="text-lg font-extrabold text-azul">Acceso</h3>
        {can.silenciar && <Action icon="silencio" title={user.silenciado ? 'Silenciada' : 'Puede enviar mensajes'}
          text="Silenciar deja entrar a la cuenta, pero no puede enviar mensajes ni responder.">
          <Button variant="contorno" disabled={busy} onClick={() => run(`/admin/users/${user.id}/silence`, { silenciado: !user.silenciado }, 'POST',
            user.silenciado ? 'Ya puede volver a enviar mensajes.' : 'Cuenta silenciada.')}>{user.silenciado ? 'Quitar silencio' : 'Silenciar'}</Button>
        </Action>}
        {can.suspender && <Action icon="bloqueo" title={suspended ? 'Suspendida' : 'Puede entrar'}
          text="Suspender cierra sus sesiones y no la deja entrar hasta que la reactiven.">
          {suspended
            ? <Button variant="contorno" disabled={busy} onClick={() => run(`/admin/users/${user.id}/status`, { estado: 'habilitado' }, 'POST', 'Cuenta reactivada.')}>Reactivar</Button>
            : confirm
              ? <span className="flex flex-wrap gap-2">
                <button className="press min-h-12 rounded-xl bg-rojo px-4 font-bold text-blanco disabled:opacity-60" disabled={busy}
                  onClick={async () => { await run(`/admin/users/${user.id}/status`, { estado: 'deshabilitado' }, 'POST', 'Cuenta suspendida. Sus sesiones se cerraron.'); setConfirm(false) }}>Sí, suspender</button>
                <Button variant="contorno" onClick={() => setConfirm(false)}>Cancelar</Button>
              </span>
              : <Button variant="contorno" disabled={busy} onClick={() => setConfirm(true)}>Suspender</Button>}
        </Action>}
      </section>}

      {can.otorgar && <section className={box + ' p-5'}>
        <h3 className="text-lg font-extrabold text-azul">Permisos</h3>
        <p className="mt-1 text-sm">Los que vienen con su rol no se pueden quitar aquí. Los demás se suman a esta persona.</p>
        {groups.map(g => <fieldset key={g} className="mt-4">
          <legend className="text-sm font-bold tracking-wide text-purpura uppercase">{g}</legend>
          <ul className="mt-1 grid gap-1">{catalog.permisos.filter(p => p.grupo === g).map(p => {
            const byRole = user.permisosRol.includes(p.codigo)
            const direct = user.permisosDirectos.find(d => d.codigo === p.codigo)
            const disabled = busy || byRole || !p.otorgable
            return <li key={p.codigo}>
              <label className={`flex min-h-11 items-center gap-3 rounded-xl px-2 py-1 ${disabled ? '' : 'cursor-pointer hover:bg-cielo'}`}>
                <input type="checkbox" className="size-5 accent-azul" checked={byRole || !!direct} disabled={disabled}
                  onChange={e => run(`/admin/users/${user.id}/permissions/${p.codigo}`, undefined, e.target.checked ? 'PUT' : 'DELETE',
                    e.target.checked ? `Permiso otorgado: ${p.etiqueta}.` : `Permiso retirado: ${p.etiqueta}.`)} />
                <span className="flex-1">{p.etiqueta}
                  {byRole && <span className="ml-2 text-xs font-bold text-carbon/60">por su rol</span>}
                  {direct && <span className="ml-2 text-xs font-bold text-purpura">otorgado por {direct.autor}</span>}
                  {!byRole && !p.otorgable && <span className="ml-2 text-xs font-bold text-carbon/60">solo superadministración</span>}
                </span>
              </label>
            </li>
          })}</ul>
        </fieldset>)}
      </section>}

      {can.administrar && <section className={box + ' grid gap-4 p-5'}>
        <h3 className="text-lg font-extrabold text-azul">Datos de la cuenta</h3>
        <AccountForm key={user.id + user.nombre + user.email + user.codigo + user.roles[0]} catalog={catalog} user={user} busy={busy} submit="Guardar cambios"
          onSubmit={values => run(`/admin/users/${user.id}`, values, 'PATCH', 'Datos guardados.')} />
        <div className="border-t-2 border-cielo pt-4">
          <p className="font-semibold">¿Olvidó su clave?</p>
          <Button variant="contorno" className="mt-2" disabled={busy} onClick={async () => {
            setBusy(true); setNotice('')
            try { setPassword((await api<{ claveTemporal: string }>(`/admin/users/${user.id}/password`, undefined, 'POST')).claveTemporal) }
            catch (e) { setNotice(message(e)) } finally { setBusy(false) }
          }}>Restablecer clave</Button>
          {password && <div className="mt-3"><TemporaryPassword value={password} email={acceso(user)} /></div>}
        </div>
        {can.asignarClave && <SetPassword key={user.id} user={user} />}
      </section>}
    </>}
  </>
}

/**
 * Credenciales del perfil (correo y clave), solo para la superadministración. La clave se pide al pulsar «Ver clave»
 * y cada consulta queda en el historial.
 */
function Credenciales({ user }: { user: User }) {
  const [data, setData] = useState<{ email: string; clave: string | null; disponible: boolean }>()
  const [visible, setVisible] = useState(true)
  const [copied, setCopied] = useState(false)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  async function ver() {
    setBusy(true); setProblem('')
    try { setData(await api(`/admin/users/${user.id}/credentials`)); setVisible(true) }
    catch (e) { setProblem(message(e)) } finally { setBusy(false) }
  }
  return <section className={box + ' grid gap-3 p-5'} aria-labelledby={'cred-' + user.id}>
    <h3 id={'cred-' + user.id} className="text-lg font-extrabold text-azul">Credenciales</h3>
    <dl className="grid gap-3 sm:grid-cols-[8rem_1fr]">
      {user.codigo && <><dt className="font-semibold">Código</dt><dd className="break-all">{user.codigo}</dd></>}
      {user.email && <><dt className="font-semibold">Correo</dt><dd className="break-all">{user.email}</dd></>}
      <dt className="font-semibold">Clave</dt>
      <dd className="flex flex-wrap items-center gap-2">
        {!data ? <Button variant="contorno" disabled={busy} onClick={ver}>{busy ? 'Consultando…' : 'Ver clave'}</Button>
          : data.clave === null ? <span className="text-sm">{data.disponible
            ? 'Aún no está guardada: se guardará la próxima vez que esta persona entre. También puedes definir una nueva abajo.'
            : 'El servidor no tiene configurada la llave de credenciales (CREDENTIALS_KEY).'}</span>
          : <>
            <code className="rounded-lg bg-cielo px-3 py-2 text-lg font-bold tracking-wider">{visible ? data.clave : '•'.repeat(10)}</code>
            <Button variant="contorno" onClick={() => setVisible(!visible)}>{visible ? 'Ocultar' : 'Mostrar'}</Button>
            <Button variant="contorno" onClick={async () => { await navigator.clipboard.writeText(data.clave!); setCopied(true) }}>{copied ? 'Copiada' : 'Copiar'}</Button>
          </>}
      </dd>
    </dl>
    {problem && <p role="alert" className="rounded-xl border-2 border-rojo p-3 font-semibold">{problem}</p>}
    <p className="text-sm text-carbon/75">Solo la superadministración ve esta sección. Cada consulta queda registrada en el historial.</p>
  </section>
}

/**
 * Clave del perfil, solo para la superadministración. La clave actual no se puede mostrar porque se guarda como hash;
 * aquí se define una nueva, visible mientras se escribe, y queda en uso desde ese momento.
 */
function SetPassword({ user }: { user: User }) {
  const [value, setValue] = useState('')
  const [visible, setVisible] = useState(true)
  const [saved, setSaved] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setProblem(''); setSaved('')
    try { await api(`/admin/users/${user.id}/password`, { clave: value }, 'PUT'); setSaved(value); setValue('') }
    catch (e) { setProblem(message(e)) } finally { setBusy(false) }
  }
  return <form onSubmit={save} className="grid gap-3 border-t-2 border-cielo pt-4">
    <p className="font-semibold">Clave del perfil</p>
    <p className="text-sm">Escribe una clave nueva para esta cuenta. Queda en uso desde ya y sus sesiones abiertas se cierran.</p>
    <label className="font-semibold">Clave nueva
      <span className="mt-1.5 flex gap-2">
        <input type={visible ? 'text' : 'password'} value={value} onChange={e => setValue(e.target.value)} required minLength={10} maxLength={128}
          autoComplete="new-password" spellCheck={false} className={input + ' mt-0 flex-1'} />
        <Button type="button" variant="contorno" onClick={() => setVisible(!visible)}>{visible ? 'Ocultar' : 'Mostrar'}</Button>
      </span>
    </label>
    <p className="text-sm text-carbon/75">Entre 10 y 128 caracteres.</p>
    {problem && <p role="alert" className="rounded-xl border-2 border-rojo p-3 font-semibold">{problem}</p>}
    {saved && <div role="status"><TemporaryPassword value={saved} email={acceso(user)} titulo="Clave nueva guardada" /></div>}
    <Button variant="contorno" disabled={busy || value.length < 10} className="justify-self-start">Guardar clave</Button>
  </form>
}

function Action({ icon, title, text, children }: { icon: 'silencio' | 'bloqueo'; title: string; text: string; children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-4">
    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-cielo text-purpura"><Icon name={icon} /></span>
    <span className="min-w-[12rem] flex-1"><span className="block font-bold">{title}</span><span className="text-sm">{text}</span></span>
    {children}
  </div>
}
