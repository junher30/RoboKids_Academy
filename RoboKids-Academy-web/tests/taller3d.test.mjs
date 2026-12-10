import assert from 'node:assert/strict'
import { test } from 'node:test'
import { agrupar, crearPieza, desagrupar, deshacer, duplicar, eliminar, expandir, iniciar, leer, mover, registrar, rehacer } from '../src/taller3d/modelo.ts'

const conPiezas = (...formas) => formas.reduce((m, f) => ({ piezas: [...m.piezas, crearPieza(m, f)] }), { piezas: [] })

test('Una pieza nueva queda apoyada en el plano y no encima de otra', () => {
  const m = conPiezas('caja', 'esfera')
  assert.equal(m.piezas[0].posicion[1], 10)
  assert.notDeepEqual(m.piezas[0].posicion, m.piezas[1].posicion)
})

test('Agrupar hace que elegir una pieza elija su grupo; desagrupar lo deshace', () => {
  const m = conPiezas('caja', 'cono', 'esfera')
  const [a, b, c] = m.piezas.map(p => p.id)
  const g = agrupar(m, [a, b])
  assert.deepEqual(expandir(g, [a]).sort(), [a, b].sort())
  assert.deepEqual(expandir(g, [c]), [c])
  assert.deepEqual(expandir(desagrupar(g, [a]), [a]), [a])
})

test('Mover, duplicar y eliminar actúan sobre el grupo completo', () => {
  const m0 = conPiezas('caja', 'cono')
  const [a, b] = m0.piezas.map(p => p.id)
  const m = agrupar(m0, [a, b])
  const movido = mover(m, [a], [5, 0, -5])
  assert.deepEqual(movido.piezas.map(p => p.posicion[0] - m.piezas.find(q => q.id === p.id).posicion[0]), [5, 5])
  const { modelo: d, ids } = duplicar(m, [a])
  assert.equal(d.piezas.length, 4)
  assert.equal(ids.length, 2)
  assert.notEqual(d.piezas[2].grupo, d.piezas[0].grupo)
  assert.equal(d.piezas[2].grupo, d.piezas[3].grupo)
  assert.equal(eliminar(m, [b]).piezas.length, 0)
})

test('Deshacer y rehacer recorren el historial', () => {
  let h = iniciar({ piezas: [] })
  const uno = conPiezas('caja')
  h = registrar(h, uno)
  h = deshacer(h)
  assert.equal(h.presente.piezas.length, 0)
  h = rehacer(h)
  assert.equal(h.presente, uno)
})

test('Leer un modelo guardado descarta lo que no es una pieza válida y acota medidas', () => {
  const ok = { id: 'x', forma: 'caja', posicion: [0, 900, 0], rotacion: [0, 450, 0], tamano: [0, 20, 20], color: '#E53935', grupo: null }
  const m = leer({ piezas: [ok, { forma: 'dragon' }, null] })
  assert.equal(m.piezas.length, 1)
  assert.deepEqual(m.piezas[0].posicion, [0, 300, 0])
  assert.deepEqual(m.piezas[0].rotacion, [0, 90, 0])
  assert.deepEqual(m.piezas[0].tamano, [1, 20, 20])
  assert.deepEqual(leer(null), { piezas: [] })
})
