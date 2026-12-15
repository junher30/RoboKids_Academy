'use client'

import { useState, type ChangeEvent } from 'react'
import { api } from '@/api'
import { Avatar } from '@/components/Avatar'
import { Load } from '@/components/Load'
import { useApi } from '@/useApi'
import { useAccount, useRefreshAccount } from '../account'
import { Aviso, Etiqueta, box, boton, botonSuave, useAccion } from './academico/ui'

type Datos = { vigente: number | null; propuesta: { fecha: number; rechazada: boolean } | null; directa: boolean }
const LADO = 320

/** Recorta al centro y reduce la imagen en el navegador. Al redibujarla se pierden también sus metadatos, como la ubicación. */
async function reducir(archivo: File) {
  const imagen = await createImageBitmap(archivo)
  const lado = Math.min(imagen.width, imagen.height), lienzo = document.createElement('canvas')
  lienzo.width = lienzo.height = LADO
  const c = lienzo.getContext('2d')!
  c.fillStyle = '#FFFFFF'
  c.fillRect(0, 0, LADO, LADO)
  c.drawImage(imagen, (imagen.width - lado) / 2, (imagen.height - lado) / 2, lado, lado, 0, 0, LADO, LADO)
  return lienzo.toDataURL('image/jpeg', 0.82)
}

export function FotoPerfil() {
  const account = useAccount(), refrescar = useRefreshAccount()
  const { data, error, load } = useApi<Datos>('/me/photo')
  const { ocupado, aviso, ejecutar } = useAccion()
  const [vista, setVista] = useState('')
  const [malo, setMalo] = useState('')
  if (!data) return <Load error={error} retry={load} />
  async function elegir(event: ChangeEvent<HTMLInputElement>) {
    const archivo = event.target.files?.[0]
    event.target.value = ''
    if (!archivo) return
    setMalo('')
    try { setVista(await reducir(archivo)) } catch { setVista(''); setMalo('No se pudo abrir esa imagen. Prueba con una foto JPG o PNG.') }
  }
  const { propuesta, directa } = data
  return <section className={box + ' grid max-w-xl gap-5'}>
    <div className="flex flex-wrap items-center gap-5">
      {vista ? <img src={vista} alt="Vista previa de tu foto" className="size-32 rounded-full object-cover" /> : <Avatar id={account.id} name={account.nombre} version={data.vigente} className="size-32 text-4xl" />}
      <div className="min-w-0 flex-1"><p className="text-xl font-extrabold break-words text-azul">{account.nombre}</p>
        <p>{vista ? 'Así se verá tu foto.' : data.vigente ? 'Esta es tu foto actual.' : 'Todavía no tienes foto.'}</p></div>
    </div>
    {propuesta && !vista && <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-cielo p-4">
      <img src={`/v1/photos/${account.id}?propuesta=1&v=${propuesta.fecha}`} alt="Foto que enviaste" className="size-16 rounded-full object-cover" />
      <div className="min-w-0 flex-1"><Etiqueta tono={propuesta.rechazada ? 'mal' : 'ok'}>{propuesta.rechazada ? 'No autorizada' : 'Espera autorización'}</Etiqueta>
        <p className="mt-1">{propuesta.rechazada ? 'La administración no autorizó esta foto. Puedes enviar otra.' : 'La administración debe autorizarla antes de que aparezca en tu perfil.'}</p></div>
    </div>}
    {!directa && <p className="text-sm">Las fotos de estudiantes y docentes las autoriza la administración. Usa una foto tuya, de frente y sin otras personas.</p>}
    <div className="flex flex-wrap gap-3">
      {vista ? <>
        <button disabled={ocupado} className={boton} onClick={async () => { if (await ejecutar(() => api('/me/photo', { imagen: vista }), directa ? 'Tu foto quedó guardada.' : 'Foto enviada. Aparecerá en tu perfil cuando la administración la autorice.')) { setVista(''); void load(); refrescar() } }}>{directa ? 'Guardar foto' : 'Enviar para autorizar'}</button>
        <button disabled={ocupado} className={botonSuave + ' min-h-12'} onClick={() => setVista('')}>Cancelar</button>
      </> : <label className={boton + ' cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-purpura'}>Elegir una foto<input type="file" accept="image/jpeg,image/png,image/webp" onChange={elegir} className="sr-only" /></label>}
      {!vista && (data.vigente || propuesta) && <button disabled={ocupado} className={botonSuave + ' min-h-12'} onClick={async () => { if (confirm('¿Quitar tu foto?') && await ejecutar(() => api('/me/photo', undefined, 'DELETE'), 'Foto eliminada.')) { void load(); refrescar() } }}>Quitar mi foto</button>}
    </div>
    {malo && <p role="alert" className="font-semibold text-rojo">{malo}</p>}
    <Aviso aviso={aviso} />
  </section>
}
