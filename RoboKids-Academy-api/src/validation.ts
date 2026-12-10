import { BadRequestException } from '@nestjs/common'

export const fields = (body: unknown) => (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>

export function requiredText(value: unknown, max: number, message: string) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new BadRequestException(message)
  return value.trim()
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function requiredId(value: unknown, message: string) {
  if (typeof value !== 'string' || !uuid.test(value)) throw new BadRequestException(message)
  return value
}
