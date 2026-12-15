import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { createApp } from '../src/app.js'
import { Database } from '../src/database.js'
import { friendlyPassword } from '../src/identity/access-id.js'
import { hashPassword } from '../src/identity/passwords.js'

const password = 'solo-para-pruebas'
let app: Awaited<ReturnType<typeof createApp>>
let db: Database
let base: string, admin: string, sup: string
const ids: Record<string, string> = {}

const login = (email: string, pass: string) => fetch(base + '/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pass }),
})
const session = async (email: string, pass = password) => (await login(email, pass)).headers.get('set-cookie')!.split(';')[0]!
async function call(method: string, path: string, cookie: string, body?: unknown) {
  const r = await fetch(base + path, { method, headers: { cookie, 'Content-Type': 'application/json' }, ...(body !== undefined && { body: JSON.stringify(body) }) })
  return { status: r.status, data: await r.json().catch(() => null) }
}
const importar = (filas: unknown[], confirmar = false, cookie = admin) => call('POST', '/admin/import/students', cookie, { filas, confirmar })
const fila = (codigo: string, nombre: string, curso = '3.° A', correo = '') => ({ codigo, nombre, curso, correo })

before(async () => {
  app = await createApp()
  await app.listen(0, '127.0.0.1')
  base = await app.getUrl() + '/v1'
  db = app.get(Database)
  const passwordHash = await hashPassword(password)
  for (const [email, codigo] of [['super@example.test', 'superadministrador'], ['admin@example.test', 'administrador'], ['profe@example.test', 'profesor']] as const) {
    ids[email] = (await db.usuario.create({ data: { nombre: email, email, passwordHash, roles: { create: { rol: { connect: { codigo } } } } } })).id
  }
  sup = await session('super@example.test'); admin = await session('admin@example.test')
  for (const nombre of ['3.° A', '4.° A']) ids[nombre] = (await db.curso.create({ data: { nombre } })).id
})
after(() => app.close())
beforeEach(() => db.intentoAcceso.deleteMany())

test('la revisión no guarda nada y señala cada error', async () => {
  const { status, data } = await importar([
    fila('a-1', 'Ana Díaz', '3a'), fila('A-1', 'Otra'), fila('b 2', 'Beto'), fila('c-3', ''), fila('d-4', 'Dora', '9.° Z'), fila('e-5', 'Eva', '3.° A', 'no-es-correo'), fila('f-6', 'Fabio', '3.° A', 'profe@example.test'),
  ])
  assert.equal(status, 200)
  assert.deepEqual([data.nuevas, data.errores, data.fichas], [1, 6, null])
  assert.equal(data.filas[0].curso, '3.° A')
  assert.equal(await db.usuario.count(), 3)
})

test('con un error no se crea ninguna cuenta', async () => {
  assert.equal((await importar([fila('A-1', 'Ana Díaz'), fila('D-4', 'Dora', '9.° Z')], true)).status, 400)
  assert.equal(await db.usuario.count(), 3)
})

test('crea cuentas, matrícula y claves distintas; se entra con el código en cualquier forma', async () => {
  const { data } = await importar([fila('A-1', 'Ana Díaz'), fila('S-2', 'Sofía Ruiz', '4.° A', 'sofia@example.test')], true)
  assert.equal(data.fichas.length, 2)
  const [ana, sofia] = data.fichas
  assert.notEqual(ana.clave, sofia.clave)
  assert.equal((await login(' a-1 ', ana.clave)).status, 200)
  assert.equal((await login('s-2', sofia.clave)).status, 200)
  assert.equal((await login('Sofia@example.test', sofia.clave)).status, 200)
  assert.equal((await login('a-1', sofia.clave)).status, 401)
  const guardada = await db.usuario.findUniqueOrThrow({ where: { codigo: 'A-1' }, include: { matricula: true } })
  assert.equal(guardada.matricula?.cursoId, ids['3.° A'])
  assert.match(guardada.passwordHash, /^\$argon2id\$/)
  const evento = await db.eventoAuditoria.findFirstOrThrow({ where: { accion: 'importar-estudiantes' } })
  assert.equal(evento.detalle, '2')
})

