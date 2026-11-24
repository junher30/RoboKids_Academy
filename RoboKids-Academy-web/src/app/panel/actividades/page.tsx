import type { Metadata } from 'next'
import { ActivityList } from './ActivityList'

export const metadata: Metadata = { title: 'Actividades' }

export default function Page() {
  return <ActivityList />
}
