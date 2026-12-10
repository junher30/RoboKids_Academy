import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, HttpCode, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { Database } from '../database.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { withGrade } from './grade.js'
import { grantAchievements, lockActivity } from '../rewards/rewards.service.js'

@Controller('submissions')
@RequirePermission('entregas.revisar')
export class ReviewsController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Post(':id/reviews')
  @HttpCode(200)
  async review(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const { retroalimentacion, validada, nota = null } = (body ?? {}) as Record<string, unknown>
    if (typeof retroalimentacion !== 'string' || !retroalimentacion.trim() || retroalimentacion.trim().length > 2000 || typeof validada !== 'boolean') {
      throw new BadRequestException('Escribe la retroalimentación, de hasta 2000 caracteres.')
    }
    // Nota opcional, de 1,0 a 5,0 con un decimal.
    if (nota !== null && (typeof nota !== 'number' || !(nota >= 1 && nota <= 5) || Math.round(nota * 10) !== nota * 10)) {
      throw new BadRequestException('La nota va de 1,0 a 5,0, con un decimal.')
    }
    const submission = await this.db.entrega.findFirst({
      where: { id, actividad: { asignacion: { grupo: { profesorId: account.id } } } }, select: { actividadId: true, estudianteId: true },
    })
    // Una entrega ajena y una inexistente responden igual.
    if (!submission) throw new ForbiddenException('No tienes permiso sobre esta entrega.')
    return this.db.$transaction(async tx => {
      await lockActivity(tx, submission.actividadId)
      if (!validada && await tx.progresoMeta.count({ where: { estudianteId: submission.estudianteId, meta: { actividadId: submission.actividadId } } })) {
        throw new ConflictException('La meta ya fue alcanzada y no se puede retirar la validación.')
      }
      const data = { retroalimentacion: retroalimentacion.trim(), validada, nota, profesorId: account.id }
      const review = await tx.evaluacion.upsert({
        where: { entregaId: id }, create: { ...data, entregaId: id }, update: data, select: { id: true, retroalimentacion: true, validada: true, nota: true },
      })
      await tx.eventoAuditoria.create({ data: { actorId: account.id, accion: validada ? 'validar' : 'revisar', entidad: 'evaluacion', entidadId: review.id } })
      await grantAchievements(tx, submission.actividadId, account.id)
      return withGrade(review)
    })
  }
}
