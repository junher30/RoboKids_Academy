import 'dotenv/config'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { Database } from '../src/database.js'
import { seedKits } from '../src/demo-kits.js'

const db = new Database()
after(() => db.$disconnect())
type Kit = { codigo: string; imagen: string; etapas: { imagen?: string; video?: string }[]; materiales: { imagen?: string }[]; armado: { pasos: { id: string; partes: { tamano: number[]; posicion: number[]; rotacion: number[] }[] }[] } }
const content: Kit[] = JSON.parse(readFileSync(new URL('../../content/kits.json', import.meta.url), 'utf8'))

test('los cinco proyectos tienen imágenes que existen, videos de YouTube y piezas 3D válidas', () => {
  assert.deepEqual(content.map(k => k.codigo).sort(), ['ant-bot', 'crocodrile-bot-v3', 'fan', 'pinta-bot', 'robot-line'])
  for (const k of content) {
    for (const image of [k.imagen, ...k.etapas.map(e => e.imagen), ...k.materiales.map(m => m.imagen)]) {
      if (image) assert.ok(existsSync(new URL('../../../RoboKids-Academy-web/public' + image, import.meta.url)), image)
    }
    for (const { video } of k.etapas) if (video) assert.match(video, /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/)
    assert.equal(new Set(k.armado.pasos.map(p => p.id)).size, k.armado.pasos.length)
    for (const part of k.armado.pasos.flatMap(p => p.partes)) assert.ok(part.tamano.every(n => n > 0) && part.posicion.length === 3 && part.rotacion.length === 3)
  }
})

test('los kits anteriores se retiran sin perder entregas, notas ni el trabajo de otros docentes', async () => {
  const person = (nombre: string, email: string) => db.usuario.create({ data: { nombre, email, passwordHash: '-', estado: 'habilitado' } })
  const [demo, real, ana] = [await person('Demo', 'profesor.demo@example.test'), await person('Real', 'real@example.test'), await person('Ana', 'ana@example.test')]
  const old = (codigo: string) => db.versionKit.create({ data: { numero: 1, estado: 'publicado', objetivos: '-', kit: { create: { codigo, titulo: codigo, descripcion: '-', categoria: '-', nivel: '-' } }, etapas: { create: { orden: 1, tipo: 'arte', titulo: '-', contenido: '-' } } }, include: { etapas: true } })
  const [compactor, race] = [await old('compactor'), await old('robot-race')]
  const work = (profesorId: string, versionKitId: string, titulo: string) => db.actividad.create({ data: { titulo, instrucciones: '-', asignacion: { create: { versionKit: { connect: { id: versionKitId } }, grupo: { create: { nombre: titulo, profesorId } } } } } })
  const demoWork = await work(demo.id, compactor.id, 'Presento mi compactador')
  const realWork = await work(real.id, race.id, 'Carrera de vibración')
  await db.entrega.create({ data: { actividadId: demoWork.id, estudianteId: ana.id, enlace: 'https://example.test', evaluacion: { create: { profesorId: demo.id, nota: 4.5, validada: true, retroalimentacion: '-' } } } })
  await db.progresoEtapa.create({ data: { estudianteId: ana.id, etapaId: compactor.etapas[0]!.id } })

  await seedKits(db)
  await seedKits(db) // Repetirlo no cambia nada.

  const moved = await db.actividad.findUniqueOrThrow({ where: { id: demoWork.id }, include: { asignacion: { include: { versionKit: { include: { kit: true } } } }, entregas: { include: { evaluacion: true } } } })
  assert.equal(moved.titulo, 'Presento mi FAN')
  assert.equal(moved.asignacion.versionKit?.kit.codigo, 'fan')
  assert.equal(Number(moved.entregas[0]!.evaluacion!.nota), 4.5)
  assert.equal(await db.kit.findUnique({ where: { codigo: 'compactor' } }), null)
  // El kit que usa otro docente sale del catálogo, pero su actividad sigue igual.
  assert.equal((await db.versionKit.findUniqueOrThrow({ where: { id: race.id } })).estado, 'borrador')
  assert.equal((await db.actividad.findUniqueOrThrow({ where: { id: realWork.id } })).titulo, 'Carrera de vibración')
  assert.equal(await db.versionKit.count({ where: { estado: 'publicado' } }), 5)
})
