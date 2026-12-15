'use client'

import { Icon } from '@/components/Icon'
import { isDemo, useAccount } from '../account'

export function EtiquetaDemo() {
  return isDemo(useAccount().email) && <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-amarillo/60 px-3 py-1 text-sm font-bold text-azul print:hidden">
    <Icon name="alerta" className="size-4" /> Cuenta de demostración · datos ficticios guardados en la base
  </p>
}
