import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { Database } from '../database.js'
import { isDuplicate } from '../errors.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { withGrade } from './grade.js'

// Asignaciones de los grupos del estudiante: para todo el grupo o para él.
export const visibleTo = (id: string) => ({
  grupo: { miembros: { some: { estudianteId: id } } },
  OR: [{ estudianteId: null }, { estudianteId: id }],
})

@Controller()
@RequirePermission('aprendizaje.participar')
export class LearningController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get('learning')
  async learning(@CurrentAccount() account: Account) {
    const rows = await this.db.asignacion.findMany({
      where: visibleTo(account.id),
      orderBy: { grupo: { nombre: 'asc' } },
      select: {
        id: true, versionKitId: true, grupo: { select: { nombre: true } },
        versionKit: { select: { kit: { select: { titulo: true } } } },
        actividades: {
          orderBy: { titulo: 'asc' },
          select: {
            id: true, titulo: true, instrucciones: true,
            entregas: { where: { estudianteId: account.id }, select: { enlace: true, enviadaAt: true, evaluacion: { select: { retroalimentacion: true, validada: true, nota: true, profesor: { select: { nombre: true } } } } } },
            meta: { select: { nombre: true, reglas: { select: { recompensa: { select: { nombre: true } } } } } },
          },
        },
      },
    })
    return rows.map(({ grupo, versionKit, actividades, ...row }) => ({
      ...row, grupo: grupo.nombre, kit: versionKit?.kit.titulo ?? null,
      actividades: actividades.map(({ entregas, meta, ...activity }) => ({
        ...activity, entrega: entregas[0] ? { ...entregas[0], evaluacion: withGrade(entregas[0].evaluacion) } : null,
        meta: meta && { nombre: meta.nombre, insignia: meta.reglas[0]?.recompensa.nombre ?? null },
      })),
    }))
  }

  @Post('activities/:id/submissions')
  @HttpCode(200)
  async submit(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const { enlace } = (body ?? {}) as Record<string, unknown>
    if (typeof enlace !== 'string' || enlace.length > 2000 || !URL.canParse(enlace)
      || !['http:', 'https:'].includes(new URL(enlace).protocol)) {
      throw new BadRequestException('Escribe un enlace que empiece por http:// o https://.')
    }
    const activity = await this.db.actividad.findFirst({ where: { id, asignacion: visibleTo(account.id) }, select: { id: true } })
    if (!activity) throw new ForbiddenException('Esta actividad no está asignada a tu cuenta.')
    const key = { actividadId: id, estudianteId: account.id }
    const select = { enlace: true, enviadaAt: true }
    try {
      return await this.db.entrega.create({ data: { ...key, enlace }, select })
    } catch (error) {
      if (!isDuplicate(error)) throw error
      // Repetir el mismo envío no es un error; cambiarlo sí.
      const previous = await this.db.entrega.findUniqueOrThrow({ where: { actividadId_estudianteId: key }, select })
      if (previous.enlace === enlace) return previous
      throw new ConflictException('Ya entregaste esta actividad.')
    }
  }
}
