import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ErrorPrograma, ejecutar } from '../src/code/interprete.ts'
import { crearEscena, retos } from '../src/code/retos.ts'

const num = n => ({ shadow: { type: 'math_number', fields: { NUM: n } } })
const b = (type, fields, inputs, extraState) => ({ type, id: type, fields, inputs, extraState })
const av = n => b('rk_avanzar', {}, { PASOS: num(n) })
const gira = LADO => b('rk_girar', { LADO })
const pila = (...bs) => bs.reduceRight((next, x) => ({ ...x, ...(next && { next: { block: next } }) }), undefined)
const prog = (bs, extra = []) => ({ blocks: { blocks: [pila(b('rk_inicio'), ...bs), ...extra] } })
const correr = (reto, p) => {
  const it = ejecutar(p, crearEscena(retos.find(r => r.id === reto)))
  let r, n = 0
  while (!(r = it.next()).done) n++
  return { exito: r.value, n }
}
const rep = (n, ...bs) => b('controls_repeat_ext', {}, { TIMES: num(n), DO: { block: pila(...bs) } })
const si = (cond, hacer, sino) => b('controls_if', {}, { IF0: { block: cond }, DO0: { block: hacer }, ...(sino && { ELSE: { block: sino } }) })
const hasta = (...bs) => b('controls_whileUntil', { MODE: 'UNTIL' }, { BOOL: { block: b('rk_meta') }, DO: { block: pila(...bs) } })

test('CP-044: secuencia que llega a la meta', () => assert.deepEqual(correr('primeros-pasos', prog([av(4)])), { exito: true, n: 4 }))
test('terminar lejos de la meta no es éxito', () => assert.equal(correr('primeros-pasos', prog([av(2)])).exito, false))
test('cada reto tiene solución', () => {
  assert.ok(correr('la-esquina', prog([av(3), gira('DER'), av(2), gira('IZQ'), av(1)])).exito)
  assert.ok(correr('escalera', prog([rep(4, av(1), gira('DER'), av(1), gira('IZQ')), av(1)])).exito)
  const rec = b('rk_recoger')
  assert.ok(correr('estrellas', prog([av(2), rec, av(2), rec, av(2), gira('DER'), av(2), gira('DER'), av(1), rec, av(3), rec, av(2),
    gira('IZQ'), av(2), gira('IZQ'), av(1), rec, av(3)])).exito)
  const decide = si(b('rk_pared'), pila(gira('DER'), si(b('rk_pared'), pila(gira('DER'), gira('DER')))), av(1))
  assert.ok(correr('laberinto', prog([hasta(decide)])).exito)
})
test('variables y funciones', () => {
  const v = { VAR: { id: 'v' } }
  const p = prog([b('variables_set', v, { VALUE: num(3) }), b('math_change', v, { DELTA: num(1) }), b('procedures_callnoreturn', {}, {}, { name: 'ir' })],
    [b('procedures_defnoreturn', { NAME: 'ir' }, { STACK: { block: b('rk_avanzar', {}, { PASOS: { block: b('variables_get', v) } }) } })])
  assert.ok(correr('primeros-pasos', p).exito)
})
test('CP-045: choques, ciclos sin fin, recursión y bloques desconocidos se detienen', () => {
  const falla = (bs, texto, extra) => assert.throws(() => correr('primeros-pasos', prog(bs, extra)), e => e instanceof ErrorPrograma && texto.test(e.message))
  falla([av(50)], /chocó/)
  falla([], /Conecta/)
  falla([hasta(gira('DER'))], /demasiado/)
  falla([hasta()], /demasiado/)
  falla([rep(1e9)], /demasiado/)
  falla([b('rk_recoger')], /estrella/)
  falla([b('otro')], /todavía/)
  falla([b('rk_avanzar', {}, {})], /falta un valor/)
  const llama = b('procedures_callnoreturn', {}, {}, { name: 'f' })
  falla([llama], /demasiadas veces/, [b('procedures_defnoreturn', { NAME: 'f' }, { STACK: { block: llama } })])
})

