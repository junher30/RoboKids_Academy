import { pasos, type Escena, type Estado } from './retos.ts'

// Recorre los bloques guardados como datos. No genera ni evalúa código.
export type Bloque = {
  type: string; id?: string; fields?: Record<string, unknown>; extraState?: { name?: string; params?: unknown[]; hasElse?: boolean; elseIfCount?: number }
  inputs?: Record<string, { block?: Bloque; shadow?: Bloque }>; next?: { block?: Bloque }
}
export type Programa = { blocks?: { blocks?: Bloque[] } }
export class ErrorPrograma extends Error {
  readonly bloque?: string
  constructor(mensaje: string, bloque?: string) { super(mensaje); this.bloque = bloque }
}

const limite = 2000
const profundidadMaxima = 100
const idDe = (campo: unknown) => typeof campo === 'object' && campo !== null ? String((campo as { id?: unknown }).id) : String(campo)

/** Un paso de la ejecución. `pausa` en milisegundos; `sonido` el nombre del sonido que suena. */
export type Paso = { bloque?: string; estado: Estado; variables: [string, unknown][]; pausa?: number; sonido?: string }
// «detener todo» termina el programa como si hubiera llegado al final.
class Detener {}
const sonidos = ['bip', 'pop', 'fanfarria']

export function* ejecutar(programa: Programa, escena: Escena): Generator<Paso, boolean> {
  const raiz = programa.blocks?.blocks ?? []
  const inicio = raiz.find(b => b.type === 'rk_inicio')
  if (!inicio?.next?.block) throw new ErrorPrograma('Conecta al menos un bloque debajo de «Al pulsar ⚑».')
  const funciones = new Map(raiz.filter(b => b.type === 'procedures_defnoreturn').map(b => [String(b.fields?.NAME), b]))
  const variables = new Map<string, unknown>()
  const estado: Estado = { ...escena.inicio, estrellas: [...escena.inicio.estrellas] }
  let contador = 0
  let profundidad = 0

  const aqui = () => estado.x + ',' + estado.y
  const delante = () => [estado.x + pasos[estado.dir][0], estado.y + pasos[estado.dir][1]] as const
  const hayPared = () => {
    const [x, y] = delante()
    return x < 0 || y < 0 || x >= escena.ancho || y >= escena.alto || escena.paredes.has(x + ',' + y)
  }
  function contar(b: Bloque) {
    if (++contador > limite) throw new ErrorPrograma('El programa tardó demasiado. Revisa si un ciclo no termina.', b.id)
  }
  const entrada = (b: Bloque, nombre: string) => b.inputs?.[nombre]?.block ?? b.inputs?.[nombre]?.shadow

  function valor(b: Bloque | undefined, padre: Bloque): unknown {
    if (!b) throw new ErrorPrograma('A este bloque le falta un valor.', padre.id)
    contar(b)
    const f = b.fields ?? {}
    switch (b.type) {
      case 'math_number': return Number(f.NUM)
      case 'math_random_int': {
        const [a, z] = [numero(entrada(b, 'FROM'), b), numero(entrada(b, 'TO'), b)].sort((x, y) => x - y)
        return Math.floor(a + Math.random() * (Math.floor(z) - Math.ceil(a) + 1))
      }
      case 'logic_boolean': return f.BOOL === 'TRUE'
      case 'variables_get': return variables.get(idDe(f.VAR)) ?? 0
      case 'rk_pared': return hayPared()
      case 'rk_leer': {
        if (f.DATO === 'columna') return estado.x + 1
        if (f.DATO === 'fila') return estado.y + 1
        if (f.DATO === 'pendientes') return estado.estrellas.length
        if (f.DATO !== 'distancia_libre') throw new ErrorPrograma('Sensor desconocido.', b.id)
        const [dx, dy] = pasos[estado.dir]
        let distancia = 0
        for (let x = estado.x + dx, y = estado.y + dy;
             x >= 0 && x < escena.ancho && y >= 0 && y < escena.alto && !escena.paredes.has(x + ',' + y);
             x += dx, y += dy) distancia++
        return distancia
      }
      case 'rk_meta': return aqui() === escena.meta
      case 'rk_estrella': return estado.estrellas.includes(aqui())
      case 'logic_negate': return !valor(entrada(b, 'BOOL'), b)
      case 'logic_operation': {
        const a = Boolean(valor(entrada(b, 'A'), b))
        return f.OP === 'AND' ? a && Boolean(valor(entrada(b, 'B'), b)) : a || Boolean(valor(entrada(b, 'B'), b))
      }
      case 'logic_compare': {
        const [x, y] = [valor(entrada(b, 'A'), b), valor(entrada(b, 'B'), b)] as [number, number]
        return { EQ: x === y, NEQ: x !== y, LT: x < y, LTE: x <= y, GT: x > y, GTE: x >= y }[String(f.OP)]
      }
      case 'math_arithmetic': {
        const x = numero(entrada(b, 'A'), b)
        const y = numero(entrada(b, 'B'), b)
        const r = { ADD: x + y, MINUS: x - y, MULTIPLY: x * y, DIVIDE: x / y, POWER: x ** y }[String(f.OP)]
        if (!Number.isFinite(r)) throw new ErrorPrograma('Esta operación no tiene un resultado válido.', b.id)
        return r
      }
      default: throw new ErrorPrograma('Este bloque todavía no se puede ejecutar.', b.id)
    }
  }
  function numero(b: Bloque | undefined, padre: Bloque) {
    const n = Number(valor(b, padre))
    if (!Number.isFinite(n)) throw new ErrorPrograma('Aquí hace falta un número.', padre.id)
    return n
  }

  function* cadena(primero: Bloque | undefined): Generator<Paso> {
    for (let b = primero; b; b = b.next?.block) {
      contar(b)
      const f = b.fields ?? {}
      const ver = (extra: Partial<Paso> = {}): Paso => ({ ...extra, bloque: b.id, variables: [...variables.entries()], estado: { ...estado, estrellas: [...estado.estrellas] } })
      switch (b.type) {
        case 'rk_mostrar':
          estado.mensaje = String(valor(entrada(b, 'VALOR'), b))
          yield ver()
          break
        case 'rk_orientar': {
          const dir = ['este', 'sur', 'oeste', 'norte'].indexOf(String(f.RUMBO))
          if (dir < 0) throw new ErrorPrograma('Elige un rumbo válido.', b.id)
          estado.dir = dir
          yield ver()
          break
        }
        case 'rk_decir':
          estado.mensaje = String(f.TEXTO ?? '')
          yield ver()
          break
        case 'rk_decir_por': {
          const segundos = Math.min(10, Math.max(0, numero(entrada(b, 'SEGUNDOS'), b)))
          estado.mensaje = String(f.TEXTO ?? '')
          yield ver({ pausa: segundos * 1000 })
          estado.mensaje = ''
          yield ver()
          break
        }
        case 'rk_esperar': {
          const segundos = Math.min(10, Math.max(0, numero(entrada(b, 'SEGUNDOS'), b)))
          yield ver({ pausa: segundos * 1000 })
          break
        }
        case 'rk_sonido': {
          const sonido = String(f.SONIDO)
          if (!sonidos.includes(sonido)) throw new ErrorPrograma('Elige un sonido de la lista.', b.id)
          yield ver({ sonido })
          break
        }
        case 'rk_salida':
          Object.assign(estado, { x: escena.inicio.x, y: escena.inicio.y, dir: escena.inicio.dir })
          yield ver()
          break
        case 'rk_siempre':
          // Se repite hasta «detener todo», un error o el límite de pasos.
          for (;;) { contar(b); yield* cadena(entrada(b, 'DO')) }
        case 'rk_detener':
          yield ver()
          throw new Detener()
        case 'rk_avanzar': {
          const n = Math.max(0, Math.floor(numero(entrada(b, 'PASOS'), b)))
          for (let i = 0; i < n; i++) {
            contar(b)
            if (hayPared()) throw new ErrorPrograma('El robot chocó. Prueba con menos pasos o gira antes.', b.id)
            ;[estado.x, estado.y] = delante()
            yield ver()
          }
          break
        }
        case 'rk_girar':
          estado.dir = (estado.dir + (f.LADO === 'IZQ' ? 3 : 1)) % 4
          yield ver()
          break
        case 'rk_recoger': {
          const i = estado.estrellas.indexOf(aqui())
          if (i < 0) throw new ErrorPrograma('Aquí no hay ninguna estrella.', b.id)
          estado.estrellas.splice(i, 1)
          yield ver()
          break
        }
        case 'controls_repeat_ext': {
          const n = Math.floor(numero(entrada(b, 'TIMES'), b))
          for (let i = 0; i < n; i++) { contar(b); yield* cadena(entrada(b, 'DO')) }
          break
        }
        case 'controls_whileUntil':
          while (Boolean(valor(entrada(b, 'BOOL'), b)) === (f.MODE !== 'UNTIL')) { contar(b); yield* cadena(entrada(b, 'DO')) }
          break
        case 'controls_if': {
          let hecho = false
          for (let i = 0; !hecho && b.inputs?.['IF' + i]; i++) {
            if (valor(entrada(b, 'IF' + i), b)) { hecho = true; yield* cadena(entrada(b, 'DO' + i)) }
          }
          if (!hecho) yield* cadena(entrada(b, 'ELSE'))
          break
        }
        case 'variables_set':
          variables.set(idDe(f.VAR), valor(entrada(b, 'VALUE'), b))
          yield ver()
          break
        case 'math_change': {
          const id = idDe(f.VAR)
          variables.set(id, Number(variables.get(id) ?? 0) + numero(entrada(b, 'DELTA'), b))
          yield ver()
          break
        }
        case 'procedures_callnoreturn': {
          const funcion = funciones.get(String(b.extraState?.name))
          if (!funcion) throw new ErrorPrograma('No se encontró esta función.', b.id)
          if (b.extraState?.params?.length) throw new ErrorPrograma('Las funciones con parámetros todavía no se pueden ejecutar.', b.id)
          if (++profundidad > profundidadMaxima) throw new ErrorPrograma('La función se llama a sí misma demasiadas veces.', b.id)
          yield* cadena(entrada(funcion, 'STACK'))
          profundidad--
          break
        }
        default: throw new ErrorPrograma('Este bloque todavía no se puede ejecutar.', b.id)
      }
    }
  }

  try {
    yield* cadena(inicio.next.block)
  } catch (error) {
    if (!(error instanceof Detener)) throw error
  }
  return aqui() === escena.meta && estado.estrellas.length === 0
}
