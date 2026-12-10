import type { Metadata } from 'next'
import { KitRoute } from './KitRoute'

export const metadata: Metadata = { title: 'Ruta del kit' }

export default function Page() {
  return <KitRoute />
}
