import type { Metadata } from 'next'
import { KitList } from './KitList'

export const metadata: Metadata = { title: 'Kits' }

export default function Page() {
  return <KitList />
}
