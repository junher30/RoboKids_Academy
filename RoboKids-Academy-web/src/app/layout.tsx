import '@fontsource-variable/montserrat'
import './globals.css'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: { default: 'Tecnischool CEA', template: '%s · Tecnischool CEA' },
  description: 'CEA School: plataforma escolar con IA y Mecatrónica, kits de robótica y programación.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="es"><body>{children}</body></html>
}
