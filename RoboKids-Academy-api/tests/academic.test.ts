import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { createApp } from '../src/app.js'
import { Database } from '../src/database.js'
import { seedAcademicDemo, seedScheduleDemo } from '../src/demo-academic.js'
import { demoStudent, demoTeacher } from '../src/demo.js'
import { credentialFor, hashPassword } from '../src/identity/passwords.js'

const password = 'solo-para-pruebas'
let app: Awaited<ReturnType<typeof createApp>>
let db: Database
let base: string
const ids: Record<string, string> = {}
const cookies: Record<string, string> = {}

before(async () => {
  app = await createApp()
  await app.listen(0, '127.0.0.1')
  base = await app.getUrl() + '/v1'
  db = app.get(Database)
  const passwordHash = await hashPassword(password)
  for (const [email, codigo] of [
    ['admin@example.test', 'administrador'], ['profe@example.test', 'profesor'], ['otra.profe@example.test', 'profesor'],
    ['ana@example.test', 'estudiante'], ['beto@example.test', 'estudiante'],
  ] as const) {
    ids[email] = (await db.usuario.create({ data: { nombre: email.split('@')[0]!, email, passwordHash, roles: { create: { rol: { connect: { codigo } } } } } })).id
  }
  await seedAcademicDemo(db, await credentialFor(password))
  await seedScheduleDemo(db)
})
after(() => app.close())
beforeEach(() => db.intentoAcceso.deleteMany())

const session = async (email: string) => cookies[email] ??= (await fetch(base + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
})).headers.get('set-cookie')!.split(';')[0]!
const call = async (email: string, method: string, path: string, body?: unknown) => {
  const response = await fetch(base + path, {
    method, headers: { cookie: await session(email), 'Content-Type': 'application/json' }, ...(body !== undefined && { body: JSON.stringify(body) }),
  })
  return { status: response.status, data: response.status === 204 ? null : await response.json() }
}

test('Los datos académicos de demostración se leen de la base', async () => {
  const { status, data } = await call(demoStudent, 'GET', '/academic/me')
  assert.equal(status, 200)
  assert.equal(data.curso.nombre, '3.° A')
  assert.equal(data.curso.director, 'Carlos Ramírez')
  assert.equal(data.asignaturas.length, 10)
  const [p1, p2] = data.periodos
  assert.equal(p1.cerrado, true)
  assert.equal(p2.cerrado, false)
  const mat = data.asignaturas.find((a: { asignatura: string }) => a.asignatura === 'Matemáticas')
  assert.equal(mat.docente, 'Laura Medina')
  assert.equal(mat.periodos[p1.id].items.length, 4)
  // Segundo periodo en curso: la evaluación final aún no tiene nota.
  assert.equal(mat.periodos[p2.id].items.at(-1).valor, null)
  assert.equal(typeof mat.periodos[p2.id].nota, 'number')
  assert.equal(mat.logros[p1.id].length, 1)
  assert.ok(mat.plan[p2.id].length > 0)
  assert.ok(mat.periodos[p1.id].recomendaciones.boletin)
})

test('Administración arma la estructura; un profesor no puede', async () => {
  assert.equal((await call('profe@example.test', 'GET', '/academic/admin')).status, 403)
  const asignatura = await call('admin@example.test', 'POST', '/academic/admin/subjects', { nombre: 'Robótica educativa', area: 'Tecnología' })
  assert.equal(asignatura.status, 201)
  assert.equal((await call('admin@example.test', 'POST', '/academic/admin/subjects', { nombre: 'Robótica educativa' })).status, 409)
  const curso = await call('admin@example.test', 'POST', '/academic/admin/courses', { nombre: '4.° B', directorId: ids['profe@example.test'] })
  assert.equal(curso.status, 201)
  assert.equal((await call('admin@example.test', 'POST', '/academic/admin/courses', { nombre: '4.° C', directorId: ids['ana@example.test'] })).status, 400)
  for (const e of ['ana@example.test', 'beto@example.test']) {
    assert.equal((await call('admin@example.test', 'PUT', '/academic/admin/enrollments/' + ids[e], { cursoId: curso.data.id })).status, 200)
  }
  const carga = await call('admin@example.test', 'POST', '/academic/admin/loads', { cursoId: curso.data.id, asignaturaId: asignatura.data.id, docenteId: ids['profe@example.test'], intensidad: 2 })
  assert.equal(carga.status, 201)
  const structure = await call('admin@example.test', 'GET', '/academic/admin')
  assert.equal(structure.data.cursos.find((c: { id: string }) => c.id === curso.data.id).estudiantes, 2)
})

