import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { Database } from '../database.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { fields, requiredText } from '../validation.js'
import { manageable } from './rules.js'

/** Tipos de reconocimiento. Cada uno tiene su insignia en la web (components/badges.ts). */
export const recognitionTypes = ['inspirador', 'innovador', 'dedicacion', 'puntualidad', 'equipo', 'liderazgo', 'guia', 'comunicacion']
const select = { id: true, tipo: true, motivo: true, fecha: true, autor: { select: { nombre: true } } } as const

/** La administración reconoce a los docentes; cada docente ve los suyos. */
@Controller()
export class RecognitionsController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get('recognitions/me')
  @RequirePermission('academico.calificar')
  mine(@CurrentAccount() account: Account) {
    return this.of(account.id)
  }

  @Get('admin/users/:id/recognitions')
  @RequirePermission('usuarios.administrar')
  async list(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    await this.teacher(account, id)
    return this.of(id)
  }

  @Post('admin/users/:id/recognitions')
  @RequirePermission('usuarios.administrar')
  async give(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const { tipo, motivo } = fields(body)
    if (typeof tipo !== 'string' || !recognitionTypes.includes(tipo)) throw new BadRequestException('Elige un reconocimiento.')
    const reason = motivo == null || motivo === '' ? null : requiredText(motivo, 160, 'Escribe un motivo de hasta 160 caracteres.')
    await this.teacher(account, id)
    await this.db.$transaction([
      this.db.reconocimiento.create({ data: { docenteId: id, otorgadoPor: account.id, tipo, motivo: reason } }),
      this.db.eventoAuditoria.create({ data: { actorId: account.id, accion: 'reconocer', entidad: 'usuario', entidadId: id, detalle: tipo } }),
    ])
    return this.of(id)
  }

  @Delete('admin/users/:id/recognitions/:recognition')
  @HttpCode(200)
  @RequirePermission('usuarios.administrar')
  async withdraw(@Param('id', ParseUUIDPipe) id: string, @Param('recognition', ParseUUIDPipe) recognition: string, @CurrentAccount() account: Account) {
    await this.teacher(account, id)
    await this.db.$transaction(async tx => {
      const found = await tx.reconocimiento.findFirst({ where: { id: recognition, docenteId: id }, select: { tipo: true } })
      if (!found) throw new NotFoundException('Ese reconocimiento ya no existe.')
      await tx.reconocimiento.delete({ where: { id: recognition } })
      await tx.eventoAuditoria.create({ data: { actorId: account.id, accion: 'retirar-reconocimiento', entidad: 'usuario', entidadId: id, detalle: found.tipo } })
    })
    return this.of(id)
  }

  /** Solo docentes, y solo quien puede gestionarlos: administración y superadministración. */
  private async teacher(account: Account, id: string) {
    const { roles } = await manageable(this.db, account, id)
    if (!roles.includes('profesor')) throw new BadRequestException('Los reconocimientos son para docentes.')
  }

  private async of(docenteId: string) {
    const rows = await this.db.reconocimiento.findMany({ where: { docenteId }, orderBy: { fecha: 'desc' }, select })
    return rows.map(({ autor, ...r }) => ({ ...r, autor: autor.nombre }))
  }
}
