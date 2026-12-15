// Física de los cubos del inicio: caen, rebotan, se empujan y se apilan. Solo se mueven a lo ancho y a lo alto.
// Va aparte del dibujo para poder probarla sin pantalla.

export type Cube = {
  letter: string; x: number; y: number; vx: number; vy: number
  /** Segundos que espera antes de caer al abrir la página. */
  delay: number
  /** Adónde lo lleva el dedo o el ratón mientras está agarrado. */
  held?: { x: number; y: number }
}
/** Lado del cubo con un margen, porque están un poco girados. */
export const size = 1.58
const gravity = 42, maxSpeed = 60, throwSpeed = 2.5
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Avanza un paso corto (1/120 s). `limit` es hasta dónde llega el centro de un cubo a cada lado. */
export function step(cubes: Cube[], dt: number, limit: number) {
  for (const c of cubes) {
    if (c.delay > 0) { c.delay -= dt; continue }
    if (c.held) {
      // Sigue al puntero con velocidad propia: al soltarlo conserva el impulso.
      c.vx = clamp((c.held.x - c.x) * 20, -maxSpeed, maxSpeed)
      c.vy = clamp((c.held.y - c.y) * 20, -maxSpeed, maxSpeed)
    } else c.vy -= gravity * dt
    c.x += c.vx * dt
    c.y += c.vy * dt
    if (Math.abs(c.x) > limit) { c.x = Math.sign(c.x) * limit; c.vx *= -0.2 }
    ground(c, 0, dt)
  }
  for (let i = 0; i < cubes.length; i++) for (let j = i + 1; j < cubes.length; j++) {
    const a = cubes[i]!, b = cubes[j]!
    if (a.delay > 0 || b.delay > 0) continue
    const dx = b.x - a.x, dy = b.y - a.y, overX = size - Math.abs(dx), overY = size - Math.abs(dy)
    if (overX <= 0 || overY <= 0) continue
    if (overY < overX) {
      const [low, high] = dy >= 0 ? [a, b] : [b, a]
      ground(high, low.y + size, dt)
      continue
    }
    // El que está agarrado empuja; los demás se reparten el choque.
    const side = dx >= 0 ? 1 : -1, part = a.held ? 0 : b.held ? 1 : 0.5
    a.x = clamp(a.x - side * overX * part, -limit, limit)
    b.x = clamp(b.x + side * overX * (1 - part), -limit, limit)
    const speed = (a.vx + b.vx) / 2
    if (!a.held) a.vx = speed
    if (!b.held) b.vx = speed
  }
}

/** Lo suelta: conserva un impulso moderado, para que no salga disparado. */
export function drop(c: Cube) {
  c.held = undefined
  c.vx = clamp(c.vx, -throwSpeed, throwSpeed)
  c.vy = clamp(c.vy, -throwSpeed, throwSpeed)
}

/** Apoya el cubo en una altura, con un rebote corto y roce. */
function ground(c: Cube, height: number, dt: number) {
  if (c.y > height) return
  c.y = height
  if (c.vy < 0) c.vy = c.vy < -2.5 ? c.vy * -0.28 : 0
  if (!c.held) c.vx *= Math.exp(-7 * dt)
}

export const resting = (c: Cube) => c.delay <= 0 && !c.held && Math.abs(c.vx) < 0.05 && Math.abs(c.vy) < 0.4
/** La palabra que forman de izquierda a derecha, o nada si hay alguno apilado o en movimiento. */
export const word = (cubes: Cube[]) => cubes.every(c => resting(c) && c.y < 0.1) ? [...cubes].sort((a, b) => a.x - b.x).map(c => c.letter).join('') : null
