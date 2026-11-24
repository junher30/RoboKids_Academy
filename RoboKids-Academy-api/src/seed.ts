import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { Database } from './database.js'
import { hashPassword } from './identity/passwords.js'

const password = process.env.SEED_PASSWORD
if (process.env.NODE_ENV === 'production') throw new Error('Las cuentas ficticias no se crean en producción.')
if (!password) throw new Error('Define SEED_PASSWORD para las cuentas ficticias.')

const db = new Database()
const passwordHash = await hashPassword(password)
const accounts = [
  ['Docente de prueba', 'docente@example.test', 'profesor', 'habilitado'],
  ['Otro docente', 'otro@example.test', 'profesor', 'habilitado'],
  ['Estudiante de prueba', 'estudiante@example.test', 'estudiante', 'habilitado'],
  ['Administración de prueba', 'admin@example.test', 'administrador', 'habilitado'],
  ['Cuenta deshabilitada', 'deshabilitada@example.test', 'estudiante', 'deshabilitado'],
] as const

for (const [nombre, email, codigo, estado] of accounts) {
  await db.usuario.upsert({
    where: { email },
    update: { passwordHash, estado },
    create: { nombre, email, passwordHash, estado, roles: { create: { rol: { connect: { codigo } } } } },
  })
}
type KitContent = {
  codigo: string; titulo: string; descripcion: string; categoria: string; nivel: string; objetivos: string; armado?: object
  etapas: { tipo: string; titulo: string; contenido: string }[]
  materiales: { nombre: string; cantidad: number; funcion: string; seguridad?: string }[]
}
// Contenido de ejemplo. Una versión publicada no cambia, así que un kit existente se conserva.
const kits: KitContent[] = JSON.parse(readFileSync(new URL('../../content/kits.json', import.meta.url), 'utf8'))
for (const { etapas, materiales, objetivos, armado, ...kit } of kits) {
  if (await db.kit.findUnique({ where: { codigo: kit.codigo } })) continue
  await db.kit.create({
    data: {
      ...kit,
      versiones: {
        create: {
          numero: 1, estado: 'publicado', objetivos, armado,
          etapas: { create: etapas.map((etapa, i) => ({ ...etapa, orden: i + 1 })) },
          materiales: { create: materiales },
        },
      },
    },
  })
}

for (const [nombre, email] of [['Robótica', 'docente@example.test'], ['Electrónica', 'otro@example.test']] as const) {
  if (await db.grupo.findFirst({ where: { nombre, profesor: { email } } })) continue
  await db.grupo.create({ data: { nombre, profesor: { connect: { email } } } })
}
const group = await db.grupo.findFirstOrThrow({ where: { nombre: 'Robótica', profesor: { email: 'docente@example.test' } } })
const student = await db.usuario.findUniqueOrThrow({ where: { email: 'estudiante@example.test' } })
const key = { grupoId: group.id, estudianteId: student.id }
await db.membresiaGrupo.upsert({ where: { grupoId_estudianteId: key }, update: {}, create: key })
const robot = await db.versionKit.findFirstOrThrow({ where: { numero: 1, kit: { codigo: 'robot-explorador' } } })
if (!(await db.asignacion.findFirst({ where: { grupoId: group.id, versionKitId: robot.id } }))) {
  await db.asignacion.create({
    data: {
      grupoId: group.id, versionKitId: robot.id,
      actividades: { create: { titulo: 'Presenta tu robot', instrucciones: 'Graba o fotografía tu robot armado y comparte el enlace.' } },
    },
  })
}
await db.$disconnect()
console.log('Cuentas y contenido de ejemplo listos.')
