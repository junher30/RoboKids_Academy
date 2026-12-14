'use client'

import Link from 'next/link'
import { Icon } from '@/components/Icon'
import { useAccount } from '../account'
import { schoolGroupsFor } from '../menu'

/** «También en …»: los demás apartados del grupo que la cuenta puede abrir. */
export function Otros({ grupo, actual }: { grupo: string; actual: string }) {
  const account = useAccount()
  const others = schoolGroupsFor(account).find(g => g.title === grupo)?.items.filter(i => i.slug !== actual) ?? []
  if (!others.length) return null
  return <div className="print:hidden">
    <h2 className="mt-10 text-xl font-extrabold text-azul">También en {grupo.toLowerCase()}</h2>
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
      {others.map(o => <li key={o.slug}>
        <Link href={'/panel/escolar/' + o.slug} className="press flex h-full items-center gap-3 rounded-2xl bg-blanco p-4 shadow-[0_10px_24px_-18px_rgb(63_81_181/.6)] hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-16px_rgb(63_81_181/.6)] transition">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-cielo text-purpura"><Icon name={o.icon} className="size-6" /></span>
          <span><span className="block font-bold text-azul">{o.label}</span><span className="text-sm text-carbon/75">{o.text}</span></span>
        </Link>
      </li>)}
    </ul>
  </div>
}