test('El docente califica con pesos; la nota del periodo es el promedio ponderado y queda en el historial', async () => {
  const { data: teaching } = await call('profe@example.test', 'GET', '/academic/teaching')
  const carga = teaching.cargas.find((c: { asignatura: string }) => c.asignatura === 'Robótica educativa')
  const periodo = teaching.periodos.find((p: { cerrado: boolean }) => !p.cerrado)
  const add = (nombre: string, peso: number) => call('profe@example.test', 'POST', `/academic/cargas/${carga.id}/items`, { periodoId: periodo.id, nombre, peso, fecha: '2026-05-04' })
  assert.equal((await add('Sin peso', 0)).status, 400)
  const [taller, examen] = [(await add('Taller', 30)).data, (await add('Examen', 70)).data]
  assert.equal((await call('otra.profe@example.test', 'PUT', `/academic/items/${taller.id}/grades`, { notas: [] })).status, 404)
  assert.equal((await call('profe@example.test', 'PUT', `/academic/items/${taller.id}/grades`, { notas: [{ estudianteId: ids['ana@example.test'], valor: 5.5 }] })).status, 400)
  assert.equal((await call('profe@example.test', 'PUT', `/academic/items/${taller.id}/grades`, { notas: [{ estudianteId: ids['otra.profe@example.test'], valor: 4 }] })).status, 400)
  await call('profe@example.test', 'PUT', `/academic/items/${taller.id}/grades`, { notas: [{ estudianteId: ids['ana@example.test'], valor: 3 }, { estudianteId: ids['beto@example.test'], valor: 4 }] })
  await call('profe@example.test', 'PUT', `/academic/items/${examen.id}/grades`, { notas: [{ estudianteId: ids['ana@example.test'], valor: 5 }] })
  // Corrige la nota del taller de Ana: queda registrado el cambio.
  await call('profe@example.test', 'PUT', `/academic/items/${taller.id}/grades`, { notas: [{ estudianteId: ids['ana@example.test'], valor: 3.5 }] })
  const planilla = await call('profe@example.test', 'GET', `/academic/cargas/${carga.id}?periodo=${periodo.id}`)
  assert.equal(planilla.data.editable, true)
  const ana = planilla.data.estudiantes.find((e: { id: string }) => e.id === ids['ana@example.test'])
  assert.equal(ana.nota, 4.6) // (3,5 × 30 + 5 × 70) / 100 = 4,55
  const beto = planilla.data.estudiantes.find((e: { id: string }) => e.id === ids['beto@example.test'])
  assert.equal(beto.nota, 4) // Solo cuenta lo calificado.
  const cambios = await db.historialNota.findMany({ where: { itemId: taller.id, estudianteId: ids['ana@example.test'] }, orderBy: { fecha: 'asc' } })
  assert.deepEqual(cambios.map(c => [c.notaAnterior === null ? null : Number(c.notaAnterior), Number(c.nota)]), [[null, 3], [3, 3.5]])

  // El estudiante ve lo suyo y no puede calificar.
  const me = await call('ana@example.test', 'GET', '/academic/me')
  assert.equal(me.data.asignaturas[0].periodos[periodo.id].nota, 4.6)
  assert.equal((await call('ana@example.test', 'PUT', `/academic/items/${taller.id}/grades`, { notas: [] })).status, 404)
})

