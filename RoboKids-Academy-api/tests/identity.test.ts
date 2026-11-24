import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { createApp } from '../src/app.js'
import { Database } from '../src/database.js'
import { hashPassword } from '../src/identity/passwords.js'

const password = 'solo-para-pruebas'
let app: Awaited<ReturnType<typeof createApp>>
let db: Database
let base: string
let ownGroup: string

before(async () => {
  app = await createApp()
  await app.listen(0, '127.0.0.1')
  base = await app.getUrl() + '/v1'
  db = app.get(Database)
  const passwordHash = await hashPassword(password)
  for (const [email, codigo, estado] of [
    ['profe@example.test', 'profesor', 'habilitado'], ['ajeno@example.test', 'profesor', 'habilitado'],
    ['alumno@example.test', 'estudiante', 'habilitado'], ['baja@example.test', 'estudiante', 'deshabilitado'],
    ['admin@example.test', 'administrador', 'habilitado'],
  ] as const) {
    await db.usuario.create({ data: { nombre: email, email, passwordHash, estado, roles: { create: { rol: { connect: { codigo } } } } } })
  }
  const group = (nombre: string, email: string) => db.grupo.create({ data: {
    nombre, profesor: { connect: { email } },
    asignaciones: { create: { actividades: { create: { titulo: 'Actividad de ' + nombre, instrucciones: '-' } } } },
  } })
  ownGroup = (await group('Robótica', 'profe@example.test')).id
  await group('Electrónica', 'ajeno@example.test')
})
after(() => app.close())
beforeEach(() => db.intentoAcceso.deleteMany())

const login = (email: string, pass = password, extra: object = {}) => fetch(base + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pass, ...extra }),
})
const cookieOf = (response: Response) => response.headers.get('set-cookie')!.split(';')[0]
const session = async (email: string) => cookieOf(await login(email))
const get = (path: string, cookie = '') => fetch(base + path, { headers: { cookie } })

test('CP-001: credenciales válidas abren una sesión asociada con la cuenta', async () => {
  const response = await login('  PROFE@example.test ')
  assert.equal(response.status, 200)
  const header = response.headers.get('set-cookie')!
  assert.match(header, /HttpOnly/)
  assert.match(header, /SameSite=Strict/)
  assert.doesNotMatch(header, /Max-Age/)
  const me = await (await get('/me', cookieOf(response))).json()
  assert.equal(me.email, 'profe@example.test')
  assert.equal('passwordHash' in me, false)
  assert.match((await login('profe@example.test', password, { remember: true })).headers.get('set-cookie')!, /Max-Age=604800/)
})

test('CP-001: las sesiones simultáneas son independientes y cerrar una la invalida', async () => {
  const [teacher, student] = [await session('profe@example.test'), await session('alumno@example.test')]
  assert.equal((await (await get('/me', teacher)).json()).email, 'profe@example.test')
  assert.equal((await (await get('/me', student)).json()).email, 'alumno@example.test')
  assert.equal((await fetch(base + '/auth/logout', { method: 'POST', headers: { cookie: teacher } })).status, 204)
  assert.equal((await get('/me', teacher)).status, 401)
  assert.equal((await get('/me', student)).status, 200)
})

test('CP-001: una sesión caducada no da acceso', async () => {
  const cookie = await session('admin@example.test')
  await db.sesion.updateMany({ where: { usuario: { email: 'admin@example.test' } }, data: { expiraAt: new Date(0) } })
  assert.equal((await get('/me', cookie)).status, 401)
})

test('CP-002: no revela qué dato es incorrecto', async () => {
  const [wrong, unknown] = [await login('profe@example.test', 'mala'), await login('nadie@example.test')]
  assert.equal(wrong.status, 401)
  assert.equal(unknown.status, 401)
  assert.equal(await wrong.text(), await unknown.text())
  assert.equal(wrong.headers.get('set-cookie'), null)
  for (const body of [{}, { email: 1, password: [] }]) {
    const bad = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    assert.equal(bad.status, 400)
  }
})

test('CP-003: una cuenta deshabilitada no obtiene ni conserva sesión', async () => {
  const count = await db.sesion.count()
  assert.equal((await login('baja@example.test')).status, 401)
  assert.equal(await db.sesion.count(), count)
  const cookie = await session('alumno@example.test')
  await db.usuario.update({ where: { email: 'alumno@example.test' }, data: { estado: 'deshabilitado' } })
  try {
    assert.equal((await get('/me', cookie)).status, 401)
  } finally {
    await db.usuario.update({ where: { email: 'alumno@example.test' }, data: { estado: 'habilitado' } })
  }
})

test('CP-004: un estudiante no usa operaciones docentes', async () => {
  const cookie = await session('alumno@example.test')
  const before = await db.actividad.findMany()
  assert.equal((await get(`/groups/${ownGroup}/activities`, cookie)).status, 403)
  assert.equal((await get('/groups', cookie)).status, 403)
  assert.deepEqual(await db.actividad.findMany(), before)
})

test('CP-005: el profesor ve solo su grupo', async () => {
  const cookie = await session('profe@example.test')
  assert.deepEqual((await (await get('/groups', cookie)).json()).map((g: { nombre: string }) => g.nombre), ['Robótica'])
  const activities = await (await get(`/groups/${ownGroup}/activities`, cookie)).json()
  assert.deepEqual(activities.map((a: { titulo: string }) => a.titulo), ['Actividad de Robótica'])
})

test('CP-006: el servidor deniega el acceso directo', async () => {
  const path = `/groups/${ownGroup}/activities`
  assert.equal((await get(path)).status, 401)
  assert.equal((await get(path, 'rk_session=' + 'a'.repeat(64))).status, 401)
  assert.equal((await get(path, await session('ajeno@example.test'))).status, 403)
  assert.equal((await get(path, await session('admin@example.test'))).status, 403)
})

test('RNF-001: contraseñas Argon2id y tokens sin guardar en claro', async () => {
  const user = await db.usuario.findUniqueOrThrow({ where: { email: 'profe@example.test' } })
  assert.match(user.passwordHash, /^\$argon2id\$/)
  const token = (await session('profe@example.test')).split('=')[1]
  assert.equal(await db.sesion.findUnique({ where: { tokenHash: token } }), null)
})

test('RNF-002: bloquea tras cinco fallos, sin afectar a otra cuenta', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await login('profe@example.test', 'mala')).status, 401)
  assert.equal((await login('profe@example.test')).status, 429)
  assert.equal((await login('alumno@example.test')).status, 200)
})

test('RNF-002: los fallos simultáneos no superan el límite', async () => {
  const statuses = (await Promise.all(Array.from({ length: 20 }, () => login('profe@example.test', 'mala')))).map(r => r.status)
  assert.ok(statuses.filter(s => s === 401).length <= 5, statuses.join())
  assert.ok(statuses.every(s => s === 401 || s === 429), statuses.join())
})
