import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { Database } from './database.js'
import { hashPassword } from './identity/passwords.js'
import { seedAcademicDemo } from './demo-academic.js'
import { seedDemo } from './demo.js'
import { seedMessagesDemo } from './demo-messages.js'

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
  ['Superadministración de prueba', 'superadmin@example.test', 'superadministrador', 'habilitado'],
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
  imagen?: string; guiaDocente?: string
  etapas: { tipo: string; titulo: string; contenido: string; video?: string; imagen?: string }[]
  materiales: { nombre: string; cantidad: number; funcion: string; seguridad?: string; imagen?: string }[]
}
// Kits de ejemplo anteriores: se retiran del catálogo, sin borrar lo que ya se hizo con ellos.
await db.versionKit.updateMany({ where: { kit: { codigo: { in: ['robot-explorador', 'componentes', 'circuito'] } } }, data: { estado: 'borrador' } })

// Proyectos de aula de Kids Academic. Una versión publicada no cambia, así que un kit existente se conserva.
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
const robot = await db.versionKit.findFirstOrThrow({ where: { numero: 1, kit: { codigo: 'robot-race' } } })
if (!(await db.asignacion.findFirst({ where: { grupoId: group.id, versionKitId: robot.id } }))) {
  await db.asignacion.create({
    data: {
      grupoId: group.id, versionKitId: robot.id,
      actividades: { create: { titulo: 'La gran carrera', instrucciones: 'Graba un video corto de tu robot en la carrera y comparte el enlace.' } },
    },
  })
}
// Horario de ejemplo del grupo, solo si aún no tiene uno.
await db.grupo.updateMany({ where: { id: group.id, horario: null }, data: { horario: JSON.stringify([
  { dia: 'lunes', inicio: '08:00', fin: '09:30', lugar: 'Laboratorio de robótica' },
  { dia: 'miércoles', inicio: '10:00', fin: '11:30', lugar: 'Laboratorio de robótica' },
  { dia: 'viernes', inicio: '14:00', fin: '15:00', lugar: 'Sala de sistemas' },
]) } })
// Profesor y estudiante de demostración a mitad de año.
await seedDemo(db, passwordHash)
// Plataforma escolar de demostración: curso, asignaturas, periodos y notas en la base.
await seedAcademicDemo(db, passwordHash)
await seedMessagesDemo(db)
await db.$disconnect()
console.log('Cuentas y contenido de ejemplo listos.')
