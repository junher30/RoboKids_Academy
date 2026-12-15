import 'dotenv/config'
import { Database } from './database.js'
import { credentialFor } from './identity/passwords.js'
import { seedAcademicDemo, seedScheduleDemo } from './demo-academic.js'
import { seedKits } from './demo-kits.js'
import { seedDemo } from './demo.js'
import { seedMessagesDemo } from './demo-messages.js'
import { seedSchoolDemo } from './demo-school.js'

const password = process.env.SEED_PASSWORD
if (process.env.NODE_ENV === 'production') throw new Error('Las cuentas ficticias no se crean en producción.')
if (!password) throw new Error('Define SEED_PASSWORD para las cuentas ficticias.')

const db = new Database()
const credential = await credentialFor(password)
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
    update: { ...credential, estado },
    create: { nombre, email, ...credential, estado, roles: { create: { rol: { connect: { codigo } } } } },
  })
}
await seedKits(db)

for (const [nombre, email] of [['Robótica', 'docente@example.test'], ['Electrónica', 'otro@example.test']] as const) {
  if (await db.grupo.findFirst({ where: { nombre, profesor: { email } } })) continue
  await db.grupo.create({ data: { nombre, profesor: { connect: { email } } } })
}
const group = await db.grupo.findFirstOrThrow({ where: { nombre: 'Robótica', profesor: { email: 'docente@example.test' } } })
const student = await db.usuario.findUniqueOrThrow({ where: { email: 'estudiante@example.test' } })
const key = { grupoId: group.id, estudianteId: student.id }
await db.membresiaGrupo.upsert({ where: { grupoId_estudianteId: key }, update: {}, create: key })
const robot = await db.versionKit.findFirstOrThrow({ where: { numero: 1, kit: { codigo: 'robot-line' } } })
if (!(await db.asignacion.findFirst({ where: { grupoId: group.id, versionKitId: robot.id } }))) {
  await db.asignacion.create({
    data: {
      grupoId: group.id, versionKitId: robot.id,
      actividades: { create: { titulo: 'Reto de precisión en pista', instrucciones: 'Graba un video corto de tu robot en la pista y comparte el enlace.' } },
    },
  })
}
// Profesor y estudiante de demostración a mitad de año.
await seedDemo(db, credential)
// Plataforma escolar de demostración: curso, asignaturas, periodos y notas en la base.
await seedAcademicDemo(db, credential)
await seedScheduleDemo(db)
await seedMessagesDemo(db)
// Tareas, circulares, agenda, asistencia y elecciones.
await seedSchoolDemo(db)
await db.$disconnect()
console.log('Cuentas y contenido de ejemplo listos.')
