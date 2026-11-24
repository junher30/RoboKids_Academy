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
