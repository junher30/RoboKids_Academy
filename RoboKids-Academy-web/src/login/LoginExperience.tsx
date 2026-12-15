'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { salesDemo } from '@/demo'
import { Logo } from '@/components/Logo'
import { LoginForm } from './LoginForm'
import type { Mood } from './LoginScene'

// La escena se carga aparte: el formulario funciona desde el primer momento.
const LoginScene = dynamic(() => import('./LoginScene').then(m => m.LoginScene), { ssr: false })

export function LoginExperience() {
  const [mood, setMood] = useState<Mood>('idle')
  const [errors, setErrors] = useState(0)
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-[1.25fr_1fr] lg:grid-rows-1">
      <section className="relative flex flex-col overflow-hidden rounded-b-[2rem] bg-azul text-blanco lg:rounded-none lg:rounded-r-[3rem]">
        <div className="flex items-center gap-4 px-5 pt-4 lg:gap-8 lg:px-12 lg:pt-12 xl:px-16">
          <Logo view="completo" loops="infinite" className="login-line h-24 lg:hidden" />
          <div className="min-w-0">
            <h1 className="login-line text-xl leading-tight font-extrabold tracking-tight text-balance [--d:60ms] sm:text-2xl lg:max-w-[16ch] lg:text-5xl lg:leading-[1.08] xl:text-6xl">Robótica y programación para la escuela</h1>
            <p className="login-line mt-4 hidden max-w-[36ch] text-xl [--d:110ms] lg:block">Construye figuras en 3D, programa con bloques y entrega tus proyectos.</p>
          </div>
        </div>
        <div className="mb-3 h-52 sm:h-72 lg:mb-0 lg:h-auto lg:min-h-0 lg:flex-1"><LoginScene mood={mood} errors={errors} /></div>
      </section>
      <section className="flex items-start justify-center px-5 py-8 sm:px-10 lg:items-center">
        <div className="w-full max-w-sm">
          <Logo view="azul" loops="infinite" className="login-line mx-auto mb-6 hidden h-[clamp(6rem,calc(100dvh-31rem),17rem)] lg:block" />
          <h2 className="login-line text-3xl font-extrabold tracking-tight [--d:90ms]">Entra a tu cuenta</h2>
          {salesDemo && <p className="mt-3 rounded-xl bg-amarillo/40 px-4 py-2 font-semibold">Sitio de demostración. Todos los datos son ficticios.</p>}
          <LoginForm onMood={setMood} onError={() => setErrors(n => n + 1)} />
        </div>
      </section>
    </main>
  )
}
