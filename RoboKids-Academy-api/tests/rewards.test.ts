import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createApp } from '../src/app.js'
import { Database } from '../src/database.js'
import { hashPassword } from '../src/identity/passwords.js'

const password = 'solo-para-pruebas'
let app: Awaited<ReturnType<typeof createApp>>
let db: Database
let base: string
const cookies: Record<string, string> = {}
const ids: Record<string, string> = {}

const call = async (who: string, method: string, path: string, body?: unknown) => {
  const response = await fetch(base + path, {
    method, headers: { cookie: cookies[who] ?? '', 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { status: response.status, data: await response.json().catch(() => null) }
}
const goal = { nombre: 'Explorar', condicion: 'validacion_docente', insignia: 'Exploradora' }
const review = (id: string, validada: boolean, who = 'tutor') => call(who, 'POST', `/submissions/${id}/reviews`, { retroalimentacion: 'Buen trabajo', validada })
const newActivity = async () => (await db.actividad.create({ data: { asignacionId: ids.assignment, titulo: 'T', instrucciones: '-' } })).id
const deliver = async (who: string, activity: string) => {
  await call(who, 'POST', `/activities/${activity}/submissions`, { enlace: 'https://example.test/' + who })
  return (await db.entrega.findFirstOrThrow({ where: { actividadId: activity, estudianteId: ids[who] } })).id
}
const awards = (activity: string) => db.adjudicacion.count({ where: { regla: { meta: { actividadId: activity } } } })

before(async () => {
  app = await createApp()
  await app.listen(0, '127.0.0.1')
  base = await app.getUrl() + '/v1'
  db = app.get(Database)
  await db.intentoAcceso.deleteMany()
  const passwordHash = await hashPassword(password)
  for (const [who, codigo] of [['ana', 'estudiante'], ['beto', 'estudiante'], ['tutor', 'profesor'], ['ajeno', 'profesor']] as const) {
    const email = who + '@rewards.test'
    ids[who] = (await db.usuario.create({ data: { nombre: who, email, passwordHash, roles: { create: { rol: { connect: { codigo } } } } } })).id
    const response = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
    cookies[who] = response.headers.get('set-cookie')!.split(';')[0]
  }
  const group = await db.grupo.create({ data: {
    nombre: 'G', profesorId: ids.tutor, miembros: { create: [{ estudianteId: ids.ana }, { estudianteId: ids.beto }] }, asignaciones: { create: {} },
  }, include: { asignaciones: true } })
  Object.assign(ids, { group: group.id, assignment: group.asignaciones[0].id })
})
after(() => app.close())

test('CP-026 a CP-028: revisar solo entregas propias', async () => {
  const activity = await newActivity()
  const submission = await deliver('ana', activity)
  assert.equal((await review(submission, false, 'ajeno')).status, 403)
  assert.equal((await review(submission, false, 'ana')).status, 403)
  assert.equal((await call('ajeno', 'GET', `/groups/${ids.group}/activities`)).status, 403)
  for (const body of [{}, { retroalimentacion: ' ', validada: true }, { retroalimentacion: 'x', validada: 'sí' }]) {
    assert.equal((await call('tutor', 'POST', `/submissions/${submission}/reviews`, body)).status, 400)
  }
  assert.equal(await db.evaluacion.count({ where: { entregaId: submission } }), 0)
  assert.equal((await review(submission, false)).status, 200)
  const seen = (await call('tutor', 'GET', `/groups/${ids.group}/activities`)).data.find((a: { id: string }) => a.id === activity).entregas[0]
  assert.equal(seen.enlace, 'https://example.test/ana')
  assert.equal(seen.evaluacion.retroalimentacion, 'Buen trabajo')
  const mine = (who: string) => call(who, 'GET', '/learning').then(r => r.data.flatMap((a: { actividades: { id: string; entrega: null | { evaluacion: { profesor: { nombre: string } } } }[] }) => a.actividades).find((a: { id: string }) => a.id === activity))
  assert.equal((await mine('ana')).entrega.evaluacion.profesor.nombre, 'tutor')
  assert.equal((await mine('beto')).entrega, null)
})

test('La revisión lleva una nota opcional de 1,0 a 5,0', async () => {
  const activity = await newActivity()
  const submission = await deliver('ana', activity)
  const send = (nota: unknown) => call('tutor', 'POST', `/submissions/${submission}/reviews`, { retroalimentacion: 'Bien', validada: false, nota })
  for (const nota of [0.9, 5.1, 4.25, '4', true]) assert.equal((await send(nota)).status, 400)
  assert.equal((await send(4.5)).data.nota, 4.5)
  const mine = (await call('ana', 'GET', '/learning')).data.flatMap((a: { actividades: { id: string }[] }) => a.actividades).find((a: { id: string }) => a.id === activity)
  assert.equal(mine.entrega.evaluacion.nota, 4.5)
  const seen = (await call('tutor', 'GET', `/groups/${ids.group}/activities`)).data.find((a: { id: string }) => a.id === activity)
  assert.equal(seen.entregas[0].evaluacion.nota, 4.5)
  assert.equal((await send(null)).data.nota, null)
})

test('CP-029 a CP-031: metas con condición, solo de actividades propias', async () => {
  const activity = await newActivity()
  const path = `/activities/${activity}/goals`
  assert.equal((await call('tutor', 'POST', path, { ...goal, condicion: undefined })).status, 400)
  assert.equal((await call('tutor', 'POST', path, { ...goal, insignia: ' ' })).status, 400)
  for (const who of ['ana', 'ajeno']) assert.equal((await call(who, 'POST', path, goal)).status, 403)
  assert.equal(await db.meta.count({ where: { actividadId: activity } }), 0)
  const results = (await Promise.all([call('tutor', 'POST', path, goal), call('tutor', 'POST', path, goal)])).map(r => r.status).sort()
  assert.deepEqual(results, [201, 409])
})

test('CP-032, CP-036: sin validación la meta sigue pendiente y no hay insignia', async () => {
  const activity = await newActivity()
  await call('tutor', 'POST', `/activities/${activity}/goals`, goal)
  await review(await deliver('ana', activity), false)
  assert.equal(await awards(activity), 0)
  const { metas, insignias } = (await call('ana', 'GET', '/rewards/me')).data
  assert.ok(metas.every((m: { alcanzadaAt: unknown }) => m.alcanzadaAt === null))
  assert.deepEqual(insignias, [])
})

test('CP-033 a CP-035, CP-037, CP-038: una sola insignia aunque se valide a la vez', async () => {
  const activity = await newActivity()
  await call('tutor', 'POST', `/activities/${activity}/goals`, goal)
  const submission = await deliver('ana', activity)
  const statuses = (await Promise.all(Array.from({ length: 10 }, () => review(submission, true)))).map(r => r.status)
  assert.ok(statuses.every(s => s === 200), statuses.join())
  assert.equal(await awards(activity), 1)
  assert.equal(await db.progresoMeta.count({ where: { meta: { actividadId: activity } } }), 1)
  const { data } = await call('ana', 'GET', '/rewards/me')
  assert.deepEqual(data.insignias.map((i: { nombre: string }) => i.nombre), ['Exploradora'])
  assert.equal(data.metas.filter((m: { alcanzadaAt: unknown }) => m.alcanzadaAt).length, 1)
  assert.deepEqual((await call('beto', 'GET', '/rewards/me')).data.insignias, [])
  assert.equal((await call('tutor', 'GET', '/rewards/me')).status, 403)
  assert.equal((await review(submission, false)).status, 409)
  const granted = await db.adjudicacion.findFirstOrThrow({ where: { regla: { meta: { actividadId: activity } } } })
  assert.equal(await db.eventoAuditoria.count({ where: { entidadId: granted.id, accion: 'otorgar' } }), 1)
})

test('RNF-013: crear la meta y validar a la vez nunca pierde ni duplica el logro', async () => {
  for (let i = 0; i < 15; i++) {
    const activity = await newActivity()
    const submissions = [await deliver('ana', activity), await deliver('beto', activity)]
    await Promise.all([call('tutor', 'POST', `/activities/${activity}/goals`, goal), ...submissions.map(s => review(s, true))])
    assert.equal(await awards(activity), 2)
  }
})
