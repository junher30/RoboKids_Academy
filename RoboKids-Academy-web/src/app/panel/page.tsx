import type { Metadata } from 'next'
import { Panel } from './Panel'

export const metadata: Metadata = { title: 'Mi panel' }

export default function PanelPage() {
  return <Panel />
}
