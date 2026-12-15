// Lectura de la lista de estudiantes que el colegio guarda desde Excel como CSV.

export type Fila = { fila: number; nombre: string; codigo: string; curso: string; correo: string }
const plano = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '')
const columnas: Record<keyof Omit<Fila, 'fila'>, string[]> = {
  nombre: ['nombre', 'nombrecompleto', 'nombres', 'estudiante', 'nombreyapellido', 'nombresyapellidos', 'nombredelestudiante'], codigo: ['codigo', 'codigoestudiante', 'codigodelestudiante', 'codigoestudiantil'],
  curso: ['curso', 'grado', 'grupo', 'salon'], correo: ['correo', 'correoelectronico', 'email', 'mail'],
}

/** Excel en español suele guardar en Windows-1252; otros programas, en UTF-8. */
export function decodificar(datos: ArrayBuffer) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(datos) } catch { return new TextDecoder('windows-1252').decode(datos) }
}

/** Separa el CSV respetando las comillas. Cada registro conserva la línea donde empieza. */
function celdas(texto: string, separador: string) {
  const registros: { linea: number; valores: string[] }[] = []
  let valores: string[] = [], valor = '', comillas = false, linea = 1, inicio = 1
  const cerrar = () => { valores.push(valor); if (valores.some(v => v.trim())) registros.push({ linea: inicio, valores }); valores = []; valor = '' }
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]!
    if (c === '\n') linea++
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { valor += '"'; i++ } else if (c === '"') comillas = false
      else valor += c
    } else if (c === '"' && !valor.trim()) { comillas = true; valor = '' }
    else if (c === separador) { valores.push(valor); valor = '' }
    else if (c === '\n') { cerrar(); inicio = linea }
    else if (c !== '\r') valor += c
  }
  cerrar()
  return registros
}

export function leerLista(texto: string): { filas: Fila[]; error?: string } {
  const limpio = texto.replace(/^﻿/, '').replace(/^sep=.\r?\n/i, '')
  if (limpio.startsWith('PK')) return { filas: [], error: 'Este es un archivo de Excel. Ábrelo y guárdalo como CSV.' }
  const primera = limpio.split('\n').find(l => l.trim()) ?? ''
  const separador = [';', '\t', ','].map(s => [s, primera.split(s).length] as const).sort((a, b) => b[1] - a[1])[0]![0]
  const [titulos, ...registros] = celdas(limpio, separador)
  if (!titulos) return { filas: [], error: 'El archivo está vacío.' }
  const donde = (c: keyof typeof columnas) => titulos.valores.findIndex(t => columnas[c].includes(plano(t)))
  const n = donde('nombre'), apellidos = titulos.valores.findIndex(t => ['apellido', 'apellidos'].includes(plano(t))), c = donde('codigo'), g = donde('curso'), m = donde('correo')
  const faltan = [n < 0 && 'nombre', c < 0 && 'codigo', g < 0 && 'curso'].filter(Boolean)
  if (faltan.length) return { filas: [], error: `A la primera fila le falta: ${faltan.join(', ')}. Usa la plantilla.` }
  if (!registros.length) return { filas: [], error: 'La lista no tiene estudiantes.' }
  const v = (r: { valores: string[] }, i: number) => (i < 0 ? '' : r.valores[i] ?? '').trim()
  return { filas: registros.map(r => ({ fila: r.linea, nombre: [v(r, n), v(r, apellidos)].filter(Boolean).join(' '), codigo: v(r, c), curso: v(r, g), correo: v(r, m) })) }
}

export const plantilla = '﻿nombre;codigo;curso;correo\r\nAna Pérez Gómez;2026001;3.° A;\r\nLuis Díaz Rojas;2026002;3.° A;luis@ejemplo.com\r\n'
