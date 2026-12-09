import type { ButtonHTMLAttributes } from 'react'

const variants = {
  // Blanco sobre rojo alcanza 4,2:1; por eso el texto es grande y en negrita (mínimo WCAG AA de 3:1).
  principal: 'bg-rojo text-blanco text-[1.1875rem] hover:bg-purpura',
  cta: 'bg-azul text-blanco hover:bg-purpura',
  contorno: 'border-2 border-azul text-azul hover:border-purpura hover:bg-purpura hover:text-blanco',
}
export type Variant = keyof typeof variants

// También da aspecto de botón a un enlace.
export const buttonClass = (variant: Variant, extra = '') =>
  `press inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-2.5 font-bold disabled:opacity-60 ${variants[variant]} ${extra}`

export function Button({ variant, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant: Variant }) {
  return <button className={buttonClass(variant, className)} {...props} />
}
