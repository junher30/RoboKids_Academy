// Mapa: # pared, . libre, * estrella, M meta, > v < ^ robot con su dirección.
export type Reto = { id: string; titulo: string; pista: string; mapa: string[] }

export const retos: Reto[] = [
  { id: 'primeros-pasos', titulo: 'Primeros pasos', pista: 'Lleva el robot hasta la meta. Cuenta las casillas antes de avanzar.',
    mapa: ['.......', '.......', '>...M..', '.......', '.......'] },
  { id: 'la-esquina', titulo: 'La esquina', pista: 'Hay una pared: avanza, gira y sigue hasta la meta.',
    mapa: ['.......', '>...###', '###.###', '###.M..', '.......'] },
  { id: 'escalera', titulo: 'La escalera', pista: 'El mismo movimiento se repite. ¿Puedes usar un ciclo?',
    mapa: ['>.#####', '#..####', '##..###', '###..##', '####.M#'] },
  { id: 'estrellas', titulo: 'Recolector', pista: 'Recoge todas las estrellas antes de llegar a la meta.',
    mapa: ['>.*.*..', '######.', '..*..*.', '.######', '.*..M..'] },
  { id: 'laberinto', titulo: 'Laberinto', pista: 'Usa «repetir hasta la meta» y «hay pared delante» para decidir el camino.',
    mapa: ['>....##', '####.##', '##...##', '##.####', '##....M'] },
  { id: 'radar', titulo: 'Radar de pasillo', pista: 'Usa las casillas libres delante como número de pasos. Recoge la estrella, apunta al sur y vuelve a medir.',
    mapa: ['>....*#', '#####.#', '#####.#', '#####M#'] },
  { id: 'barrido', titulo: 'Barrido de muestras', pista: 'Recorre las filas en zigzag. Comprueba cada casilla antes de recoger y muestra cuántas estrellas quedan.',
    mapa: ['>.*..*', '#####.', '*...*.', '.#####', '.*...M'] },
]

export type Estado = { x: number; y: number; dir: number; mensaje?: string; estrellas: string[] }
export type Escena = { ancho: number; alto: number; paredes: Set<string>; meta: string; inicio: Estado }

// Direcciones en sentido horario: este, sur, oeste, norte.
export const pasos = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const

export function crearEscena(reto: Reto): Escena {
  const escena: Escena = { ancho: reto.mapa[0].length, alto: reto.mapa.length, paredes: new Set(), meta: '', inicio: { x: 0, y: 0, dir: 0, estrellas: [] } }
  reto.mapa.forEach((fila, y) => [...fila].forEach((c, x) => {
    const dir = '>v<^'.indexOf(c)
    if (c === '#') escena.paredes.add(x + ',' + y)
    if (c === '*') escena.inicio.estrellas.push(x + ',' + y)
    if (c === 'M') escena.meta = x + ',' + y
    if (dir >= 0) Object.assign(escena.inicio, { x, y, dir })
  }))
  return escena
}
