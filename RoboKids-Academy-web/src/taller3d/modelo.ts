// Modelo del Taller 3D: piezas hechas con formas básicas sobre un plano de trabajo.
// Las medidas van en milímetros; el plano mide 200 × 200 mm, como un plano de impresión 3D escolar.
// Este archivo no depende de three.js para poder probarse en Node.

export type Forma = 'caja' | 'cilindro' | 'esfera' | 'cono' | 'piramide' | 'cuna' | 'toro'
export type Vec3 = [number, number, number]

/** Una pieza: su forma, centro, giro en grados y medidas (ancho X, alto Y, fondo Z). */
export type Pieza = { id: string; forma: Forma; posicion: Vec3; rotacion: Vec3; tamano: Vec3; color: string; grupo: string | null }
export type Modelo = { piezas: Pieza[] }

export const PLANO = 200
export const LIMITE = 300 // Ninguna pieza sale más allá de ±300 mm ni mide más de 300 mm.
export const MAX_PIEZAS = 200

export const FORMAS: { forma: Forma; nombre: string; tamano: Vec3; color: string }[] = [
  { forma: 'caja', nombre: 'Caja', tamano: [20, 20, 20], color: '#E53935' },
  { forma: 'cilindro', nombre: 'Cilindro', tamano: [20, 20, 20], color: '#FB8C00' },
  { forma: 'esfera', nombre: 'Esfera', tamano: [20, 20, 20], color: '#3F51B5' },
  { forma: 'cono', nombre: 'Cono', tamano: [20, 20, 20], color: '#7B1FA2' },
  { forma: 'piramide', nombre: 'Pirámide', tamano: [20, 20, 20], color: '#FBC02D' },
  { forma: 'cuna', nombre: 'Cuña', tamano: [20, 20, 20], color: '#43A047' },
  { forma: 'toro', nombre: 'Aro', tamano: [20, 6, 20], color: '#00ACC1' },
]
export const COLORES = ['#E53935', '#FB8C00', '#FBC02D', '#43A047', '#00ACC1', '#3F51B5', '#7B1FA2', '#EC407A', '#795548', '#9E9E9E', '#212121', '#FFFFFF']

const nuevoId = () => Math.random().toString(36).slice(2, 10)
const redondo = (n: number) => Math.round(n * 100) / 100

/** Nueva pieza apoyada en el plano. Si el centro está ocupado, se corre hacia la derecha. */
export function crearPieza(modelo: Modelo, forma: Forma): Pieza {
  const base = FORMAS.find(f => f.forma === forma)!
  let x = 0
  while (modelo.piezas.some(p => Math.abs(p.posicion[0] - x) < 10 && Math.abs(p.posicion[2]) < 10) && x < PLANO / 2 - 20) x += 25
  return { id: nuevoId(), forma, posicion: [x, base.tamano[1] / 2, 0], rotacion: [0, 0, 0], tamano: [...base.tamano], color: base.color, grupo: null }
}

/** La selección siempre incluye el grupo completo de cada pieza elegida. */
export function expandir(modelo: Modelo, ids: string[]) {
  const grupos = new Set(modelo.piezas.filter(p => ids.includes(p.id) && p.grupo).map(p => p.grupo))
  return modelo.piezas.filter(p => ids.includes(p.id) || (p.grupo && grupos.has(p.grupo))).map(p => p.id)
}

export function agrupar(modelo: Modelo, ids: string[]): Modelo {
  if (expandir(modelo, ids).length < 2) return modelo
  const grupo = nuevoId()
  const elegidas = new Set(expandir(modelo, ids))
  return { piezas: modelo.piezas.map(p => elegidas.has(p.id) ? { ...p, grupo } : p) }
}

export function desagrupar(modelo: Modelo, ids: string[]): Modelo {
  const elegidas = new Set(expandir(modelo, ids))
  return { piezas: modelo.piezas.map(p => elegidas.has(p.id) ? { ...p, grupo: null } : p) }
}

