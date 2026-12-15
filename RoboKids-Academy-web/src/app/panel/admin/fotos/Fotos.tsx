'use client'

import { api } from '@/api'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount } from '../../account'
import { Aviso, Vacio, box, boton, botonSuave, useAccion } from '../../escolar/academico/ui'

type Pendiente = { id: string; nombre: string; acceso: string; roles: string[]; fecha: number }

/** Fotos de perfil que enviaron estudiantes y docentes y esperan la decisión de la administración. */
export function Fotos() {
  const account = useAccount()
  return <>
    <p className="font-bold text-purpura">Administración</p>
    <h1 className="mt-1 text-3xl font-extrabold text-azul md:text-4xl">Fotos por autorizar</h1>
    <div className="mt-6 grid gap-6">{account.permisos.includes('usuarios.administrar') ? <Lista /> : <Vacio>Tu cuenta no puede autorizar fotos.</Vacio>}</div>
  </>
}

function Lista() {
  const { data, error, load } = useApi<Pendiente[]>('/admin/photos')
  const { ocupado, aviso, ejecutar } = useAccion()
  if (!data) return <Load error={error} retry={load} />
  const decidir = async (p: Pendiente, autorizar: boolean) => { await ejecutar(() => api(`/admin/photos/${p.id}`, { autorizar, fecha: p.fecha }), autorizar ? `Foto de ${p.nombre} autorizada.` : `Foto de ${p.nombre} rechazada.`); void load() }
  return <><Aviso aviso={aviso} />{data.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.map(p => <li key={p.id} className={box + ' grid justify-items-center gap-3 text-center'}>
    <img src={`/v1/photos/${p.id}?propuesta=1&v=${p.fecha}`} alt={`Foto que envió ${p.nombre}`} className="size-40 rounded-full object-cover" />
    <div className="w-full min-w-0"><h2 className="text-lg font-extrabold break-words text-azul">{p.nombre}</h2><p className="text-sm break-all">{p.acceso}</p><p className="text-sm font-semibold">{p.roles.includes('profesor') ? 'Docente' : 'Estudiante'}</p></div>
    <div className="flex flex-wrap justify-center gap-2"><button disabled={ocupado} aria-label={`Autorizar la foto de ${p.nombre}`} className={boton} onClick={() => decidir(p, true)}>Autorizar</button><button disabled={ocupado} aria-label={`Rechazar la foto de ${p.nombre}`} className={botonSuave + ' min-h-12'} onClick={() => decidir(p, false)}>Rechazar</button></div>
  </li>)}</ul> : <Vacio>No hay fotos por autorizar.</Vacio>}</>
}
