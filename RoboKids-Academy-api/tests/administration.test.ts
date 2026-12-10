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

before(async () => {
  app = await createApp()
  await app.listen(0, '127.0.0.1')
  base = await app.getUrl() + '/v1'
  db = app.get(Database)
  const passwordHash = await hashPassword(password)
  for (const [email, codigo] of [
    ['super@example.test', 'superadministrador'], ['admin@example.test', 'administrador'], ['admin2@example.test', 'administrador'],
    ['profe@example.test', 'profesor'], ['alumno@example.test', 'estudiante'],
  ] as const) {
    ids[email] = (await db.usuario.create({ data: { nombre: email, email, passwordHash, roles: { create: { rol: { connect: { codigo } } } } } })).id
  }
})
after(() => app.close())
beforeEach(() => db.intentoAcceso.deleteMany())

const cookieOf = (response: Response) => response.headers.get('set-cookie')!.split(';')[0]!
const session = async (email: string, pass = password) => cookieOf(await fetch(base + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pass }),
}))
const call = (method: string, path: string, cookie: string, body?: unknown) => fetch(base + path, {
  method, headers: { cookie, 'Content-Type': 'application/json' }, ...(body !== undefined && { body: JSON.stringify(body) }),
})

test('Solo administración ve las cuentas', async () => {
  assert.equal((await call('GET', '/admin/users', await session('profe@example.test'))).status, 403)
  const users = await (await call('GET', '/admin/users?rol=estudiante', await session('admin@example.test'))).json()
  assert.deepEqual(users.map((u: { email: string }) => u.email), ['alumno@example.test'])
  assert.equal(users[0].gestionable, true)
})

test('El administrador gestiona docentes y estudiantes, no a otros administradores', async () => {
  const admin = await session('admin@example.test')
  assert.equal((await call('POST', `/admin/users/${ids['admin2@example.test']}/silence`, admin, { silenciado: true })).status, 403)
  assert.equal((await call('POST', `/admin/users/${ids['super@example.test']}/status`, admin, { estado: 'deshabilitado' })).status, 403)
  assert.equal((await call('POST', `/admin/users/${ids['admin@example.test']}/silence`, admin, { silenciado: true })).status, 403)
  const catalog = await (await call('GET', '/admin/catalog', admin)).json()
  assert.deepEqual(catalog.roles.map((r: { codigo: string }) => r.codigo), ['estudiante', 'profesor'])
  // El superadministrador sí gestiona a los administrativos.
  const superadmin = await session('super@example.test')
  const silenced = await call('POST', `/admin/users/${ids['admin2@example.test']}/silence`, superadmin, { silenciado: true })
  assert.equal(silenced.status, 200)
  assert.equal((await silenced.json()).silenciado, true)
  await call('POST', `/admin/users/${ids['admin2@example.test']}/silence`, superadmin, { silenciado: false })
})

test('Silenciar deja entrar; suspender cierra la sesión y no deja entrar', async () => {
  const admin = await session('admin@example.test')
  const student = await session('alumno@example.test')
  await call('POST', `/admin/users/${ids['alumno@example.test']}/silence`, admin, { silenciado: true })
  assert.equal((await (await call('GET', '/me', student)).json()).silenciado, true)
  const suspended = await call('POST', `/admin/users/${ids['alumno@example.test']}/status`, admin, { estado: 'deshabilitado' })
  assert.equal((await suspended.json()).estado, 'deshabilitado')
  assert.equal((await call('GET', '/me', student)).status, 401)
  const again = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'alumno@example.test', password }) })
  assert.equal(again.status, 401)
  await call('POST', `/admin/users/${ids['alumno@example.test']}/status`, admin, { estado: 'habilitado' })
  await call('POST', `/admin/users/${ids['alumno@example.test']}/silence`, admin, { silenciado: false })
  assert.equal((await call('GET', '/me', await session('alumno@example.test'))).status, 200)
})

