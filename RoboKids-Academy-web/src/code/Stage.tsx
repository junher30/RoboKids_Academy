'use client'

import { useState } from 'react'
import type { Escena, Estado } from './retos'

const s = 60
const colors = { pared: 'var(--color-azul)', meta: 'var(--color-rojo)', estrella: 'var(--color-amarillo)' }
const names = ['el este', 'el sur', 'el oeste', 'el norte']

export function Stage({ escena, estado }: { escena: Escena; estado: Estado }) {
  // Ángulo acumulado: del norte al este el robot gira 90°, no 270° en sentido contrario.
  const [turn, setTurn] = useState({ dir: estado.dir, angle: estado.dir * 90 })
  if (turn.dir !== estado.dir) {
    const step = ((estado.dir - turn.dir + 6) % 4) - 2
    setTurn({ dir: estado.dir, angle: turn.angle + step * 90 })
  }
  const at = (key: string) => key.split(',').map(Number)
  const [mx, my] = at(escena.meta)
  return (
    <svg viewBox={`-2 -2 ${escena.ancho * s + 4} ${escena.alto * s + 4}`} className="w-full" role="img"
      aria-label={`${estado.mensaje ? `Robo dice: ${estado.mensaje}. ` : ''}Robot en columna ${estado.x + 1}, fila ${estado.y + 1}, mirando hacia ${names[estado.dir]}. Estrellas pendientes: ${estado.estrellas.length}. Meta en columna ${mx + 1}, fila ${my + 1}.`}>
      {Array.from({ length: escena.ancho * escena.alto }, (_, i) =>
        <rect key={i} x={(i % escena.ancho) * s} y={Math.floor(i / escena.ancho) * s} width={s} height={s} fill="var(--color-blanco)" stroke="var(--color-gris)" strokeWidth="2" />)}
      {[...escena.paredes].map(key => { const [x, y] = at(key); return <rect key={key} x={x * s + 3} y={y * s + 3} width={s - 6} height={s - 6} rx="10" fill={colors.pared} /> })}
      <g transform={`translate(${mx * s} ${my * s})`}>
        <path d="M18 50V10" stroke="var(--color-carbon)" strokeWidth="4" strokeLinecap="round" /><path d="M18 11h26l-7 9 7 9H18Z" fill={colors.meta} />
      </g>
      {estado.estrellas.map(key => { const [x, y] = at(key); return <path key={key} transform={`translate(${x * s + 30} ${y * s + 30})`} d="m0-19 5.6 12.2 13.4 1.4-10 9 2.8 13.2L0 9l-11.8 6.8 2.8-13.2-10-9 13.4-1.4Z" fill={colors.estrella} stroke="var(--color-carbon)" strokeWidth="2" strokeLinejoin="round" /> })}
      {/* Robo, la mascota, vista desde arriba: la flecha naranja marca hacia dónde mira. */}
      <g className="transition-transform duration-300 ease-in-out motion-reduce:transition-none" style={{ transform: `translate(${estado.x * s + 30}px, ${estado.y * s + 30}px) rotate(${turn.angle}deg)` }}>
        <path d="M17-9 27 0l-10 9Z" fill="var(--color-naranja)" />
        <circle r="19" fill="#FFFFFF" stroke="#9AA3B5" strokeWidth="2" />
        <path d="M-19-2A19 19 0 0 1-12-15" stroke="#D9182B" strokeWidth="5" fill="none" />
        <circle cx="7" cy="-7" r="6.5" fill="#fff" stroke="#8B8D90" strokeWidth="3" /><circle cx="7" cy="7" r="6.5" fill="#fff" stroke="#8B8D90" strokeWidth="3" />
        <circle cx="9" cy="-7" r="3" fill="#38A9F0" /><circle cx="9" cy="7" r="3" fill="#38A9F0" />
        <path d="M-12-6h7v12h-7z" fill="#D9182B" />
      </g>
      {/* Bocadillo de «decir», como en Scratch: no gira con el robot. */}
      {estado.mensaje && <g transform={`translate(${Math.min(estado.x * s + 34, escena.ancho * s - 150)} ${Math.max(estado.y * s - 46, 4)})`}>
        <rect width="146" height="40" rx="14" fill="#fff" stroke="#9AA3B5" strokeWidth="2" />
        <path d="M18 39l-6 12 16-12" fill="#fff" stroke="#9AA3B5" strokeWidth="2" />
        <text x="73" y="26" textAnchor="middle" fontSize="16" fontWeight="700" fill="#212121" fontFamily="Montserrat Variable, sans-serif">{estado.mensaje.length > 15 ? estado.mensaje.slice(0, 14) + '…' : estado.mensaje}</text>
      </g>}
    </svg>
  )
}
