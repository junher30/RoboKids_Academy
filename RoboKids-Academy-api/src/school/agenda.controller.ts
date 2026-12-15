import { Body, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { isAdmin, isTeacher, visibleCourses } from '../academics/academic.js'
import { Database } from '../database.js'
import { CurrentAccount } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { dayText, fields, requiredDay, requiredId, requiredText } from '../validation.js'

/** Agenda: junta los eventos con las fechas que ya existen en tareas y actividades evaluativas. */
@Controller('school/agenda')
export class AgendaController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get()
  async list(@CurrentAccount() account: Account) {
    const admin = isAdmin(account), teacher = isTeacher(account)
    const cursos = await this.db.curso.findMany({ where: visibleCourses(account), orderBy: { nombre: 'asc' }, select: { id: true, nombre: true } })
    const cursoId = { in: cursos.map(c => c.id) }
    // El docente ve las fechas de lo que dicta; el estudiante, las de su curso; la administración, solo los eventos.
    const carga = { cursoId, ...(teacher && !admin && { docenteId: account.id }) }
    const ref = { select: { asignatura: { select: { nombre: true } }, curso: { select: { nombre: true } } } } as const
    const [eventos, tareas, evaluaciones] = await Promise.all([
      this.db.eventoAgenda.findMany({ where: { OR: [{ cursoId: null }, { cursoId }] }, orderBy: { fecha: 'desc' }, take: 300, include: { curso: { select: { nombre: true } } } }),
      admin ? [] : this.db.tarea.findMany({ where: { carga }, orderBy: { entrega: 'desc' }, take: 300, select: { id: true, titulo: true, entrega: true, carga: ref } }),
      admin ? [] : this.db.itemEvaluacion.findMany({ where: { carga, fecha: { not: null } }, orderBy: { fecha: 'desc' }, take: 300, select: { id: true, nombre: true, fecha: true, carga: ref } }),
    ])
    const entradas = [
      ...eventos.map(e => ({ id: e.id, tipo: 'evento', fecha: dayText(e.fecha), titulo: e.titulo, asignatura: null as string | null, curso: e.curso?.nombre ?? null, borrable: admin || e.autorId === account.id })),
      ...tareas.map(t => ({ id: t.id, tipo: 'tarea', fecha: dayText(t.entrega), titulo: t.titulo, asignatura: t.carga.asignatura.nombre, curso: t.carga.curso.nombre, borrable: false })),
      ...evaluaciones.map(i => ({ id: i.id, tipo: 'evaluacion', fecha: dayText(i.fecha!), titulo: i.nombre, asignatura: i.carga.asignatura.nombre, curso: i.carga.curso.nombre, borrable: false })),
    ].sort((a, b) => a.fecha.localeCompare(b.fecha))
    return { editable: admin || teacher, institucional: admin, cursos: admin || teacher ? cursos : [], entradas }
  }

  /** La administración anota para todo el colegio o un curso; el docente, solo en los cursos donde dicta o que dirige. */
  @Post()
  async add(@Body() body: unknown, @CurrentAccount() account: Account) {
    if (!isAdmin(account) && !isTeacher(account)) throw new ForbiddenException('No tienes permiso para esta operación.')
    const data = fields(body)
    const titulo = requiredText(data.titulo, 120, 'Escribe un título de hasta 120 caracteres.')
    const fecha = requiredDay(data.fecha, 'Elige la fecha.')
    const cursoId = data.cursoId === null || data.cursoId === undefined || data.cursoId === '' ? null : requiredId(data.cursoId, 'Elige un curso.')
    if (!cursoId && !isAdmin(account)) throw new ForbiddenException('Los eventos de todo el colegio los anota la administración. Elige un curso.')
    if (cursoId && !await this.db.curso.count({ where: { AND: [{ id: cursoId }, visibleCourses(account)] } })) throw new NotFoundException('Este curso no existe.')
    return this.db.eventoAgenda.create({ data: { titulo, fecha, cursoId, autorId: account.id }, select: { id: true } })
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const { count } = await this.db.eventoAgenda.deleteMany({ where: { id, ...(!isAdmin(account) && { autorId: account.id }) } })
    if (!count) throw new NotFoundException('Este evento no existe.')
  }
}
