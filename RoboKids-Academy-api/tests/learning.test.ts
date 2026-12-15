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

before(async () => {
  app = await createApp()
  await app.listen(0, '127.0.0.1')
  base = await app.getUrl() + '/v1'
  db = app.get(Database)
  await db.intentoAcceso.deleteMany()
  const passwordHash = await hashPassword(password)
  for (const [who, codigo] of [['ana', 'estudiante'], ['beto', 'estudiante'], ['tutor', 'profesor']] as const) {
    const email = who + '@learning.test'
    ids[who] = (await db.usuario.create({ data: { nombre: who, email, passwordHash, roles: { create: { rol: { connect: { codigo } } } } } })).id
    const response = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
    cookies[who] = response.headers.get('set-cookie')!.split(';')[0]
  }
  const kit = (codigo: string, estado: 'borrador' | 'publicado') => db.kit.create({
    data: {
      codigo, titulo: codigo, descripcion: '-', categoria: '-', nivel: '-', imagen: '/kits/' + codigo + '.webp', guiaDocente: 'Guía',
      versiones: { create: {
        numero: 1, estado, objetivos: '-', armado: { pasos: [{}, {}] },
        etapas: { create: [{ orden: 2, tipo: 'b', titulo: 'B', contenido: 'b' }, { orden: 1, tipo: 'a', titulo: 'A', contenido: 'a' }] },
      } },
    },
    include: { versiones: { include: { etapas: true } } },
  })
  const [open, draft] = [(await kit('abierto', 'publicado')).versiones[0], (await kit('borrador', 'borrador')).versiones[0]]
  Object.assign(ids, { open: open.id, draft: draft.id, stage: open.etapas[0].id, draftStage: draft.etapas[0].id })
  const group = await db.grupo.create({ data: { nombre: 'G', profesorId: ids.tutor, miembros: { create: [{ estudianteId: ids.ana }, { estudianteId: ids.beto }] } } })
  const activity = async (titulo: string, estudianteId?: string) => (await db.asignacion.create({
    data: { grupoId: group.id, versionKitId: open.id, estudianteId, actividades: { create: { titulo, instrucciones: '-' } } }, include: { actividades: true },
  })).actividades[0].id
  ids.shared = await activity('Común')
  ids.onlyBeto = await activity('De Beto', ids.beto)
})
after(() => app.close())

test('CP-013, CP-014: el catálogo muestra publicados y oculta borradores', async () => {
  const { status, data } = await call('ana', 'GET', '/kits')
  assert.equal(status, 200)
  assert.deepEqual(data.map((k: { codigo: string }) => k.codigo), ['abierto'])
  assert.equal((await call('ana', 'GET', '/kits/versions/' + ids.draft)).status, 404)
  assert.equal((await call('nadie', 'GET', '/kits')).status, 401)
})

test('CP-016, CP-017: las etapas llegan en orden e identificadas', async () => {
  const { data } = await call('ana', 'GET', '/kits/versions/' + ids.open)
  assert.deepEqual(data.etapas.map((e: { titulo: string }) => e.titulo), ['A', 'B'])
  assert.ok(data.etapas.every((e: { id: string; contenido: string }) => e.id && e.contenido))
  assert.equal(data.imagen, '/kits/abierto.webp')
  assert.equal(data.guiaDocente, null)
  assert.equal((await call('ana', 'GET', '/kits')).data[0].guiaDocente, null)
  assert.equal((await call('tutor', 'GET', '/kits/versions/' + ids.open)).data.guiaDocente, 'Guía')
})

test('CP-048, CP-049: el avance de etapa es propio, repetible y reversible', async () => {
  const path = `/kits/stages/${ids.stage}/progress`
  for (let i = 0; i < 2; i++) assert.equal((await call('ana', 'PUT', path, { completada: true })).status, 204)
  assert.equal((await call('ana', 'GET', '/kits')).data[0].completadas, 1)
  assert.equal((await call('beto', 'GET', '/kits')).data[0].completadas, 0)
  assert.equal((await call('ana', 'PUT', path, { completada: false })).status, 204)
  assert.equal((await call('ana', 'GET', '/kits')).data[0].completadas, 0)
  assert.equal((await call('ana', 'PUT', `/kits/stages/${ids.draftStage}/progress`, { completada: true })).status, 404)
  assert.equal((await call('tutor', 'PUT', path, { completada: true })).status, 403)
})

test('CP-046, CP-047: el armado conserva el avance y rechaza valores imposibles', async () => {
  const path = `/kits/versions/${ids.open}/assembly`
  assert.equal((await call('ana', 'PUT', path, { pasos: 2 })).status, 204)
  assert.equal((await call('ana', 'GET', '/kits/versions/' + ids.open)).data.pasosArmados, 2)
  assert.equal((await call('beto', 'GET', '/kits/versions/' + ids.open)).data.pasosArmados, 0)
  for (const pasos of [3, -1, 1.5, '1']) assert.equal((await call('ana', 'PUT', path, { pasos })).status, 400)
})

