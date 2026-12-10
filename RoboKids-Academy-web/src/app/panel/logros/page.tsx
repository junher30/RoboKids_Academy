import type { Metadata } from 'next'
import { Rewards } from './Rewards'

export const metadata: Metadata = { title: 'Mis logros' }

export default function Page() {
  return <Rewards />
}
