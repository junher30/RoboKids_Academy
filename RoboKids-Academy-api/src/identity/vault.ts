import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

// Copia cifrada de cada clave, para que la superadministración pueda consultarla. El acceso sigue verificándose
// solo con el hash Argon2id; esta copia nunca se usa para entrar. Cifrado AES-256-GCM con la llave de
// CREDENTIALS_KEY (32 bytes en base64). En desarrollo, si falta, se crea una llave local en
// .llave-credenciales-local (permisos 600, ignorada por git). En producción, sin llave no se guarda copia.

const keyFile = new URL('../../../.llave-credenciales-local', import.meta.url)
let cached: Buffer | null | undefined

function key() {
  if (cached !== undefined) return cached
  const fromEnv = process.env.CREDENTIALS_KEY
  if (fromEnv) {
    const k = Buffer.from(fromEnv, 'base64')
    if (k.length !== 32) throw new Error('CREDENTIALS_KEY debe ser de 32 bytes en base64 (openssl rand -base64 32).')
    return cached = k
  }
  if (process.env.NODE_ENV === 'production') return cached = null
  if (!existsSync(keyFile)) writeFileSync(keyFile, randomBytes(32).toString('base64') + '\n', { mode: 0o600 })
  return cached = Buffer.from(readFileSync(keyFile, 'utf8').trim(), 'base64')
}

export const vaultEnabled = () => key() !== null

export function encrypt(clave: string) {
  const k = key()
  if (!k) return null
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', k, iv)
  const data = Buffer.concat([cipher.update(clave, 'utf8'), cipher.final()])
  return 'v1.' + Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64')
}

/** La clave en claro, o null si no hay copia o no se puede descifrar (por ejemplo, si cambió la llave). */
export function decrypt(stored: string | null) {
  const k = key()
  if (!k || !stored?.startsWith('v1.')) return null
  try {
    const raw = Buffer.from(stored.slice(3), 'base64')
    const decipher = createDecipheriv('aes-256-gcm', k, raw.subarray(0, 12))
    decipher.setAuthTag(raw.subarray(12, 28))
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}