test('CP-023 a CP-025: entrega de enlaces', async () => {
  const path = `/activities/${ids.shared}/submissions`
  for (const enlace of ['javascript:alert(1)', 'x', 5]) assert.equal((await call('ana', 'POST', path, { enlace })).status, 400)
  const enlace = 'https://example.test/robot'
  const statuses = (await Promise.all(Array.from({ length: 5 }, () => call('ana', 'POST', path, { enlace })))).map(r => r.status)
  assert.deepEqual(statuses, [200, 200, 200, 200, 200])
  assert.equal(await db.entrega.count({ where: { actividadId: ids.shared } }), 1)
  assert.equal((await call('ana', 'POST', path, { enlace: enlace + '2' })).status, 409)
  assert.equal((await call('ana', 'POST', `/activities/${ids.onlyBeto}/submissions`, { enlace })).status, 403)
  const titles = async (who: string) => (await call(who, 'GET', '/learning')).data.flatMap((a: { actividades: { titulo: string; entrega: unknown }[] }) => a.actividades)
  assert.deepEqual((await titles('ana')).map((a: { titulo: string }) => a.titulo), ['Común'])
  assert.equal((await titles('beto')).length, 2)
  assert.ok((await titles('beto')).every((a: { entrega: unknown }) => a.entrega === null))
})

test('CP-041 a CP-043: proyectos propios y versionados', async () => {
  assert.equal((await call('ana', 'POST', '/projects', { titulo: ' ', tipo: 'bloques' })).status, 400)
  assert.equal((await call('tutor', 'POST', '/projects', { titulo: 'x', tipo: 'bloques' })).status, 403)
  const { data: project } = await call('ana', 'POST', '/projects', { titulo: 'Mi robot', tipo: 'bloques' })
  const path = '/projects/' + project.id
  const save = (contenido: unknown, expectedVersion: unknown, who = 'ana') => call(who, 'PUT', path + '/versions', { contenido, expectedVersion })
  assert.deepEqual((await save({ reto: 'uno' }, 0)).data, { version: 1 })
  assert.equal((await save({ reto: 'viejo' }, 0)).status, 409)
  const results = (await Promise.all([save({ n: 1 }, 1), save({ n: 2 }, 1)])).map(r => r.status).sort()
  assert.deepEqual(results, [200, 409])
  assert.equal((await call('ana', 'GET', path)).data.version, 2)
  assert.equal((await save([], 2)).status, 400)
  assert.equal((await call('beto', 'GET', path)).status, 404)
  assert.equal((await save({}, 2, 'beto')).status, 404)
  assert.deepEqual((await call('beto', 'GET', '/projects')).data, [])
})

test('Python conserva el texto y exige código fuente en cada versión', async () => {
  const project = await call('ana', 'POST', '/projects', { titulo: 'Primer programa', tipo: 'python' })
  assert.equal(project.status, 201)
  const path = '/projects/' + project.data.id
  const codigo = 'for paso in range(3):\n    print(paso)\n'
  assert.equal((await call('ana', 'PUT', path + '/versions', { expectedVersion: 0, contenido: {} })).status, 400)
  assert.equal((await call('ana', 'PUT', path + '/versions', { expectedVersion: 0, contenido: { codigo } })).status, 200)
  assert.deepEqual((await call('ana', 'GET', path)).data.contenido, { codigo })
})

test('Taller 3D: el modelo se guarda como proyecto y se rechazan piezas imposibles', async () => {
  const project = await call('ana', 'POST', '/projects', { titulo: 'Mi castillo', tipo: 'modelo3d' })
  assert.equal(project.status, 201)
  const path = '/projects/' + project.data.id + '/versions'
  const pieza = { id: 'a1', forma: 'caja', posicion: [0, 10, 0], rotacion: [0, 45, 0], tamano: [20, 20, 20], color: '#E53935', grupo: 'g1' }
  for (const piezas of [[{ ...pieza, forma: 'dragon' }], [{ ...pieza, tamano: [0, 20, 20] }], [{ ...pieza, color: 'rojo' }], [{ ...pieza, posicion: [999, 0, 0] }], 'nada']) {
    assert.equal((await call('ana', 'PUT', path, { expectedVersion: 0, contenido: { piezas } })).status, 400)
  }
  const contenido = { piezas: [pieza, { ...pieza, id: 'a2', forma: 'cono', grupo: 'g1' }] }
  assert.equal((await call('ana', 'PUT', path, { expectedVersion: 0, contenido })).status, 200)
  assert.deepEqual((await call('ana', 'GET', '/projects/' + project.data.id)).data.contenido, contenido)
})
