import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createApp } from '../src/app.js'
import { Database } from '../src/database.js'
import { hashPassword } from '../src/identity/passwords.js'

const password = 'solo-para-pruebas'
let app: Awaited<ReturnType<typeof createApp>>
let db: Database
let base: string
let group: string
const cookies: Record<string, string> = {}
const ids: Record<string, string> = {}

const call = async (who: string, method: string, path: string, body?: unknown) => {
  const response = await fetch(base + path, {
    method, headers: { cookie: cookies[who] ?? '', 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { status: response.status, data: await response.json().catch(() => null) }
}

before(async () => {
  app = await createApp()
  await app.listen(0, '127.0.0.1')
  base = await app.getUrl() + '/v1'
  db = app.get(Database)
  await db.intentoAcceso.deleteMany()
  const passwordHash = await hashPassword(password)
  for (const [who, codigo] of [['ana', 'estudiante'], ['beto', 'estudiante'], ['tutor', 'profesor'], ['ajeno', 'profesor'], ['admin', 'administrador'], ['super', 'superadministrador']] as const) {
    const email = who + '@classroom.test'
    ids[who] = (await db.usuario.create({ data: { nombre: who, email, passwordHash, roles: { create: { rol: { connect: { codigo } } } } } })).id
    const response = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
    cookies[who] = response.headers.get('set-cookie')!.split(';')[0]
  }
  await db.usuario.create({ data: { nombre: 'baja', email: 'baja@classroom.test', passwordHash, estado: 'deshabilitado', roles: { create: { rol: { connect: { codigo: 'estudiante' } } } } } })
  for (const estado of ['publicado', 'borrador'] as const) {
    ids[estado] = (await db.kit.create({ data: {
      codigo: 'aula-' + estado, titulo: 'Kit ' + estado, descripcion: '-', categoria: '-', nivel: '-', versiones: { create: { numero: 1, estado, objetivos: '-' } },
    }, include: { versiones: true } })).versiones[0].id
  }
})
after(() => app.close())

test('CP-004, CP-007, CP-008: crear grupos exige rol y nombre', async () => {
  const count = await db.grupo.count()
  assert.equal((await call('ana', 'POST', '/groups', { nombre: 'X' })).status, 403)
  assert.equal((await call('nadie', 'POST', '/groups', { nombre: 'X' })).status, 401)
  for (const nombre of [undefined, '  ', 'x'.repeat(81), 5]) {
    const { status, data } = await call('tutor', 'POST', '/groups', { nombre })
    assert.equal(status, 400)
    assert.match(data.message, /nombre/)
  }
  assert.equal(await db.grupo.count(), count)
  const created = await call('tutor', 'POST', '/groups', { nombre: ' Robótica 5A ' })
  assert.equal(created.status, 201)
  group = created.data.id
  assert.deepEqual((await call('tutor', 'GET', '/groups')).data, [{ id: group, nombre: 'Robótica 5A' }])
})

test('CP-009, CP-012: otro profesor no lee ni modifica el grupo', async () => {
  for (const [method, path, body] of [
    ['GET', ''], ['PATCH', '', { nombre: 'Y' }], ['POST', '/members', { email: 'ana@classroom.test' }], ['DELETE', '/members/' + ids.ana],
    ['POST', '/assignments', { versionKitId: ids.publicado }], ['POST', '/activities', {}], ['GET', '/activities'],
  ] as const) assert.equal((await call('ajeno', method, '/groups/' + group + path, body)).status, 403, method + path)
  assert.equal((await db.grupo.findUniqueOrThrow({ where: { id: group } })).nombre, 'Robótica 5A')
  assert.equal((await call('tutor', 'PATCH', '/groups/' + group, { nombre: 'Robótica 5B' })).data.nombre, 'Robótica 5B')
})

test('CP-050, CP-051: vincular solo estudiantes habilitados', async () => {
  const add = (email: string) => call('tutor', 'POST', `/groups/${group}/members`, { email })
  assert.equal((await add(' ANA@classroom.test ')).status, 201)
  assert.equal((await add('ana@classroom.test')).status, 201)
  for (const email of ['baja@classroom.test', 'ajeno@classroom.test', 'nadie@classroom.test']) assert.equal((await add(email)).status, 404)
  assert.deepEqual((await call('tutor', 'GET', '/groups/' + group)).data.miembros.map((m: { nombre: string }) => m.nombre), ['ana'])
})

test('Horarios por grupo y autorización de cada cambio', async () => {
  const path = '/schedules/' + group
  const propose = (who: string, horario: string) => call(who, 'POST', path + '/proposals', { horario })
  const list = async (who: string) => (await call(who, 'GET', '/schedules')).data
  assert.equal((await propose('tutor', 'Lunes')).status, 403)
  assert.equal((await propose('admin', 'Lunes 10:00')).status, 201)
  assert.equal((await propose('admin', 'Martes')).status, 409)
  assert.deepEqual(await list('beto'), [])
  assert.deepEqual(await list('ajeno'), [])
  for (const who of ['ana', 'tutor']) {
    const [row] = await list(who)
    assert.equal(row.horario, null)
    assert.equal(row.propuesta, undefined)
  }
  const decide = async (who: string, aprobar: boolean) => {
    const [row] = await list('super')
    return call(who, 'POST', path + '/decisions/' + row.solicitud, { aprobar })
  }
  assert.equal((await decide('admin', true)).status, 403)
  assert.equal((await decide('super', true)).status, 201)
  assert.equal((await propose('admin', 'Viernes')).status, 201)
  assert.equal((await decide('super', false)).status, 201)
  for (const who of ['ana', 'tutor']) assert.equal((await list(who))[0].horario, 'Lunes 10:00')
})

test('Horario por sesiones: valida horas y cruces', async () => {
  const path = '/schedules/' + group
  const send = (sesiones: unknown) => call('admin', 'POST', path + '/proposals', { sesiones })
  for (const sesiones of [[], [{ dia: 'domingo', inicio: '08:00', fin: '09:00' }], [{ dia: 'lunes', inicio: '10:00', fin: '09:00' }],
    [{ dia: 'lunes', inicio: '25:00', fin: '26:00' }], [{ dia: 'lunes', inicio: '08:00', fin: '10:00' }, { dia: 'lunes', inicio: '09:30', fin: '11:00' }]]) {
    assert.equal((await send(sesiones)).status, 400, JSON.stringify(sesiones))
  }
  assert.equal((await send([{ dia: 'miércoles', inicio: '14:00', fin: '16:00', lugar: 'Aula 3' }, { dia: 'lunes', inicio: '08:00', fin: '09:30' }])).status, 201)
  const [row] = (await call('super', 'GET', '/schedules')).data
  assert.deepEqual(JSON.parse(row.propuesta).map((s: { dia: string }) => s.dia), ['lunes', 'miércoles'])
  assert.equal((await call('super', 'POST', path + '/decisions/' + row.solicitud, { aprobar: true })).status, 201)
  assert.equal(JSON.parse((await call('ana', 'GET', '/schedules')).data[0].horario)[1].lugar, 'Aula 3')
})

test('CP-010, CP-011: asignar kits publicados sin duplicar', async () => {
  const assign = (versionKitId: unknown, estudianteId?: string) => call('tutor', 'POST', `/groups/${group}/assignments`, { versionKitId, estudianteId })
  const draft = await assign(ids.borrador)
  assert.equal(draft.status, 400)
  assert.match(draft.data.message, /publicado/)
  assert.equal((await assign('x')).status, 400)
  assert.equal((await assign(ids.publicado, ids.beto)).status, 400)
  const results = (await Promise.all([assign(ids.publicado), assign(ids.publicado)])).map(r => r.status).sort()
  assert.deepEqual(results, [201, 409])
  assert.equal((await assign(ids.publicado, ids.ana)).status, 201)
  assert.equal((await call('ana', 'GET', '/learning')).data.length, 2)
  assert.deepEqual((await call('beto', 'GET', '/learning')).data, [])
})

test('CP-019 a CP-021: crear actividades vinculadas a un kit asignado', async () => {
  const { asignaciones } = (await call('tutor', 'GET', '/groups/' + group)).data
  const asignacionId = asignaciones.find((a: { estudiante: null | string }) => !a.estudiante).id
  const body = { asignacionId, titulo: 'Explica', instrucciones: 'Cuenta qué hace', modalidad: 'enlace' }
  const create = (input: unknown, who = 'tutor') => call(who, 'POST', `/groups/${group}/activities`, input)
  for (const change of [{ titulo: '' }, { instrucciones: ' ' }, { modalidad: 'otra' }, { asignacionId: ids.ana }, { asignacionId: 1 }]) {
    assert.equal((await create({ ...body, ...change })).status, 400)
  }
  assert.equal((await create(body, 'ana')).status, 403)
  assert.equal(await db.actividad.count({ where: { asignacion: { grupoId: group } } }), 0)
  assert.equal((await create(body)).status, 201)
  const [activity] = (await call('tutor', 'GET', `/groups/${group}/activities`)).data
  assert.equal(activity.kit, 'Kit publicado')
  const titles = async () => (await call('ana', 'GET', '/learning')).data.flatMap((a: { actividades: { titulo: string }[] }) => a.actividades).map((a: { titulo: string }) => a.titulo)
  assert.deepEqual(await titles(), ['Explica'])
  // Al retirar a la estudiante pierde el acceso, pero su entrega se conserva.
  await call('ana', 'POST', `/activities/${activity.id}/submissions`, { enlace: 'https://example.test/a' })
  assert.equal((await call('tutor', 'DELETE', `/groups/${group}/members/${ids.ana}`)).status, 204)
  assert.deepEqual(await titles(), [])
  assert.equal((await call('tutor', 'GET', `/groups/${group}/activities`)).data[0].entregas.length, 1)
})
