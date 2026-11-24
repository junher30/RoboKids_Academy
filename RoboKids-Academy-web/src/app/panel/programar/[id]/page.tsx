import type { Metadata } from 'next'
import { EditorPage } from './EditorPage'

export const metadata: Metadata = { title: 'Editor de bloques' }

export default function Page() {
  return <EditorPage />
}