test('Logros, recomendaciones y plan; un periodo cerrado no admite cambios', async () => {
  const { data: teaching } = await call('profe@example.test', 'GET', '/academic/teaching')
  const carga = teaching.cargas.find((c: { asignatura: string }) => c.asignatura === 'Robótica educativa')
  const periodo = teaching.periodos.find((p: { cerrado: boolean }) => !p.cerrado)
  const path = `/academic/cargas/${carga.id}`
  assert.equal((await call('profe@example.test', 'PUT', path + '/achievements', { periodoId: periodo.id, logros: ['Arma un robot', 'Programa una secuencia'] })).status, 200)
  assert.equal((await call('profe@example.test', 'PUT', path + '/recommendations', { periodoId: periodo.id, estudianteId: ids['ana@example.test'], tipo: 'parcial', texto: 'Muy bien.' })).status, 200)
  assert.equal((await call('profe@example.test', 'PUT', path + '/plan', { periodoId: periodo.id, actividades: [{ semanas: 'Semana 1', actividad: 'Piezas' }] })).status, 200)
  const me = await call('ana@example.test', 'GET', '/academic/me')
  const materia = me.data.asignaturas[0]
  assert.deepEqual(materia.logros[periodo.id], ['Arma un robot', 'Programa una secuencia'])
  assert.equal(materia.periodos[periodo.id].recomendaciones.parcial, 'Muy bien.')
  assert.deepEqual(materia.plan[periodo.id], [{ semanas: 'Semana 1', actividad: 'Piezas' }])

  // La administración cierra el periodo: el docente ya no puede cambiar nada hasta que lo reabra.
  assert.equal((await call('admin@example.test', 'PATCH', '/academic/admin/periods/' + periodo.id, { cerrado: true })).status, 200)
  assert.equal((await call('profe@example.test', 'PUT', path + '/plan', { periodoId: periodo.id, actividades: [] })).status, 403)
  assert.equal((await call('profe@example.test', 'GET', `${path}?periodo=${periodo.id}`)).data.editable, false)
  assert.equal((await call('admin@example.test', 'PATCH', '/academic/admin/periods/' + periodo.id, { cerrado: false })).status, 200)
  assert.equal((await call('profe@example.test', 'PUT', path + '/plan', { periodoId: periodo.id, actividades: [] })).status, 200)
})

test('El director ve las notas de su curso; un docente ajeno no', async () => {
  const { data: teaching } = await call(demoTeacher, 'GET', '/academic/teaching')
  assert.deepEqual(teaching.dirige.map((c: { nombre: string }) => c.nombre), ['3.° A'])
  const summary = await call(demoTeacher, 'GET', `/academic/courses/${teaching.dirige[0].id}/summary`)
  assert.equal(summary.status, 200)
  assert.equal(summary.data.asignaturas.length, 10)
  assert.equal(summary.data.asignaturas[0].estudiantes.length, 8)
  assert.equal((await call('otra.profe@example.test', 'GET', `/academic/courses/${teaching.dirige[0].id}/summary`)).status, 404)
  // El director consulta la planilla de otra asignatura del curso, pero no la edita.
  const otra = summary.data.asignaturas.find((a: { docente: string }) => a.docente !== 'Carlos Ramírez')
  const periodo = summary.data.periodos.find((p: { cerrado: boolean }) => !p.cerrado)
  assert.equal((await call(demoTeacher, 'GET', `/academic/cargas/${otra.cargaId}?periodo=${periodo.id}`)).data.editable, false)
  assert.equal((await call(demoTeacher, 'PUT', `/academic/cargas/${otra.cargaId}/plan`, { periodoId: periodo.id, actividades: [] })).status, 403)
})

