import { hash, verify } from '@node-rs/argon2'

// Parámetros provisionales de RNF-001, pendientes de aprobación. El algoritmo por defecto es Argon2id.
const options = { memoryCost: 19456, timeCost: 2, parallelism: 1 }

export const hashPassword = (password: string) => hash(password, options)

// Iguala el coste de verificar una cuenta inexistente con el de una real.
const decoy = hashPassword('cuenta-inexistente')

export async function checkPassword(stored: string | undefined, password: string) {
  const matches = await verify(stored ?? (await decoy), password)
  return stored !== undefined && matches
}