/** Copia la selección un poco desplazada. Los grupos copiados forman grupos nuevos. Devuelve también los ids nuevos. */
export function duplicar(modelo: Modelo, ids: string[]) {
  const elegidas = modelo.piezas.filter(p => expandir(modelo, ids).includes(p.id))
  const grupos = new Map<string, string>()
  const copias = elegidas.map(p => ({
    ...p, id: nuevoId(), posicion: [p.posicion[0] + 10, p.posicion[1], p.posicion[2] + 10] as Vec3,
    grupo: p.grupo ? grupos.get(p.grupo) ?? grupos.set(p.grupo, nuevoId()).get(p.grupo)! : null,
  }))
  return { modelo: { piezas: [...modelo.piezas, ...copias].slice(0, MAX_PIEZAS) }, ids: copias.map(c => c.id) }
}

export function eliminar(modelo: Modelo, ids: string[]): Modelo {
  const elegidas = new Set(expandir(modelo, ids))
  return { piezas: modelo.piezas.filter(p => !elegidas.has(p.id)) }
}

export function cambiar(modelo: Modelo, ids: string[], cambio: (p: Pieza) => Partial<Pieza>): Modelo {
  const elegidas = new Set(expandir(modelo, ids))
  return { piezas: modelo.piezas.map(p => elegidas.has(p.id) ? limpiar({ ...p, ...cambio(p) }) : p) }
}

/** Mueve la selección: `delta` en milímetros. */
export const mover = (modelo: Modelo, ids: string[], delta: Vec3) =>
  cambiar(modelo, ids, p => ({ posicion: p.posicion.map((v, i) => v + delta[i]) as Vec3 }))

/** Ajusta un valor a la medida permitida y a dos decimales. */
function limpiar(p: Pieza): Pieza {
  const dentro = (v: number) => redondo(Math.min(LIMITE, Math.max(-LIMITE, v)))
  return {
    ...p,
    posicion: p.posicion.map(dentro) as Vec3,
    rotacion: p.rotacion.map(v => redondo(((v % 360) + 540) % 360 - 180)) as Vec3,
    tamano: p.tamano.map(v => redondo(Math.min(LIMITE, Math.max(1, v)))) as Vec3,
  }
}

/** Historial para deshacer y rehacer. */
export type Historial = { pasado: Modelo[]; presente: Modelo; futuro: Modelo[] }
export const iniciar = (presente: Modelo): Historial => ({ pasado: [], presente, futuro: [] })
export function registrar(h: Historial, siguiente: Modelo): Historial {
  if (siguiente === h.presente) return h
  return { pasado: [...h.pasado, h.presente].slice(-100), presente: siguiente, futuro: [] }
}
export const deshacer = (h: Historial): Historial => h.pasado.length
  ? { pasado: h.pasado.slice(0, -1), presente: h.pasado.at(-1)!, futuro: [h.presente, ...h.futuro] } : h
export const rehacer = (h: Historial): Historial => h.futuro.length
  ? { pasado: [...h.pasado, h.presente], presente: h.futuro[0], futuro: h.futuro.slice(1) } : h

/** Lee el contenido guardado de un proyecto. Ignora lo que no tenga forma de pieza válida. */
export function leer(contenido: unknown): Modelo {
  const piezas = (contenido as { piezas?: unknown } | null)?.piezas
  if (!Array.isArray(piezas)) return { piezas: [] }
  const vec = (v: unknown): v is Vec3 => Array.isArray(v) && v.length === 3 && v.every(n => typeof n === 'number' && Number.isFinite(n))
  return {
    piezas: piezas.filter((p): p is Pieza => typeof p === 'object' && p !== null
      && FORMAS.some(f => f.forma === (p as Pieza).forma) && vec((p as Pieza).posicion) && vec((p as Pieza).rotacion) && vec((p as Pieza).tamano)
      && typeof (p as Pieza).color === 'string' && /^#[0-9a-f]{6}$/i.test((p as Pieza).color))
      .slice(0, MAX_PIEZAS)
      .map(p => limpiar({ ...p, id: typeof p.id === 'string' ? p.id.slice(0, 20) : nuevoId(), grupo: typeof p.grupo === 'string' ? p.grupo.slice(0, 20) : null })),
  }
}
