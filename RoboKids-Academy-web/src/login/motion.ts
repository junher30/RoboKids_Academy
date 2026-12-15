// Movimiento del celular. Se calcula aparte para poder probarlo sin un teléfono.

type Access = { requestPermission?: () => Promise<'granted' | 'denied'> }
const sensors = () => ['DeviceMotionEvent', 'DeviceOrientationEvent'].map(name => (globalThis as unknown as Record<string, Access | undefined>)[name])

/** iPhone y iPad piden permiso, y solo lo aceptan al tocar un botón. Algunos Chrome también tienen esta función, aunque no la exijan. */
export const needsPermission = () => sensors().some(s => typeof s?.requestPermission === 'function')
export async function askPermission() {
  // Se piden a la vez: después de esperar una respuesta el toque ya no cuenta.
  const answers = await Promise.all(sensors().map(s => s?.requestPermission?.() ?? 'granted'))
  return answers.every(a => a === 'granted')
}

/** Cuánto cae hacia la derecha de la pantalla, de -1 a 1. `beta` y `gamma` en grados; `angle` es el giro de la pantalla. */
export function lean(beta: number, gamma: number, angle: number) {
  const rad = Math.PI / 180, b = beta * rad, g = gamma * rad, a = angle * rad
  // Dirección de la gravedad vista desde el celular. Sirve igual acostado que de pie.
  return Math.cos(b) * Math.sin(g) * Math.cos(a) + Math.sin(b) * Math.sin(a)
}

/** Separa las sacudidas de la gravedad. Devuelve la fuerza en m/s². */
export function shakeMeter() {
  let rest: number[] | undefined
  return (x: number, y: number, z: number) => {
    const now = [x, y, z]
    if (!rest) { rest = now; return 0 }
    const force = Math.hypot(...now.map((v, i) => v - rest![i]!))
    rest = rest.map((v, i) => v + (now[i]! - v) * 0.12)
    return force
  }
}
