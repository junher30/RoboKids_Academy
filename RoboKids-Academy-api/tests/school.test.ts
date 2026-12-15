import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { createApp } from '../src/app.js'
import { Database } from '../src/database.js'
import { hashPassword } from '../src/identity/passwords.js'
import { dayText, today } from '../src/validation.js'

const password = 'solo-para-pruebas'
let app: Awaited<ReturnType<typeof createApp>>
let db: Database
let base: string
let curso: string, otroCurso: string, mat: string, len: string
const ids: Record<string, string> = {}
const cookies: Record<string, string> = {}
const hoy = dayText(today())
const enDias = (n: number) => dayText(new Date(+today() + n * 86_400_000))

before(async () => {
  app = await createApp()
  await app.listen(0, '127.0.0.1')
  base = await app.getUrl() + '/v1'
  db = app.get(Database)
  const passwordHash = await hashPassword(password)
  for (const [nombre, codigo] of [
    ['ana', 'estudiante'], ['beto', 'estudiante'], ['caro', 'estudiante'], ['suelta', 'estudiante'],
    ['profe', 'profesor'], ['director', 'profesor'], ['ajeno', 'profesor'], ['admin', 'administrador'], ['super', 'superadministrador'],
  ] as const) {
    ids[nombre] = (await db.usuario.create({ data: { nombre, email: nombre + '@example.test', passwordHash, roles: { create: { rol: { connect: { codigo } } } } } })).id
  }
  curso = (await db.curso.create({ data: { nombre: '3 A', directorId: ids.director, matriculas: { create: [{ estudianteId: ids.ana! }, { estudianteId: ids.beto! }] } } })).id
  otroCurso = (await db.curso.create({ data: { nombre: '4 A', matriculas: { create: [{ estudianteId: ids.caro! }] } } })).id
  const carga = async (nombre: string, docente: string, cursoId: string) => (await db.carga.create({ data: { intensidad: 3, curso: { connect: { id: cursoId } }, docente: { connect: { id: ids[docente]! } }, asignatura: { create: { nombre, area: nombre } } } })).id
  mat = await carga('Mate', 'profe', curso)
  len = await carga('Lengua', 'director', curso)
  await carga('Ajena', 'ajeno', otroCurso)
})
after(() => app.close())
beforeEach(() => db.intentoAcceso.deleteMany())

const session = async (who: string) => cookies[who] ??= (await fetch(base + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: who + '@example.test', password }),
})).headers.get('set-cookie')!.split(';')[0]!
const call = async (who: string, method: string, path: string, body?: unknown) => {
  const response = await fetch(base + path, { method, headers: { cookie: await session(who), 'Content-Type': 'application/json' }, ...(body !== undefined && { body: JSON.stringify(body) }) })
  return { status: response.status, data: response.status === 204 ? null : await response.json() }
}
const status = async (...args: Parameters<typeof call>) => (await call(...args)).status

test('El docente envía tareas a su curso; el estudiante las lee y las entrega', async () => {
  const tarea = { cargaId: mat, titulo: 'Taller', detalle: 'Página 8', entrega: enDias(2) }
  assert.equal(await status('ana', 'POST', '/school/tasks', tarea), 403)
  assert.equal(await status('ajeno', 'POST', '/school/tasks', tarea), 404)
  assert.equal(await status('director', 'POST', '/school/tasks', tarea), 403)
  assert.equal(await status('profe', 'POST', '/school/tasks', { ...tarea, entrega: enDias(-1) }), 400)
  assert.equal(await status('profe', 'POST', '/school/tasks', { ...tarea, entrega: '2026-02-31' }), 400)
  const { data: { id } } = await call('profe', 'POST', '/school/tasks', tarea)
  assert.equal((await call('caro', 'GET', '/school/tasks')).data.tareas.length, 0)
  assert.equal(await status('caro', 'POST', `/school/tasks/${id}/read`), 404)
  assert.equal(await status('ana', 'POST', `/school/tasks/${id}/read`), 204)
  assert.equal(await status('ana', 'POST', `/school/tasks/${id}/read`), 204)
  assert.equal(await status('ana', 'POST', `/school/tasks/${id}/submit`, { enlace: 'javascript:alert(1)' }), 400)
  assert.equal(await status('beto', 'POST', `/school/tasks/${id}/submit`, { enlace: 'https://example.test/b' }), 204)
  const [vista] = (await call('profe', 'GET', '/school/tasks')).data.tareas
  assert.deepEqual(vista.estudiantes.map((e: { nombre: string; leida: string | null; enlace: string | null }) => [e.nombre, !!e.leida, e.enlace]), [['ana', true, null], ['beto', true, 'https://example.test/b']])
  // El estudiante solo recibe su propio estado.
  const propia = (await call('ana', 'GET', '/school/tasks')).data.tareas[0]
  assert.equal(propia.enlace, null)
  assert.equal(propia.estudiantes, undefined)
  assert.equal(await status('profe', 'DELETE', `/school/tasks/${id}`), 400)
})

