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

/** Fecha «AAAA-MM-DD» de un día sin hora, como la guarda una columna date. */
export function requiredDay(value: unknown, message: string) {
  const day = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + 'T00:00:00Z') : null
  if (!day || Number.isNaN(+day) || dayText(day) !== value) throw new BadRequestException(message)
  return day
}
export const dayText = (day: Date) => day.toISOString().slice(0, 10)
/** Hoy en Colombia, como un día sin hora. */
export const today = () => new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date()) + 'T00:00:00Z')

export function requiredTimes(inicio: unknown, fin: unknown) {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/
  if (typeof inicio !== 'string' || typeof fin !== 'string' || !time.test(inicio) || !time.test(fin) || inicio >= fin) {
    throw new BadRequestException('La hora de inicio debe ser anterior a la de fin (formato HH:MM).')
  }
  return { inicio, fin }
}
