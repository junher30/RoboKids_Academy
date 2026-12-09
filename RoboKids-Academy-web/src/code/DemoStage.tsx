'use client'

import { useEffect, useState } from 'react'
import { Stage } from './Stage'
import { crearEscena, retos } from './retos'

const escena = crearEscena(retos.find(r => r.id === 'la-esquina')!)
// Solución del reto: avanzar 3, girar, avanzar 2, girar, avanzar 1.
const route = [[1, 1, 0], [2, 1, 0], [3, 1, 0], [3, 1, 1], [3, 2, 1], [3, 3, 1], [3, 3, 0], [4, 3, 0]]

// Recorre un reto real una sola vez, al abrir la página de acceso.
export function DemoStage() {
  const [step, setStep] = useState(-1)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setStep(route.length - 1); return }
    let next = 0
    const timer = setInterval(() => { setStep(next++); if (next === route.length) clearInterval(timer) }, 450)
    return () => clearInterval(timer)
  }, [])
  const [x, y, dir] = step < 0 ? [0, 1, 0] : route[step]
  return <Stage escena={escena} estado={{ x, y, dir, estrellas: [] }} />
}
