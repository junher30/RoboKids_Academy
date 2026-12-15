// Prepara el sitio de demostración para ventas: una cuenta por rol en un colegio ficticio, en segundo periodo.
// Uso: npm run venta                  crea los datos si la base está vacía; si ya existen, solo repone las cuatro claves.
//      npm run venta -- --reiniciar   borra lo que hicieron los visitantes y vuelve a empezar, con fechas de hoy.
// Las claves llegan por variables de entorno (npm run venta:claves las genera); nunca se imprimen.
import 'dotenv/config'
import { Database } from './database.js'
import { seedAcademicDemo, seedScheduleDemo } from './demo-academic.js'
import { salesDemo } from './demo-dates.js'
import { seedKits } from './demo-kits.js'
import { seedMessagesDemo } from './demo-messages.js'
import { seedSchoolDemo } from './demo-school.js'
import { demoStudent, demoTeacher, seedDemo } from './demo.js'
import { friendlyPassword } from './identity/access-id.js'
import { credentialFor } from './identity/passwords.js'

const accounts = [
  ['Elena Duarte', 'admin@example.test', 'administrador', 'CLAVE_ADMINISTRADOR'],
  ['Ricardo Salazar', 'superadmin@example.test', 'superadministrador', 'CLAVE_SUPERADMINISTRADOR'],
  ['Carlos Ramírez', demoTeacher, 'profesor', 'CLAVE_PROFESOR'],
  ['Sofía Herrera', demoStudent, 'estudiante', 'CLAVE_ESTUDIANTE'],
] as const

if (!salesDemo) throw new Error('Esta base no es la de ventas. Define MODO_DEMO=venta solo en el sitio de demostración.')
const claves = accounts.map(([, , , variable]) => process.env[variable] ?? '')
if (claves.some(c => c.length < 10) || new Set(claves).size !== claves.length) {
  throw new Error(`Define cuatro claves distintas de al menos 10 caracteres: ${accounts.map(a => a[3]).join(', ')}.`)
}

const db = new Database()
try {
  const total = await db.usuario.count()
  // La marca distingue esta base de una real o de desarrollo: nunca se borra ni se altera otra.
  const marcas = (await db.eventoAuditoria.findMany({ where: { entidad: 'demo-venta' }, select: { accion: true } })).map(m => m.accion)
  if (total && !marcas.length) throw new Error('La base tiene cuentas que no son de la demostración de ventas. No se cambió nada.')

  // Si la preparación anterior quedó a medias, también se empieza de nuevo.
  const crear = !marcas.includes('terminar') || process.argv.includes('--reiniciar')
  if (total && crear) {
    // Se conservan los roles y permisos, que vienen de las migraciones.
    const tablas = await db.$queryRaw<{ tablename: string }[]>`
      SELECT tablename::text FROM pg_tables WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'rol', 'permiso', 'rol_permiso')`
    await db.$executeRawUnsafe(`TRUNCATE ${tablas.map(t => `"${t.tablename}"`).join(', ')}`)
  }

  const ids: Record<string, string> = {}
  for (const [i, [nombre, email, codigo]] of accounts.entries()) {
    const credential = await credentialFor(claves[i]!)
    ids[codigo] = (await db.usuario.upsert({
      where: { email }, update: { ...credential, nombre, estado: 'habilitado', silenciado: false },
      create: { nombre, email, ...credential, roles: { create: { rol: { connect: { codigo } } } } }, select: { id: true },
    })).id
  }
  if (crear) {
    const marcar = (accion: string) => db.eventoAuditoria.create({ data: { actorId: ids.superadministrador!, accion, entidad: 'demo-venta', entidadId: ids.superadministrador! } })
    await marcar('preparar')
    // Los demás personajes tienen una clave al azar que nadie conoce.
    const otros = await credentialFor(friendlyPassword() + friendlyPassword())
    await seedKits(db)
    await seedDemo(db, otros)
    await seedAcademicDemo(db, otros)
    await seedScheduleDemo(db)
    await seedMessagesDemo(db)
    await seedSchoolDemo(db)
    // seedDemo iguala la clave de todas sus cuentas: se reponen las del docente y la estudiante.
    for (const [i, [, email]] of accounts.entries()) await db.usuario.update({ where: { email }, data: await credentialFor(claves[i]!) })
    // Códigos, para mostrar que los estudiantes no necesitan correo para entrar.
    const alumnos = await db.usuario.findMany({ where: { roles: { some: { rol: { codigo: 'estudiante' } } } }, orderBy: { createdAt: 'asc' }, select: { id: true, email: true } })
    alumnos.sort((a, b) => Number(b.email === demoStudent) - Number(a.email === demoStudent))
    for (const [i, a] of alumnos.entries()) await db.usuario.update({ where: { id: a.id }, data: { codigo: String(2026001 + i) } })
    await db.reconocimiento.createMany({ data: [
      { docenteId: ids.profesor!, otorgadoPor: ids.administrador!, tipo: 'innovador', motivo: 'Por llevar los robots de 3.° A a la feria de ciencia.' },
      { docenteId: ids.profesor!, otorgadoPor: ids.superadministrador!, tipo: 'inspirador', motivo: null },
    ] })
    await marcar('terminar')
    console.log('Colegio de demostración creado: segundo periodo en curso.')
  } else {
    // Los kits se actualizan sin borrar lo que hicieron los visitantes.
    await seedKits(db)
    console.log('El colegio de demostración ya existía: se repusieron las claves de las cuatro cuentas.')
  }
} finally { await db.$disconnect() }