test('Un permiso otorgado se suma al rol; los administrativos solo los da el superadministrador', async () => {
  const admin = await session('admin@example.test')
  assert.equal((await call('PUT', `/admin/users/${ids['profe@example.test']}/permissions/usuarios.ver`, admin)).status, 400)
  const granted = await call('PUT', `/admin/users/${ids['alumno@example.test']}/permissions/horarios.proponer`, admin)
  assert.equal(granted.status, 200)
  assert.deepEqual((await granted.json()).permisosDirectos.map((p: { codigo: string }) => p.codigo), ['horarios.proponer'])
  assert.ok((await (await call('GET', '/me', await session('alumno@example.test'))).json()).permisos.includes('horarios.proponer'))
  await call('DELETE', `/admin/users/${ids['alumno@example.test']}/permissions/horarios.proponer`, admin)
  assert.ok(!(await (await call('GET', '/me', await session('alumno@example.test'))).json()).permisos.includes('horarios.proponer'))
  const superadmin = await session('super@example.test')
  assert.equal((await call('PUT', `/admin/users/${ids['admin2@example.test']}/permissions/historial.ver`, superadmin)).status, 200)
})

test('Crear una cuenta da una clave temporal que funciona; el correo no se repite', async () => {
  const admin = await session('admin@example.test')
  assert.equal((await call('POST', '/admin/users', admin, { nombre: 'Nueva', email: 'x@example.test', rol: 'administrador' })).status, 400)
  const created = await call('POST', '/admin/users', admin, { nombre: 'Nueva docente', email: ' Nueva@Example.test ', rol: 'profesor' })
  assert.equal(created.status, 201)
  const { usuario, claveTemporal } = await created.json()
  assert.equal(usuario.email, 'nueva@example.test')
  assert.equal((await call('GET', '/me', await session('nueva@example.test', claveTemporal))).status, 200)
  assert.equal((await call('POST', '/admin/users', admin, { nombre: 'Otra', email: 'nueva@example.test', rol: 'estudiante' })).status, 409)
  const edited = await call('PATCH', `/admin/users/${usuario.id}`, admin, { nombre: 'Nueva docente', email: 'nueva@example.test', rol: 'estudiante' })
  assert.deepEqual((await edited.json()).roles, ['estudiante'])
})

test('Cambiar la propia clave exige la actual y cierra las otras sesiones', async () => {
  const one = await session('profe@example.test')
  const two = await session('profe@example.test')
  assert.equal((await call('POST', '/me/password', one, { actual: 'mala', nueva: 'una-clave-nueva' })).status, 400)
  assert.equal((await call('POST', '/me/password', one, { actual: password, nueva: 'corta' })).status, 400)
  assert.equal((await call('POST', '/me/password', one, { actual: password, nueva: 'una-clave-nueva' })).status, 204)
  assert.equal((await call('GET', '/me', one)).status, 200)
  assert.equal((await call('GET', '/me', two)).status, 401)
  await call('POST', '/me/password', one, { actual: 'una-clave-nueva', nueva: password })
})

test('El historial de notas registra cada cambio y solo lo ve el superadministrador', async () => {
  const group = await db.grupo.create({ data: { nombre: 'Robótica', profesorId: ids['profe@example.test']!,
    asignaciones: { create: { actividades: { create: { titulo: 'Robot seguidor', instrucciones: '-' } } } } }, include: { asignaciones: { include: { actividades: true } } } })
  const entrega = await db.entrega.create({ data: { actividadId: group.asignaciones[0]!.actividades[0]!.id, estudianteId: ids['alumno@example.test']!, enlace: 'https://example.test/a' } })
  const evaluacion = await db.evaluacion.create({ data: { entregaId: entrega.id, profesorId: ids['profe@example.test']!, retroalimentacion: 'Bien', validada: true, nota: 3.5 } })
  await db.evaluacion.update({ where: { id: evaluacion.id }, data: { nota: 4.2 } })
  await db.evaluacion.update({ where: { id: evaluacion.id }, data: { retroalimentacion: 'Muy bien' } })
  assert.equal((await call('GET', '/admin/history/grades', await session('admin@example.test'))).status, 403)
  const rows = await (await call('GET', '/admin/history/grades?q=seguidor', await session('super@example.test'))).json()
  assert.deepEqual(rows.map((r: { notaAnterior: number | null; nota: number }) => [r.notaAnterior, r.nota]), [[3.5, 4.2], [null, 3.5]])
  const events = await (await call('GET', '/admin/history/events', await session('super@example.test'))).json()
  assert.ok(events.some((e: { accion: string; afectado: string }) => e.accion === 'suspender' && e.afectado === 'alumno@example.test'))
})