test('volver a subir la lista solo agrega a los nuevos', async () => {
  const lista = [fila('A-1', 'Ana Diaz'), fila('N-9', 'Nico Paz')]
  const { data } = await importar(lista, true)
  assert.deepEqual([data.nuevas, data.existentes, data.fichas.length], [1, 1, 1])
  assert.equal((await importar(lista, true)).status, 400)
  assert.equal((await importar([fila('A-1', 'Otra persona')])).data.errores, 1)
})

test('solo la administración importa y solo la superadministración reimprime', async () => {
  assert.equal((await importar([fila('Z-1', 'Zoe')], true, await session('profe@example.test'))).status, 403)
  assert.equal((await call('POST', '/admin/import/slips', admin, { cursoId: ids['3.° A'] })).status, 403)
  const { status, data } = await call('POST', '/admin/import/slips', sup, { cursoId: ids['3.° A'] })
  assert.equal(status, 200)
  assert.deepEqual(data.map((f: { acceso: string }) => f.acceso), ['A-1', 'N-9'])
  assert.equal((await login('a-1', data[0].clave)).status, 200)
  assert.equal(await db.eventoAuditoria.count({ where: { accion: 'imprimir-fichas' } }), 1)
})

test('correo y código comparten el límite de intentos', async () => {
  for (const acceso of ['s-2', 'sofia@example.test', 'S-2', 'sofia@example.test', 's-2']) assert.equal((await login(acceso, 'mala')).status, 401)
  assert.equal((await login('sofia@example.test', 'mala')).status, 429)
})

test('busca sin tildes, por código y por páginas', async () => {
  const uno = (await call('GET', '/admin/users?q=sofia%20ruiz', admin)).data
  assert.deepEqual([uno.total, uno.usuarios[0].codigo], [1, 'S-2'])
  assert.equal((await call('GET', '/admin/users?q=n-9', admin)).data.usuarios[0].nombre, 'Nico Paz')
  const pagina = (await call('GET', '/admin/users?porPagina=2&pagina=2', admin)).data
  assert.deepEqual([pagina.total, pagina.paginas, pagina.usuarios.length], [6, 3, 2])
  assert.equal((await call('GET', '/admin/users/summary', admin)).data.estudiantes, 3)
  assert.equal((await call('GET', '/messages/contacts?q=sofia', admin)).data.total, 1)
})

test('mueve un curso completo y lo deja en el historial', async () => {
  const de = await db.matricula.findMany({ where: { cursoId: ids['3.° A'] } })
  const estudiantes = de.map(m => m.estudianteId)
  assert.equal((await call('POST', '/academic/admin/enrollments/move', await session('profe@example.test'), { estudiantes, cursoId: ids['4.° A'] })).status, 403)
  assert.equal((await call('POST', '/academic/admin/enrollments/move', admin, { estudiantes: [...estudiantes, ids['profe@example.test']], cursoId: ids['4.° A'] })).status, 404)
  assert.equal((await call('POST', '/academic/admin/enrollments/move', admin, { estudiantes, cursoId: ids['4.° A'] })).data.movidos, 2)
  assert.equal(await db.matricula.count({ where: { cursoId: ids['4.° A'] } }), 3)
  await call('POST', '/academic/admin/enrollments/move', admin, { estudiantes, cursoId: null })
  assert.equal(await db.matricula.count(), 1)
})

test('crear a mano: el estudiante puede no tener correo; los demás no', async () => {
  const nueva = await call('POST', '/admin/users', admin, { nombre: 'Mía', codigo: 'm-7', email: '', rol: 'estudiante' })
  assert.equal(nueva.status, 201)
  assert.match(nueva.data.claveTemporal, /^[a-z]+-[a-z]+-\d{3}$/)
  assert.equal((await call('POST', '/admin/users', admin, { nombre: 'Docente', codigo: 'p-7', email: '', rol: 'profesor' })).status, 400)
  assert.equal((await call('POST', '/admin/users', admin, { nombre: 'Repetida', codigo: 'M-7', email: '', rol: 'estudiante' })).status, 409)
})

test('las claves son variadas y cumplen el mínimo', () => {
  const claves = Array.from({ length: 2000 }, friendlyPassword)
  assert.ok(claves.every(c => c.length >= 10 && /^[a-z]+-[a-z]+-\d{3}$/.test(c)))
  assert.ok(new Set(claves).size > 1990)
})