test('Un docente que no dirige el curso solo ve las asignaturas que dicta', async () => {
  const laura = 'laura.medina@demo.example.test'
  const { data: teaching } = await call(laura, 'GET', '/academic/teaching')
  assert.deepEqual(teaching.cargas.map((c: { asignatura: string }) => c.asignatura), ['Matemáticas'])
  assert.deepEqual(teaching.dirige, [])
  const summary = await call(laura, 'GET', `/academic/courses/${teaching.cargas[0].cursoId}/summary`)
  assert.equal(summary.status, 200)
  assert.deepEqual(summary.data.asignaturas.map((a: { asignatura: string }) => a.asignatura), ['Matemáticas'])
  // La planilla de otra asignatura del mismo curso no existe para ella.
  const { data: todo } = await call(demoTeacher, 'GET', `/academic/courses/${teaching.cargas[0].cursoId}/summary`)
  const otra = todo.asignaturas.find((a: { asignatura: string }) => a.asignatura !== 'Matemáticas')
  assert.equal((await call(laura, 'GET', `/academic/cargas/${otra.cargaId}`)).status, 404)
})

test('El superadministrador ve en el historial las notas parciales', async () => {
  const passwordHash = await hashPassword(password)
  await db.usuario.create({ data: { nombre: 'Super', email: 'super@example.test', passwordHash, roles: { create: { rol: { connect: { codigo: 'superadministrador' } } } } } })
  const { data } = await call('super@example.test', 'GET', '/admin/history/grades?q=Matem')
  assert.ok(data.length > 0)
  assert.equal(data[0].origen, 'escolar')
  assert.match(data[0].actividad, /Matemáticas/)
})

test('Horario de clases: la administración lo registra; cada quien ve el de sus cursos', async () => {
  const laura = 'laura.medina@demo.example.test'
  const { data: lista } = await call('admin@example.test', 'GET', '/academic/schedule')
  assert.equal(lista.editable, true)
  const curso = lista.cursos.find((c: { nombre: string }) => c.nombre === '3.° A')
  const { data: horario } = await call('admin@example.test', 'GET', '/academic/schedule/courses/' + curso.id)
  assert.equal(horario.bloques.length, 27)
  const mat = horario.cargas.find((c: { asignatura: string }) => c.asignatura === 'Matemáticas')
  assert.equal(mat.bloques, 5)
  // El estudiante ve el horario de su curso; no puede registrar.
  const sofia = await call(demoStudent, 'GET', '/academic/schedule/courses/' + curso.id)
  assert.equal(sofia.data.editable, false)
  assert.equal(sofia.data.bloques.length, 27)
  assert.equal((await call(demoStudent, 'POST', '/academic/schedule/blocks', { cargaId: mat.id, dia: 6, inicio: '08:00', fin: '09:00' })).status, 403)
  // El docente ve el horario del curso con sus clases resaltadas.
  const suyo = (await call(laura, 'GET', '/academic/schedule/courses/' + curso.id)).data
  assert.ok(suyo.bloques.filter((b: { mia: boolean; asignatura: string }) => b.mia).every((b: { asignatura: string }) => b.asignatura === 'Matemáticas'))
  assert.equal(suyo.bloques.filter((b: { mia: boolean }) => b.mia).length, 5)
  assert.equal((await call(laura, 'GET', '/academic/schedule/mine')).data.length, 5)
  // Un docente sin clases en el curso no lo ve.
  assert.equal((await call('otra.profe@example.test', 'GET', '/academic/schedule/courses/' + curso.id)).status, 404)
  // No se cruzan clases en el curso ni del mismo docente.
  const cruce = await call('admin@example.test', 'POST', '/academic/schedule/blocks', { cargaId: mat.id, dia: 1, inicio: '07:30', fin: '08:00' })
  assert.equal(cruce.status, 409)
  assert.equal((await call('admin@example.test', 'POST', '/academic/schedule/blocks', { cargaId: mat.id, dia: 1, inicio: '09:00', fin: '08:00' })).status, 400)
  const nuevo = await call('admin@example.test', 'POST', '/academic/schedule/blocks', { cargaId: mat.id, dia: 6, inicio: '08:00', fin: '09:00' })
  assert.equal(nuevo.status, 201)
  assert.equal((await call('admin@example.test', 'DELETE', '/academic/schedule/blocks/' + nuevo.data.id)).status, 204)
})
