import type { Metadata } from 'next'
import { Logo } from '@/components/Logo'
import { LoginForm } from './LoginForm'

export const metadata: Metadata = { title: 'Iniciar sesión' }

const tiles = ['bg-azul', 'bg-rojo', 'bg-amarillo', 'bg-purpura']

export default function LoginPage() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-6xl items-center gap-10 px-5 py-8 md:grid-cols-2 md:gap-16">
      <section>
        <Logo className="h-auto max-w-full md:max-w-md" />
        <h1 className="mt-6 text-3xl font-extrabold text-balance md:text-5xl">Aprende robótica construyendo</h1>
        <p className="mt-4 max-w-prose text-lg">Programación, kits y experiencias STEM en un solo lugar.</p>
        <div aria-hidden="true" className="mt-8 hidden gap-3 md:flex">
          {tiles.map((color, i) => <span key={color} className={`size-12 rounded-xl ${color} ${i % 2 ? 'rotate-6' : '-rotate-6'}`} />)}
        </div>
      </section>
      <section className="rounded-2xl border-2 border-gris p-6 sm:p-10">
        <h2 className="text-2xl font-bold">Iniciar sesión</h2>
        <LoginForm />
      </section>
    </main>
  )
}
