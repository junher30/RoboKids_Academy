import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { createApp } from '../src/app.js'
import { Database } from '../src/database.js'
import { hashPassword } from '../src/identity/passwords.js'

const password = 'solo-para-pruebas'
let app: Awaited<ReturnType<typeof createApp>>
let db: Database
let base: string
const ids: Record<string, string> = {}
const cookies: Record<string, string> = {}
const people = [
  ['ana@example.test', 'estudiante'], ['beto@example.test', 'estudiante'],
  ['profe@example.test', 'profesor'], ['otra.profe@example.test', 'profesor'],
  ['admin@example.test', 'administrador'], ['super@example.test', 'superadministrador'],
  ['callado@example.test', 'estudiante'],
] as const

before(async () => {
  app = await createApp()
  await app.listen(0, '127.0.0.1')
  base = await app.getUrl() + '/v1'
  db = app.get(Database)
  const passwordHash = await hashPassword(password)
  for (const [email, codigo] of people) {
    ids[email] = (await db.usuario.create({ data: {
      nombre: email.split('@')[0]!, email, passwordHash, silenciado: email.startsWith('callado'),
      roles: { create: { rol: { connect: { codigo } } } },
    } })).id
  }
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
  return { status: response.status, data: await response.json() }
}
const send = (de: string, para: string, extra: object = {}) =>
  call(de, 'POST', '/messages', { para: ids[para], asunto: 'Hola', cuerpo: 'Un mensaje de prueba.', ...extra })

test('Cada tipo de cuenta solo escribe a los otros dos tipos', async () => {
  const allowed: [string, string][] = [
    ['ana@example.test', 'profe@example.test'], ['ana@example.test', 'admin@example.test'], ['ana@example.test', 'super@example.test'],
    ['profe@example.test', 'ana@example.test'], ['profe@example.test', 'admin@example.test'],
    ['admin@example.test', 'profe@example.test'], ['admin@example.test', 'ana@example.test'], ['super@example.test', 'ana@example.test'],
  ]
  const blocked: [string, string][] = [
    ['ana@example.test', 'beto@example.test'], ['profe@example.test', 'otra.profe@example.test'],
    ['admin@example.test', 'super@example.test'], ['super@example.test', 'admin@example.test'],
  ]
  for (const [de, para] of allowed) assert.equal((await send(de, para)).status, 201, `${de} → ${para}`)
  for (const [de, para] of blocked) assert.equal((await send(de, para)).status, 403, `${de} → ${para}`)
})

test('Los contactos respetan la misma regla', async () => {
  const tipos = async (email: string) => new Set((await call(email, 'GET', '/messages/contacts')).data.personas.map((c: { tipo: string }) => c.tipo))
  assert.deepEqual(await tipos('ana@example.test'), new Set(['Docente', 'Administración']))
  assert.deepEqual(await tipos('profe@example.test'), new Set(['Estudiante', 'Administración']))
  assert.deepEqual(await tipos('admin@example.test'), new Set(['Estudiante', 'Docente']))
})

test('Solo quien envía y quien recibe ven el mensaje; al abrirlo queda leído y se puede responder', async () => {
  const { data: { id } } = await send('profe@example.test', 'beto@example.test', { asunto: 'Tarea pendiente' })
  const inbox = await call('beto@example.test', 'GET', '/messages')
  assert.equal(inbox.data.sinLeer, 1)
  assert.equal(inbox.data.mensajes[0].de.tipo, 'Docente')
  assert.equal((await call('ana@example.test', 'GET', '/messages/' + id)).status, 404)
  assert.equal((await call('admin@example.test', 'GET', '/messages/' + id)).status, 404)
  const opened = await call('beto@example.test', 'GET', '/messages/' + id)
  assert.equal(opened.data.respondible, true)
  assert.equal((await call('beto@example.test', 'GET', '/messages')).data.sinLeer, 0)
  const reply = await send('beto@example.test', 'profe@example.test', { asunto: 'Re: Tarea pendiente', respuestaA: id })
  assert.equal(reply.status, 201)
  assert.equal((await call('profe@example.test', 'GET', '/messages/' + reply.data.id)).data.respuestaA.id, id)
  // No se responde un mensaje de otra conversación.
  assert.equal((await send('ana@example.test', 'profe@example.test', { respuestaA: id })).status, 404)
  const sent = await call('profe@example.test', 'GET', '/messages?carpeta=enviados')
  assert.ok(sent.data.mensajes.some((m: { id: string }) => m.id === id))
})

test('Una cuenta silenciada no envía y no se escribe a cuentas deshabilitadas', async () => {
  assert.equal((await send('callado@example.test', 'profe@example.test')).status, 403)
  await db.usuario.update({ where: { id: ids['beto@example.test'] }, data: { estado: 'deshabilitado' } })
  assert.equal((await send('profe@example.test', 'beto@example.test')).status, 404)
  assert.equal((await send('profe@example.test', 'ana@example.test', { asunto: ' ' })).status, 400)
})
