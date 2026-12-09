'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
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
      <section className="relative flex flex-col overflow-hidden rounded-b-[2rem] bg-azul bg-[radial-gradient(circle_at_18%_12%,rgb(255_215_62/.22),transparent_42%),radial-gradient(circle_at_85%_90%,rgb(31_79_180/.55),transparent_50%)] text-blanco lg:rounded-none lg:rounded-r-[3rem]">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-2 bg-amarillo" />
        <div className="flex items-center gap-4 px-5 pt-4 lg:gap-8 lg:px-12 lg:pt-12 xl:px-16">
          <Logo className="login-line h-24 lg:hidden" />
          <div className="min-w-0">
            <h1 className="login-line text-6xl leading-none font-extrabold tracking-tight [--d:60ms] lg:text-8xl xl:text-9xl">CEA</h1>
            <p className="login-line mt-4 hidden max-w-[36ch] text-xl [--d:110ms] lg:block">Kits de robótica, taller 3D y programación por bloques, en la plataforma del colegio.</p>
          </div>
        </div>
        <div className="mb-3 h-52 sm:h-72 lg:mb-0 lg:h-auto lg:min-h-0 lg:flex-1"><LoginScene mood={mood} errors={errors} /></div>
      </section>
      <section className="flex items-start justify-center px-5 py-8 sm:px-10 lg:items-center">
        <div className="w-full max-w-sm">
          <Logo className="login-line mx-auto mb-3 hidden h-[clamp(6rem,calc(100dvh-33rem),15rem)] lg:block" />
          <p className="login-line mb-8 hidden text-center text-xl font-extrabold tracking-wide text-purpura uppercase [--d:60ms] lg:block">Tecnischool</p>
          <h2 className="login-line text-3xl font-extrabold tracking-tight [--d:90ms]">Entra a tu cuenta</h2>
          <LoginForm onMood={setMood} onError={() => setErrors(n => n + 1)} />
        </div>
      </section>
    </main>
  )
}
