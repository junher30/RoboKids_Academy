import type { ButtonHTMLAttributes } from 'react'

const variants = {
  // Blanco sobre rojo alcanza 4,2:1; por eso el texto es grande y en negrita (mínimo WCAG AA de 3:1).
  principal: 'bg-rojo text-blanco text-[1.1875rem] hover:bg-purpura',
  cta: 'bg-azul text-blanco hover:bg-purpura',
  contorno: 'border-2 border-azul text-azul hover:border-purpura hover:bg-purpura hover:text-blanco',
}

export function Button({ variant, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant: keyof typeof variants }) {
  return <button className={`min-h-12 rounded-xl px-5 py-2.5 font-bold transition-colors disabled:opacity-60 ${variants[variant]} ${className}`} {...props} />
}
