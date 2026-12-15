// Genera las claves del sitio de ventas en ../.env.venta (permisos 600, ignorado por git). No las imprime.
// No reemplaza un archivo existente: cambiar POSTGRES_PASSWORD o CREDENTIALS_KEY rompería un sitio ya creado.
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'

const { friendlyPassword } = await import('../dist/src/identity/access-id.js')
const file = new URL('../../.env.venta', import.meta.url)
const lines = [
  '# Claves del sitio de ventas. No subir a git ni compartir por escrito.',
  '# Dominio del sitio, sin https://. Por ejemplo: demo.micolegio.com',
  'DOMINIO=',
  'POSTGRES_PASSWORD=' + randomBytes(24).toString('hex'),
  'CREDENTIALS_KEY=' + randomBytes(32).toString('base64'),
  '# superadmin@example.test', 'CLAVE_SUPERADMINISTRADOR=' + friendlyPassword() + '-' + friendlyPassword(),
  '# admin@example.test', 'CLAVE_ADMINISTRADOR=' + friendlyPassword() + '-' + friendlyPassword(),
  '# profesor.demo@example.test', 'CLAVE_PROFESOR=' + friendlyPassword(),
  '# estudiante.demo@example.test o código 2026001', 'CLAVE_ESTUDIANTE=' + friendlyPassword(),
]
try {
  writeFileSync(file, lines.join('\n') + '\n', { mode: 0o600, flag: 'wx' })
  console.log('Claves guardadas en ' + file.pathname)
} catch (e) {
  if (e.code !== 'EEXIST') throw e
  console.log('Ya existe ' + file.pathname + '. No se cambió.')
}