test('Las circulares llegan a su audiencia y cuentan quién falta por leer', async () => {
  const circular = { titulo: 'Aviso', cuerpo: 'Texto', audiencia: 'estudiantes' }
  assert.equal(await status('profe', 'POST', '/school/circulars', circular), 403)
  assert.equal(await status('admin', 'POST', '/school/circulars', { ...circular, audiencia: 'nadie' }), 400)
  const { data: una } = await call('admin', 'POST', '/school/circulars', circular)
  const { data: dos } = await call('admin', 'POST', '/school/circulars', { ...circular, audiencia: 'docentes' })
  assert.equal(dos.numero, una.numero + 1)
  assert.deepEqual((await call('ana', 'GET', '/school/circulars')).data.circulares.map((c: { id: string }) => c.id), [una.id])
  assert.equal(await status('ana', 'POST', `/school/circulars/${dos.id}/read`), 404)
  assert.equal(await status('ana', 'POST', `/school/circulars/${una.id}/read`), 204)
  const vista = (await call('admin', 'GET', '/school/circulars')).data.circulares.find((c: { id: string }) => c.id === una.id)
  assert.deepEqual(vista.lectura, { total: 4, faltan: ['beto', 'caro', 'suelta'] })
})

test('La agenda junta eventos y tareas; cada curso ve lo suyo', async () => {
  assert.equal(await status('ana', 'POST', '/school/agenda', { titulo: 'x', fecha: hoy, cursoId: curso }), 403)
  assert.equal(await status('profe', 'POST', '/school/agenda', { titulo: 'x', fecha: hoy }), 403)
  assert.equal(await status('profe', 'POST', '/school/agenda', { titulo: 'x', fecha: hoy, cursoId: otroCurso }), 404)
  assert.equal(await status('admin', 'POST', '/school/agenda', { titulo: 'Feria', fecha: hoy }), 201)
  const { data: salida } = await call('profe', 'POST', '/school/agenda', { titulo: 'Salida', fecha: enDias(1), cursoId: curso })
  const titulos = async (who: string) => (await call(who, 'GET', '/school/agenda')).data.entradas.map((e: { titulo: string }) => e.titulo)
  assert.deepEqual(await titulos('ana'), ['Feria', 'Salida', 'Taller'])
  assert.deepEqual(await titulos('caro'), ['Feria'])
  assert.equal(await status('director', 'DELETE', `/school/agenda/${salida.id}`), 404)
  assert.equal(await status('profe', 'DELETE', `/school/agenda/${salida.id}`), 204)
})

test('Las fallas las registra el docente de la asignatura; la excusa la revisa el director', async () => {
  const lista = (estudiantes: string[], fecha = hoy, cargaId = mat) => ({ cargaId, fecha, estudiantes })
  assert.equal(await status('director', 'PUT', '/school/attendance/roll', lista([ids.ana!])), 403)
  assert.equal(await status('ajeno', 'PUT', '/school/attendance/roll', lista([ids.ana!])), 404)
  assert.equal(await status('profe', 'PUT', '/school/attendance/roll', lista([ids.caro!])), 404)
  assert.equal(await status('profe', 'PUT', '/school/attendance/roll', lista([ids.ana!], enDias(1))), 400)
  assert.equal(await status('profe', 'PUT', '/school/attendance/roll', lista([ids.ana!, ids.beto!])), 204)
  assert.equal(await status('profe', 'PUT', '/school/attendance/roll', lista([ids.ana!])), 204)
  assert.equal(await status('director', 'PUT', '/school/attendance/roll', lista([ids.ana!], hoy, len)), 204)
  const roll = (await call('profe', 'GET', `/school/attendance/roll?carga=${mat}&fecha=${hoy}`)).data
  assert.deepEqual(roll.map((e: { falla: boolean }) => e.falla), [true, false])

  const mia = (await call('ana', 'GET', '/school/attendance/me')).data.estudiantes
  assert.equal(mia.length, 1)
  assert.equal(mia[0].total, 2)
  assert.deepEqual(mia[0].dias, [{ fecha: hoy, clases: 2, excusa: null }])
  assert.equal(await status('ana', 'GET', `/school/attendance/courses/${curso}`), 403)
  assert.equal(await status('ajeno', 'GET', `/school/attendance/courses/${curso}`), 404)
  // Otro docente solo ve las fallas de su asignatura; el director, todas.
  assert.equal((await call('profe', 'GET', `/school/attendance/courses/${curso}`)).data.estudiantes[0].total, 1)
  assert.equal((await call('director', 'GET', `/school/attendance/courses/${curso}`)).data.estudiantes[0].total, 2)

  assert.equal(await status('beto', 'POST', '/school/attendance/excuses', { fecha: hoy, motivo: 'Cita' }), 404)
  assert.equal(await status('ana', 'POST', '/school/attendance/excuses', { fecha: hoy, motivo: 'Cita' }), 204)
  const revision = { estudianteId: ids.ana, fecha: hoy, aceptar: true }
  assert.equal(await status('profe', 'POST', '/school/attendance/excuses/review', revision), 403)
  assert.equal(await status('ana', 'POST', '/school/attendance/excuses/review', revision), 403)
  assert.equal(await status('director', 'POST', '/school/attendance/excuses/review', revision), 204)
  assert.equal(await status('ana', 'POST', '/school/attendance/excuses', { fecha: hoy, motivo: 'Otra' }), 409)
})