test('el robot dice el texto y puede borrarlo durante la misma secuencia', () => {
  const decir = TEXTO => b('rk_decir', { TEXTO })
  const pasos = ejecutar(prog([decir('¡Hola!'), av(1), decir('')]), crearEscena(retos[0]))
  assert.deepEqual(Array.from(pasos, paso => paso.estado.mensaje), ['¡Hola!', '¡Hola!', ''])
})

test('radar usa sensores como argumentos, orienta el robot y muestra resultados', () => {
  const leer = DATO => ({ block: b('rk_leer', { DATO }) })
  const avanzarLibre = () => b('rk_avanzar', {}, { PASOS: leer('distancia_libre') })
  const mostrar = dato => b('rk_mostrar', {}, { VALOR: leer(dato) })
  const programa = prog([avanzarLibre(), b('rk_recoger'), mostrar('pendientes'), b('rk_orientar', { RUMBO: 'sur' }),
    avanzarLibre(), mostrar('columna'), mostrar('fila')])
  const escena = crearEscena(retos.find(r => r.id === 'radar'))
  const mensajes = Array.from(ejecutar(programa, escena)).filter(p => p.bloque === 'rk_mostrar').map(p => p.estado.mensaje)
  assert.deepEqual(mensajes, ['0', '6', '4'])
  assert.equal(correr('radar', programa).exito, true)
})

test('barrido recoge muestras mediante un ciclo con decisiones', () => {
  const revisar = () => si(b('rk_estrella'), b('rk_recoger'))
  const fila = () => rep(5, av(1), revisar())
  const orientar = RUMBO => b('rk_orientar', { RUMBO })
  assert.ok(correr('barrido', prog([fila(), orientar('sur'), av(2), orientar('oeste'), fila(),
    orientar('sur'), av(2), orientar('este'), fila()])).exito)
})

test('el monitor conserva el valor de cada variable en cada paso', () => {
  const campo = { VAR: { id: 'puntos' } }
  const programa = prog([b('variables_set', campo, { VALUE: num(4) }),
    b('math_change', campo, { DELTA: num(2) })])
  const estados = Array.from(ejecutar(programa, crearEscena(retos[0])))
  assert.deepEqual(estados.map(paso => paso.variables), [[['puntos', 4]], [['puntos', 6]]])
})

test('bloques de Scratch: esperar, sonido, ir a la salida y detener todo', () => {
  const pasos = Array.from(ejecutar(prog([
    b('rk_sonido', { SONIDO: 'pop' }), b('rk_esperar', {}, { SEGUNDOS: num(1) }), av(2), b('rk_salida'),
    b('rk_decir_por', { TEXTO: 'Listo' }, { SEGUNDOS: num(2) }),
  ]), crearEscena(retos[0])))
  assert.equal(pasos[0].sonido, 'pop')
  assert.equal(pasos[1].pausa, 1000)
  assert.equal(pasos[4].estado.x, crearEscena(retos[0]).inicio.x)
  assert.deepEqual([pasos[5].estado.mensaje, pasos[5].pausa, pasos[6].estado.mensaje], ['Listo', 2000, ''])
  assert.throws(() => Array.from(ejecutar(prog([b('rk_sonido', { SONIDO: 'trueno' })]), crearEscena(retos[0]))), /sonido/)
})

test('por siempre termina con detener todo al llegar a la meta', () => {
  const siempre = b('rk_siempre', {}, { DO: { block: pila(si(b('rk_meta'), b('rk_detener')), av(1)) } })
  assert.equal(correr('primeros-pasos', prog([siempre])).exito, true)
  assert.throws(() => correr('primeros-pasos', prog([b('rk_siempre', {}, { DO: { block: gira('DER') } })])), /demasiado/)
})

test('número al azar queda dentro del rango', () => {
  const v = { VAR: { id: 'n' } }
  const azar = { block: b('math_random_int', {}, { FROM: num(3), TO: num(1) }) }
  for (let i = 0; i < 30; i++) {
    const [paso] = Array.from(ejecutar(prog([b('variables_set', v, { VALUE: azar })]), crearEscena(retos[0])))
    assert.ok([1, 2, 3].includes(paso.variables[0][1]), String(paso.variables[0][1]))
  }
})
