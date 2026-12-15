import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalogoEscolar, insigniasEscolares } from '../src/app/panel/escolar/academico/insignias.ts'
import { designFor, designs, robotics } from '../src/components/badges.ts'

test('el nombre de la insignia elige su diseño, con o sin tildes', () => {
  for (const [name, design] of [
    ['Piloto veloz', 'velocidad'], ['Electricista junior', 'energia'], ['Pequeño inventor', 'invento'],
    ['Maestra del código', 'codigo'], ['CONSTRUCTOR 3D', 'construccion'], ['Amigo de los robots', 'robot'],
  ]) assert.equal(designFor(name), design, name)
})

test('un nombre sin palabras conocidas recibe siempre el mismo diseño', () => {
  for (const name of ['Súper estrella', '', '🚀']) {
    assert.ok(designs.includes(designFor(name)))
    assert.equal(designFor(name), designFor(name))
  }
})

const periodo = (numero, cerrado) => ({ id: 'p' + numero, anio: 2026, numero, nombre: `Periodo ${numero}`, inicio: '', fin: '', cerrado })
const materia = (asignatura, ...notas) => ({ asignatura, periodos: Object.fromEntries(notas.map((nota, i) =>
  ['p' + (i + 1), { nota, items: [{ valor: nota }], recomendaciones: {} }])) })
const ganadas = (periodos, asignaturas) => insigniasEscolares({ periodos, asignaturas }).filter(i => i.periodos.length).map(i => i.design)

test('las insignias del colegio salen de las notas de periodos cerrados', () => {
  const asignaturas = [materia('Matemáticas', 4.2, 4.8), materia('Educación Física', 4.0, 4.6)]
  assert.deepEqual(ganadas([periodo(1, true), periodo(2, false)], asignaturas), ['destacado', 'responsable'])
  assert.deepEqual(ganadas([periodo(1, true), periodo(2, true)], asignaturas),
    ['excelencia', 'destacado', 'responsable', 'superacion', 'constancia', 'matematicas', 'deporte'])
})

test('sin notas o con actividades perdidas no se gana nada de más', () => {
  assert.deepEqual(ganadas([periodo(1, true)], []), [])
  assert.deepEqual(ganadas([periodo(1, true)], [materia('Inglés', null)]), [])
  assert.deepEqual(ganadas([periodo(1, true)], [materia('Inglés', 5), materia('Artística', 2.5)]), ['ingles'])
})

test('Educación Física es deporte y Física es ciencias', () => {
  const disenos = insigniasEscolares({ periodos: [], asignaturas: [materia('Educación Física')] }).map(i => i.design)
  assert.ok(disenos.includes('deporte') && !disenos.includes('ciencias'))
  assert.ok(insigniasEscolares({ periodos: [], asignaturas: [materia('Física')] }).some(i => i.design === 'ciencias'))
})

test('el catálogo trae todas las insignias una sola vez y los ejemplos de Robótica llevan a su diseño', () => {
  const colegio = catalogoEscolar().map(i => i.design)
  assert.equal(colegio.length, 14)
  assert.equal(new Set(colegio).size, 14)
  assert.deepEqual(robotics.map(r => r.design), designs)
  for (const r of robotics) assert.equal(designFor(r.ejemplo), r.design)
})