test('Un periodo cerrado ya no admite cambios en sus fallas', async () => {
  const dia = new Date(today().getTime() - 40 * 86_400_000)
  const periodo = await db.periodo.create({ data: { anio: dia.getUTCFullYear(), numero: 1, nombre: 'Primer periodo', inicio: dia, fin: dia, cerrado: true } })
  assert.equal(await status('profe', 'PUT', '/school/attendance/roll', { cargaId: mat, fecha: dayText(dia), estudiantes: [] }), 409)
  await db.periodo.delete({ where: { id: periodo.id } })
})

test('Cada docente registra su horario de atención, sin cruces', async () => {
  const hora = { dia: 2, inicio: '10:00', fin: '11:00', lugar: 'Sala' }
  assert.equal(await status('ana', 'POST', '/school/office-hours', hora), 403)
  assert.equal(await status('profe', 'POST', '/school/office-hours', { ...hora, fin: '09:00' }), 400)
  const { status: creado, data } = await call('profe', 'POST', '/school/office-hours', { ...hora, docenteId: ids.director })
  assert.equal(creado, 201)
  const deProfe = data.docentes.find((d: { nombre: string }) => d.nombre === 'profe')
  assert.equal(deProfe.horas.length, 1)
  assert.equal(await status('profe', 'POST', '/school/office-hours', { ...hora, inicio: '10:30', fin: '11:30' }), 409)
  assert.equal(await status('director', 'DELETE', `/school/office-hours/${deProfe.horas[0].id}`), 404)
  assert.equal(await status('admin', 'POST', '/school/office-hours', { ...hora, docenteId: ids.ana }), 404)
  assert.equal(await status('admin', 'DELETE', `/school/office-hours/${deProfe.horas[0].id}`), 200)
})

test('Se vota una vez, en secreto, y el resultado solo se ve al cerrar', async () => {
  assert.equal(await status('profe', 'POST', '/school/government/personero'), 403)
  assert.equal(await status('admin', 'POST', '/school/government/rector'), 404)
  let { data } = await call('admin', 'POST', '/school/government/personero')
  const id = data.eleccion.id
  assert.equal(await status('admin', 'POST', '/school/government/personero'), 409)
  assert.equal((await call('ana', 'GET', '/school/government/personero')).data.eleccion, null)
  assert.equal(await status('admin', 'POST', `/school/government/elections/${id}/status`, { estado: 'abierta' }), 409)
  ;({ data } = await call('admin', 'POST', `/school/government/elections/${id}/candidates`, { estudianteId: ids.beto, propuestas: ['Más libros'] }))
  const [candidato] = data.eleccion.candidatos
  assert.equal(await status('ana', 'POST', `/school/government/elections/${id}/vote`, { candidatoId: candidato.id }), 409)
  assert.equal(await status('admin', 'POST', `/school/government/elections/${id}/status`, { estado: 'cerrada' }), 409)
  assert.equal(await status('admin', 'POST', `/school/government/elections/${id}/status`, { estado: 'abierta' }), 200)
  assert.equal(await status('admin', 'DELETE', `/school/government/candidates/${candidato.id}`), 409)

  // Dos votos simultáneos de la misma persona: solo cuenta uno.
  const dobles = await Promise.all([1, 2].map(() => status('ana', 'POST', `/school/government/elections/${id}/vote`, { candidatoId: candidato.id })))
  assert.deepEqual(dobles.sort(), [200, 409])
  assert.equal(await status('beto', 'POST', `/school/government/elections/${id}/vote`, { candidatoId: ids.ana }), 404)
  assert.equal(await status('beto', 'POST', `/school/government/elections/${id}/vote`, { candidatoId: null }), 200)
  assert.equal(await status('suelta', 'POST', `/school/government/elections/${id}/vote`, { candidatoId: null }), 404)
  assert.equal(await status('profe', 'POST', `/school/government/elections/${id}/vote`, { candidatoId: null }), 403)

  const abierta = (await call('admin', 'GET', '/school/government/personero')).data.eleccion
  assert.deepEqual([abierta.votaron, abierta.blancos, abierta.candidatos[0].votos], [2, null, null])
  const cerrada = (await call('admin', 'POST', `/school/government/elections/${id}/status`, { estado: 'cerrada' })).data.eleccion
  assert.deepEqual([cerrada.blancos, cerrada.candidatos[0].votos], [1, 1])
  assert.equal(await status('caro', 'POST', `/school/government/elections/${id}/vote`, { candidatoId: null }), 409)
  assert.equal((await call('admin', 'POST', `/school/government/proposals/${candidato.propuestas[0].id}`, { avance: 50 })).data.eleccion.candidatos[0].propuestas[0].avance, 50)
  assert.equal(await status('ana', 'POST', `/school/government/proposals/${candidato.propuestas[0].id}`, { avance: 90 }), 403)
})

