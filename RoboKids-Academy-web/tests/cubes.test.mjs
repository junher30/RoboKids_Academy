import assert from 'node:assert/strict'
import { test } from 'node:test'
import { drop, resting, size, step, word } from '../src/login/cubes.ts'

const nuevos = () => [...'KIDS'].map((letter, i) => ({ letter, x: [-4.05, -2.2, 2.2, 4.05][i], y: 0, vx: 0, vy: 0, delay: 0 }))
const correr = (c, segundos) => { for (let i = 0; i < segundos * 120; i++) step(c, 1 / 120, 4.1) }

test('en reposo no se mueven y forman KIDS', () => {
  const c = nuevos(); correr(c, 2)
  assert.deepEqual(c.map(x => x.x), [-4.05, -2.2, 2.2, 4.05]); assert.equal(word(c), 'KIDS')
})

test('uno agarrado sigue al puntero, cae al soltarlo y se queda en su nuevo lugar', () => {
  const c = nuevos(); c[0].held = { x: -4.05, y: 3 }; correr(c, 0.5); c[0].held = { x: 0, y: 3 }; correr(c, 1)
  assert.ok(Math.abs(c[0].x) < 0.05 && Math.abs(c[0].y - 3) < 0.05); assert.equal(word(c), null)
  drop(c[0]); correr(c, 3)
  assert.ok(Math.abs(c[0].x) < 0.1 && c[0].y === 0); assert.equal(word(c), 'IKDS')
})

test('se apila sobre otro', () => {
  const c = nuevos(); c[0].held = { x: -4.05, y: 4 }; correr(c, 0.5); c[0].held = { x: -2.2, y: 4 }; correr(c, 1)
  drop(c[0]); correr(c, 3)
  assert.ok(Math.abs(c[0].y - size) < 0.1); assert.ok(resting(c[0])); assert.equal(word(c), null)
})

test('empujar o lanzar no los saca de la pantalla ni los deja encimados', () => {
  const c = nuevos(); c[1].held = { x: -9, y: 0 }; correr(c, 1)
  c[1].held = { x: 9, y: 0 }; correr(c, 1); drop(c[1]); correr(c, 4)
  for (const x of c) assert.ok(Math.abs(x.x) <= 4.1 && x.y >= 0 && Number.isFinite(x.x))
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(Math.abs(c[i].x - c[j].x) > size - 0.1 || Math.abs(c[i].y - c[j].y) > size - 0.1)
  assert.ok(c.every(resting))
})

test('un movimiento brusco no lo manda al otro lado', () => {
  const c = nuevos(); c[0].held = { x: -4.05, y: 3 }; correr(c, 0.5); c[0].held = { x: 0, y: 3 }; correr(c, 1)
  c[0].held = { x: -3.9, y: 3 }; correr(c, 0.03); drop(c[0]); correr(c, 3)
  assert.ok(c[0].x < 0)
})
