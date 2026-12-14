// Genera claves nuevas para las cuentas de administración y las guarda en un archivo local privado.
// Uso: npm run credentials [-- correo:rol ...]. Sin argumentos: admin@example.test y superadmin@example.test.
// La base de datos solo guarda el hash (Argon2id). Las claves en claro no se imprimen ni se registran:
// van a .credenciales-locales.txt (permisos 600, ignorado por git), que se sobrescribe en cada ejecución.
import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { Database } from './database.js'
import { credentialFor } from './identity/passwords.js'

const roles = ['administrador', 'superadministrador'] as const
const names: Record<string, string> = { administrador: 'Administración', superadministrador: 'Superadministración' }
const defaults = ['admin@example.test:administrador', 'superadmin@example.test:superadministrador']
const file = new URL('../../.credenciales-locales.txt', import.meta.url)
// Sin caracteres que se confundan al copiarlos a mano (0/O, 1/l/I).
const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'
const password = () => [...randomBytes(18)].map(b => alphabet[b % alphabet.length]).join('')

const targets = (process.argv.slice(2).length ? process.argv.slice(2) : defaults).map(arg => {
  const [email, rol] = arg.trim().toLowerCase().split(':')
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !roles.includes(rol as typeof roles[number])) {
    throw new Error(`Argumento no válido: «${arg}». Usa correo:administrador o correo:superadministrador.`)
  }
  return { email, rol: rol as typeof roles[number] }
})

const db = new Database()
const lines = [`# Credenciales generadas el ${new Date().toISOString()}. No las compartas por escrito; cámbialas en «Cambiar Clave».`]
for (const { email, rol } of targets) {
  const clave = password()
  const credential = await credentialFor(clave)
  await db.$transaction(async tx => {
    const user = await tx.usuario.upsert({
      where: { email }, update: { ...credential, estado: 'habilitado' },
      create: { nombre: names[rol]!, email, ...credential, roles: { create: { rol: { connect: { codigo: rol } } } } },
      select: { id: true, roles: { select: { rol: { select: { codigo: true } } } } },
    })
    // Si la cuenta ya existía con otro rol, se le añade el pedido.
    if (!user.roles.some(r => r.rol.codigo === rol)) await tx.usuario.update({ where: { id: user.id }, data: { roles: { create: { rol: { connect: { codigo: rol } } } } } })
    // Las sesiones abiertas con la clave anterior se cierran.
    await tx.sesion.deleteMany({ where: { usuarioId: user.id } })
  })
  lines.push(`${email}  (${rol})  ${clave}`)
}
await db.$disconnect()
writeFileSync(file, lines.join('\n') + '\n', { mode: 0o600 })
console.log(`Claves nuevas para ${targets.map(t => t.email).join(', ')}.`)
console.log(`Están en ${file.pathname} (solo tu usuario puede leerlo).`)