test('La foto de estudiantes y docentes espera autorización; la de la administración no', async () => {
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  const imagen = 'data:image/png;base64,' + png
  const foto = async (who: string, path: string) => fetch(base + path, { headers: { cookie: await session(who) } })
  assert.equal(await status('ana', 'POST', '/me/photo', { imagen: 'data:image/png;base64,' + Buffer.from('<svg onload=alert(1)>').toString('base64') }), 400)
  assert.equal(await status('ana', 'POST', '/me/photo', { imagen: 'data:image/svg+xml;base64,' + png }), 400)

  const { data: enviada } = await call('ana', 'POST', '/me/photo', { imagen })
  assert.equal(enviada.vigente, null)
  assert.equal(enviada.propuesta.rechazada, false)
  assert.equal((await call('ana', 'GET', '/me')).data.foto, null)
  assert.equal((await foto('ana', `/photos/${ids.ana}`)).status, 404)
  assert.equal((await foto('profe', `/photos/${ids.ana}?propuesta=1`)).status, 403)
  assert.equal((await foto('beto', `/photos/${ids.ana}?propuesta=1`)).status, 403)
  assert.equal((await foto('admin', `/photos/${ids.ana}?propuesta=1`)).status, 200)

  assert.equal(await status('profe', 'GET', '/admin/photos'), 403)
  assert.equal(await status('ana', 'POST', `/admin/photos/${ids.ana}`, { autorizar: true, fecha: enviada.propuesta.fecha }), 403)
  // Se autoriza la imagen que se vio: si envió otra después, la decisión no vale.
  assert.equal(await status('admin', 'POST', `/admin/photos/${ids.ana}`, { autorizar: true, fecha: enviada.propuesta.fecha - 1 }), 404)
  assert.equal(await status('admin', 'POST', `/admin/photos/${ids.ana}`, { autorizar: true, fecha: enviada.propuesta.fecha }), 200)
  assert.equal(typeof (await call('ana', 'GET', '/me')).data.foto, 'number')
  const respuesta = await foto('profe', `/photos/${ids.ana}`)
  assert.equal(respuesta.headers.get('content-type'), 'image/png')
  assert.equal(respuesta.headers.get('x-content-type-options'), 'nosniff')
  // Entre estudiantes no se ven las fotos; la del docente sí.
  assert.equal((await foto('beto', `/photos/${ids.ana}`)).status, 404)

  // Un rechazo conserva la foto anterior.
  const { data: segunda } = await call('ana', 'POST', '/me/photo', { imagen })
  assert.equal(await status('admin', 'POST', `/admin/photos/${ids.ana}`, { autorizar: false, fecha: segunda.propuesta.fecha }), 200)
  const tras = (await call('ana', 'GET', '/me/photo')).data
  assert.equal(typeof tras.vigente, 'number')
  assert.equal(tras.propuesta.rechazada, true)

  assert.equal((await call('profe', 'POST', '/me/photo', { imagen })).data.vigente, null)
  assert.equal(typeof (await call('admin', 'POST', '/me/photo', { imagen })).data.vigente, 'number')
  assert.equal((await call('ana', 'DELETE', '/me/photo')).data.vigente, null)
})
