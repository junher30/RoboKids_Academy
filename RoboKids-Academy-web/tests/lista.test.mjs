import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decodificar, leerLista, plantilla } from '../src/app/panel/admin/importar/lista.ts'

test('la plantilla se lee sola y conserva la fila de Excel', () => {
  const { filas, error } = leerLista(plantilla)
  assert.equal(error, undefined)
  assert.deepEqual(filas[0], { fila: 2, nombre: 'Ana Pérez Gómez', codigo: '2026001', curso: '3.° A', correo: '' })
  assert.equal(filas[1].correo, 'luis@ejemplo.com')
})

test('acepta coma o tabulación, comillas, columnas en otro orden y filas vacías', () => {
  assert.deepEqual(leerLista('CÓDIGO,Grado,Nombre\n\n12,"3, A","Ana ""Anita"" Ruiz"\n').filas, [{ fila: 3, nombre: 'Ana "Anita" Ruiz', codigo: '12', curso: '3, A', correo: '' }])
  assert.equal(leerLista('nombres\tapellidos\tcodigo\tcurso\nLuz\tMora\t7\t1A').filas[0].nombre, 'Luz Mora')
})

test('reconoce archivos en Windows-1252, como los guarda Excel en español', () => {
  const bytes = Uint8Array.from('nombre;código;curso\nPeña;123;3.° A', c => c.charCodeAt(0))
  assert.equal(leerLista(decodificar(bytes.buffer)).filas[0].nombre, 'Peña')
})

test('explica qué falta', () => {
  assert.match(leerLista('nombre;curso\nAna;1A').error, /codigo/)
  assert.match(leerLista('nombre;codigo;curso\n').error, /no tiene estudiantes/)
  assert.match(leerLista('PK\u0003\u0004').error, /CSV/)
})
