import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Icon } from '@/components/Icon'
import { schoolGroups } from '../../menu'
import { ChangePassword } from '../ChangePassword'
import { Mensajes } from '../Mensajes'
import { Academico } from '../academico/Academico'
import { SchoolModule as Simulated } from '../Simulated'

type Props = { params: Promise<{ modulo: string }> }

function find(slug: string) {
  for (const group of schoolGroups) {
    const item = group.items.find(i => i.slug === slug)
    if (item) return { group, item }
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { modulo } = await params
  return { title: find(modulo)?.item.label ?? 'Plataforma escolar' }
}

export default async function SchoolModule({ params }: Props) {
  const { modulo } = await params
  const found = find(modulo)
  if (!found) notFound()
  const { group, item } = found
  const others = group.items.filter(i => i !== item)
  return <section className="enter max-w-5xl">
    <p className="font-bold text-purpura print:hidden">Plataforma escolar · {group.title}</p>
    <h1 className="mt-1 text-3xl font-extrabold text-azul md:text-4xl print:hidden">{item.label}</h1>
    {/* Cambiar Clave, la bandeja de entrada y el grupo Académico ya funcionan con datos reales para todas las cuentas. */}
    {item.slug === 'cambiar-clave' ? <ChangePassword /> : item.slug === 'bandeja-de-entrada' ? <Mensajes /> : group.title === 'Académico' ? <Academico slug={item.slug} /> : <Simulated slug={item.slug} fallback={<>
      <div className="mt-6 overflow-hidden rounded-3xl bg-blanco shadow-[0_18px_40px_-24px_rgb(63_81_181/.5)]">
        <div className="flex items-center gap-4 bg-azul p-6 text-blanco">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-amarillo text-carbon"><Icon name={item.icon} className="size-8" /></span>
          <div>
            <p className="text-lg font-bold">{item.text}</p>
            <p className="mt-1 text-blanco/75">Este apartado llega en una próxima entrega.</p>
          </div>
        </div>
        <div className="p-6">
          <p className="text-lg">Mientras tanto, puedes seguir aprendiendo en Robótica.</p>
          <Link href="/panel/kits" className="press mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-amarillo px-6 font-bold text-carbon">Ir a Robótica <Icon name="flecha" className="size-5" /></Link>
        </div>
      </div>
    </>} />}
    {others.length > 0 && <div className="print:hidden">
      <h2 className="mt-10 text-xl font-extrabold text-azul">También en {group.title.toLowerCase()}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {others.map(o => <li key={o.slug}>
          <Link href={'/panel/escolar/' + o.slug} className="press flex h-full items-center gap-3 rounded-2xl bg-blanco p-4 shadow-[0_10px_24px_-18px_rgb(63_81_181/.6)] hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-16px_rgb(63_81_181/.6)] transition">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-cielo text-purpura"><Icon name={o.icon} className="size-6" /></span>
            <span><span className="block font-bold text-azul">{o.label}</span><span className="text-sm text-carbon/75">{o.text}</span></span>
          </Link>
        </li>)}
      </ul>
    </div>}
  </section>
}
