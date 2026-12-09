import { BadRequestException, Body, ConflictException, Controller, Get, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import { Database } from '../database.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { fields, requiredText } from '../validation.js'

const days = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const time = /^([01]\d|2[0-3]):[0-5]\d$/

/** Convierte las sesiones de la semana en el texto que se guarda. Rechaza horas imposibles y cruces. */
function scheduleFrom(value: unknown) {
  if (!Array.isArray(value) || !value.length || value.length > 20) throw new BadRequestException('Agrega entre 1 y 20 sesiones a la semana.')
  const sessions = value.map(item => {
    const { dia, inicio, fin, lugar } = fields(item)
    if (!days.includes(dia as string)) throw new BadRequestException('Elige un día de lunes a sábado.')
    if (typeof inicio !== 'string' || typeof fin !== 'string' || !time.test(inicio) || !time.test(fin) || inicio >= fin) {
      throw new BadRequestException('Cada sesión necesita una hora de inicio anterior a la de fin.')
    }
    const place = lugar === undefined || lugar === '' ? '' : requiredText(lugar, 60, 'Escribe un lugar de hasta 60 caracteres.')
    return { dia: dia as string, inicio, fin, lugar: place }
  }).sort((a, b) => days.indexOf(a.dia) - days.indexOf(b.dia) || a.inicio.localeCompare(b.inicio))
  sessions.forEach((s, i) => {
    const next = sessions[i + 1]
    if (next && next.dia === s.dia && next.inicio < s.fin) throw new BadRequestException(`Hay dos sesiones que se cruzan el ${s.dia}.`)
  })
  return JSON.stringify(sessions)
}

@Controller('schedules')
export class SchedulesController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get()
  @RequirePermission('horarios.ver')
  list(@CurrentAccount() account: Account) {
    const staff = account.permisos.some(p => ['horarios.proponer', 'horarios.autorizar'].includes(p))
    return this.db.grupo.findMany({
      where: staff ? {} : { OR: [
        ...(account.roles.includes('profesor') ? [{ profesorId: account.id }] : []),
        ...(account.roles.includes('estudiante') ? [{ miembros: { some: { estudianteId: account.id } } }] : []),
      ] },
      select: { id: true, nombre: true, horario: true, propuesta: staff, solicitud: staff },
      orderBy: { nombre: 'asc' },
    })
  }

  @Post(':id/proposals')
  @RequirePermission('horarios.proponer')
  async propose(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const input = fields(body)
    // Las sesiones por día son el formato actual; el texto libre se mantiene por compatibilidad.
    const propuesta = input.sesiones !== undefined ? scheduleFrom(input.sesiones)
      : requiredText(input.horario, 500, 'Escribe el horario del grupo (hasta 500 caracteres).')
    const result = await this.db.grupo.updateMany({ where: { id, solicitud: null },
      data: { propuesta, solicitud: randomUUID(), solicitante: account.id } })
    if (!result.count) throw new ConflictException('Actualiza la lista. El grupo ya no está disponible o tiene una solicitud pendiente.')
    return { guardado: true }
  }

  @Post(':id/decisions/:request')
  @RequirePermission('horarios.autorizar')
  async decide(@Param('id', ParseUUIDPipe) id: string, @Param('request', ParseUUIDPipe) solicitud: string,
               @Body() body: unknown, @CurrentAccount() account: Account) {
    const aprobar = fields(body).aprobar
    if (typeof aprobar !== 'boolean') throw new BadRequestException('Indica si autorizas el cambio.')
    const where = { id, solicitud, solicitante: { not: account.id } }
    const group = await this.db.grupo.findFirst({ where, select: { propuesta: true } })
    if (group?.propuesta) {
      const result = await this.db.grupo.updateMany({ where,
        data: { ...(aprobar && { horario: group.propuesta }), propuesta: null, solicitud: null, solicitante: null } })
      if (result.count) return { guardado: true }
    }
    throw new ConflictException('La solicitud ya fue resuelta o requiere autorización de otra persona.')
  }
}
