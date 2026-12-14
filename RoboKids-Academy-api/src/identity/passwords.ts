import { hash, verify } from '@node-rs/argon2'
import { encrypt } from './vault.js'

// Parámetros provisionales de RNF-001, pendientes de aprobación. El algoritmo por defecto es Argon2id.
const options = { memoryCost: 19456, timeCost: 2, parallelism: 1 }

export const hashPassword = (password: string) => hash(password, options)

// Iguala el coste de verificar una cuenta inexistente con el de una real.
const decoy = hashPassword('cuenta-inexistente')

export async function checkPassword(stored: string | undefined, password: string) {
  const matches = await verify(stored ?? (await decoy), password)
  return stored !== undefined && matches
}

/** Lo que se guarda al definir una clave: el hash para entrar y la copia cifrada para la superadministración. */
export type Credential = { passwordHash: string; claveCifrada: string | null }
export async function credentialFor(clave: string): Promise<Credential> {
  return { passwordHash: await hashPassword(clave), claveCifrada: encrypt(clave) }
}
