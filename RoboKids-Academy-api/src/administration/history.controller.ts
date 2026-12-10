import { Controller, Get, Inject, Query } from '@nestjs/common'
import { Database } from '../database.js'
import { RequirePermission } from '../identity/access.guard.js'

const grade = (value: unknown) => value === null ? null : Number(value)

/** Historial para el superadministrador: cambios de nota y acciones registradas. */
@Controller('admin/history')
@RequirePermission('historial.ver')
export class HistoryController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get('grades')
  async grades(@Query('q') q?: string) {
    const text = typeof q === 'string' ? q.trim().slice(0, 80) : ''
    const like = { contains: text, mode: 'insensitive' } as const
    const rows = await this.db.historialNota.findMany({
      where: text ? { OR: [
        { evaluacion: { entrega: { estudiante: { nombre: like } } } }, { profesor: { nombre: like } },
        { evaluacion: { entrega: { actividad: { titulo: like } } } },
      ] } : {},
      orderBy: { fecha: 'desc' }, take: 300,
      select: {
        id: true, fecha: true, nota: true, notaAnterior: true, profesor: { select: { nombre: true } },
        evaluacion: { select: { entrega: { select: {
          estudiante: { select: { nombre: true } },
          actividad: { select: { titulo: true, asignacion: { select: { grupo: { select: { nombre: true } } } } } },
        } } } },
      },
    })
    return rows.map(r => ({
      id: r.id, fecha: r.fecha, nota: grade(r.nota), notaAnterior: grade(r.notaAnterior), profesor: r.profesor.nombre,
      estudiante: r.evaluacion.entrega.estudiante.nombre, actividad: r.evaluacion.entrega.actividad.titulo,
      grupo: r.evaluacion.entrega.actividad.asignacion.grupo.nombre,
    }))
  }

  @Get('events')
  async events(@Query('q') q?: string) {
    const text = typeof q === 'string' ? q.trim().slice(0, 80) : ''
    const rows = await this.db.eventoAuditoria.findMany({
      where: text ? { OR: [{ actor: { nombre: { contains: text, mode: 'insensitive' } } }, { accion: { contains: text, mode: 'insensitive' } }] } : {},
      orderBy: { fecha: 'desc' }, take: 300,
      select: { id: true, fecha: true, accion: true, entidad: true, entidadId: true, detalle: true, actor: { select: { nombre: true } } },
    })
    // Nombre de la cuenta afectada cuando la acción es sobre una cuenta.
    const ids = [...new Set(rows.filter(r => r.entidad === 'usuario').map(r => r.entidadId))]
    const names = new Map((await this.db.usuario.findMany({ where: { id: { in: ids } }, select: { id: true, nombre: true } })).map(u => [u.id, u.nombre]))
    return rows.map(({ actor, entidadId, ...r }) => ({ ...r, actor: actor.nombre, afectado: r.entidad === 'usuario' ? names.get(entidadId) ?? null : null }))
  }
}
