import '@fontsource-variable/montserrat'
import './globals.css'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: { default: 'RoboKids Academy', template: '%s · RoboKids Academy' },
  description: 'Plataforma educativa STEM con programación, robótica y kits.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="es"><body>{children}</body></html>
}
