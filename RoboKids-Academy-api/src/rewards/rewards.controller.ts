import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { Database } from '../database.js'
import { isDuplicate } from '../errors.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { grantAchievements, lockActivity } from './rewards.service.js'
import { visibleTo } from '../assessments/learning.controller.js'

const text = (value: unknown, max: number) => typeof value === 'string' && value.trim().length <= max ? value.trim() : ''

@Controller()
export class RewardsController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Post('activities/:id/goals')
  @RequirePermission('metas.definir')
  async define(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const input = (body ?? {}) as Record<string, unknown>
    const nombre = text(input.nombre, 160)
    const insignia = text(input.insignia, 100)
    if (!nombre || !insignia) throw new BadRequestException('Escribe el nombre de la meta y de la insignia.')
    if (input.condicion !== 'validacion_docente') throw new BadRequestException('Selecciona la condición para cumplir la meta.')
    const activity = await this.db.actividad.findFirst({
      where: { id, asignacion: { grupo: { profesorId: account.id } } }, select: { id: true },
    })
    if (!activity) throw new ForbiddenException('No tienes permiso sobre esta actividad.')
    try {
      return await this.db.$transaction(async tx => {
        await lockActivity(tx, id)
        const meta = await tx.meta.create({
          data: {
            nombre, actividadId: id, condicion: 'validacion_docente',
            reglas: { create: { recompensa: { create: { tipo: 'insignia', nombre: insignia } } } },
          },
          select: { id: true, nombre: true },
        })
        await tx.eventoAuditoria.create({ data: { actorId: account.id, accion: 'definir', entidad: 'meta', entidadId: meta.id } })
        await grantAchievements(tx, id, account.id)
        return meta
      })
    } catch (error) {
      throw isDuplicate(error) ? new ConflictException('Esta actividad ya tiene una meta.') : error
    }
  }

  @Get('rewards/me')
  @RequirePermission('aprendizaje.participar')
  async mine(@CurrentAccount() account: Account) {
    const own = { where: { estudianteId: account.id } }
    const [goals, awards] = await Promise.all([
      this.db.meta.findMany({
        // Se conservan los logros aunque cambie el grupo del estudiante.
        where: { OR: [{ actividad: { asignacion: visibleTo(account.id) } }, { progresos: { some: { estudianteId: account.id } } }] },
        orderBy: { nombre: 'asc' },
        select: {
          id: true, nombre: true, actividad: { select: { titulo: true } },
          reglas: { select: { recompensa: { select: { nombre: true } } } }, progresos: { ...own, select: { validadaAt: true } },
        },
      }),
      this.db.adjudicacion.findMany({
        ...own, orderBy: { otorgadaAt: 'desc' },
        select: { id: true, otorgadaAt: true, regla: { select: { recompensa: { select: { nombre: true } }, meta: { select: { nombre: true } } } } },
      }),
    ])
    return {
      metas: goals.map(g => ({
        id: g.id, nombre: g.nombre, actividad: g.actividad.titulo,
        insignia: g.reglas[0]?.recompensa.nombre ?? null, alcanzadaAt: g.progresos[0]?.validadaAt ?? null,
      })),
      insignias: awards.map(a => ({ id: a.id, nombre: a.regla.recompensa.nombre, meta: a.regla.meta.nombre, otorgadaAt: a.otorgadaAt })),
    }
  }
}
