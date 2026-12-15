import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resting, scatter, step, word } from '../src/login/cubes.ts'
import { lean, shakeMeter } from '../src/login/motion.ts'

const nuevos = () => [...'KIDS'].map((letter, i) => ({ letter, x: [-4.05, -2.2, 2.2, 4.05][i], y: 0, vx: 0, vy: 0, delay: 0 }))
const correr = (c, s, slope = 0) => { for (let i = 0; i < s * 120; i++) step(c, 1 / 120, 4.1, slope) }

test('la inclinación es igual acostado, de pie y con la pantalla girada', () => {
  assert.ok(Math.abs(lean(0, 0, 0)) < 1e-9 && Math.abs(lean(80, 0, 0)) < 1e-9)
  assert.ok(lean(45, 30, 0) > 0.3 && lean(45, -30, 0) < -0.3)
  // Casi vertical los ángulos dan un salto, pero el resultado no.
  assert.ok(Math.abs(lean(89, 80, 0) - lean(91, -80, 0)) < 0.05)
  assert.ok(Math.abs(lean(0, 60, 90)) < 1e-9 && lean(30, 0, 90) > 0.4 && lean(30, 0, 270) < -0.4)
})
test('quieto no hay sacudida aunque cambie la postura; agitarlo sí', () => {
  const m = shakeMeter(); m(0, 9.8, 0)
  for (let i = 0; i < 120; i++) assert.ok(m(i * 0.04, 9.8 - i * 0.02, 0) < 2)
  assert.ok(m(18, 9, 4) > 10)
})
test('con inclinación leve no se mueven; con más, resbalan al lado que cae', () => {
  const c = nuevos(); correr(c, 2, 0.15); assert.equal(c[1].x, -2.2)
  correr(c, 3, 0.6); assert.ok(c[3].x > 4 && c[0].x > -1); correr(c, 1); assert.equal(word(c), 'KIDS')
  correr(c, 3, -0.6); assert.ok(c[0].x < -4 && c[3].x < 1)
})
test('sacudir los desordena sin sacarlos de la vista y luego quedan quietos', () => {
  for (let n = 0; n < 30; n++) {
    const c = nuevos(); let alto = 0
    for (let k = 0; k < 4; k++) { scatter(c, 1); for (let i = 0; i < 30; i++) { correr(c, 1 / 120); alto = Math.max(alto, ...c.map(x => x.y)) } }
    correr(c, 5)
    assert.ok(alto < 6.5, 'altura ' + alto)
    assert.ok(c.every(x => Math.abs(x.x) <= 4.1 && resting(x)))
  }
})
