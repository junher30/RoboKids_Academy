import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { cargaAccess, isAdmin, isTeacher } from '../academics/academic.js'
import { Database } from '../database.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { dayText, fields, requiredDay, requiredId, requiredText, today } from '../validation.js'

const carga = { select: { id: true, curso: { select: { id: true, nombre: true } }, asignatura: { select: { nombre: true } }, docente: { select: { nombre: true } } } } as const

/** Tareas de la plataforma escolar: el docente las envía a un curso; el estudiante las lee y entrega un enlace. */
@Controller('school/tasks')
export class TasksController {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** El estudiante ve las de su curso con su propio estado; el docente, las suyas con quién leyó y entregó; la administración, todas. */
  @Get()
  async list(@CurrentAccount() account: Account) {
    const admin = isAdmin(account), staff = admin || isTeacher(account)
    const tareas = await this.db.tarea.findMany({
      where: admin ? {} : isTeacher(account) ? { carga: { docenteId: account.id } } : { carga: { curso: { matriculas: { some: { estudianteId: account.id } } } } },
      orderBy: [{ entrega: 'desc' }, { createdAt: 'desc' }], take: 200,
      include: { carga, estudiantes: staff ? true : { where: { estudianteId: account.id } } },
    })
    const base = tareas.map(t => ({
      id: t.id, titulo: t.titulo, detalle: t.detalle, entrega: dayText(t.entrega), enviada: t.createdAt,
      asignatura: t.carga.asignatura.nombre, curso: t.carga.curso.nombre, docente: t.carga.docente.nombre,
    }))
    if (!staff) return { editable: false, cargas: [], tareas: base.map((t, i) => {
      const mia = tareas[i]!.estudiantes[0]
      return { ...t, leida: mia?.leidaAt ?? null, enlace: mia?.enlace ?? null, entregada: mia?.entregadaAt ?? null }
    }) }
    const cursos = [...new Set(tareas.map(t => t.carga.curso.id))]
    const matriculas = await this.db.matricula.findMany({ where: { cursoId: { in: cursos } }, orderBy: { estudiante: { nombre: 'asc' } }, select: { cursoId: true, estudiante: { select: { id: true, nombre: true } } } })
    const cargas = admin ? [] : await this.db.carga.findMany({ where: { docenteId: account.id }, orderBy: [{ curso: { nombre: 'asc' } }, { asignatura: { nombre: 'asc' } }], ...carga })
    return {
      editable: !admin, cargas: cargas.map(c => ({ id: c.id, nombre: `${c.asignatura.nombre} · ${c.curso.nombre}` })),
      tareas: base.map((t, i) => ({ ...t, estudiantes: matriculas.filter(m => m.cursoId === tareas[i]!.carga.curso.id).map(m => {
        const suya = tareas[i]!.estudiantes.find(e => e.estudianteId === m.estudiante.id)
        return { id: m.estudiante.id, nombre: m.estudiante.nombre, leida: suya?.leidaAt ?? null, enlace: suya?.enlace ?? null, entregada: suya?.entregadaAt ?? null }
      }) })),
    }
  }

  @Post()
  @RequirePermission('academico.calificar')
  async create(@Body() body: unknown, @CurrentAccount() account: Account) {
    const data = fields(body)
    const cargaId = requiredId(data.cargaId, 'Elige la asignatura y el curso.')
    const titulo = requiredText(data.titulo, 120, 'Escribe un título de hasta 120 caracteres.')
    const detalle = requiredText(data.detalle, 2000, 'Escribe las instrucciones, de hasta 2000 caracteres.')
    const entrega = requiredDay(data.entrega, 'Elige la fecha de entrega.')
    if (entrega < today()) throw new BadRequestException('La fecha de entrega ya pasó.')
    await this.mine(account, cargaId)
    const { id } = await this.db.tarea.create({ data: { cargaId, titulo, detalle, entrega }, select: { id: true } })
    return { id }
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('academico.calificar')
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const tarea = await this.db.tarea.findUnique({ where: { id }, select: { cargaId: true, estudiantes: { where: { entregadaAt: { not: null } }, take: 1 } } })
    if (!tarea) throw new NotFoundException('Esta tarea no existe.')
    await this.mine(account, tarea.cargaId)
    if (tarea.estudiantes.length) throw new BadRequestException('Ya hay entregas: esta tarea no se puede borrar.')
    await this.db.tarea.delete({ where: { id } })
  }

  @Post(':id/read')
  @HttpCode(204)
  @RequirePermission('academico.consultar')
  async read(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    await this.assigned(account, id)
    await this.db.tareaEstudiante.createMany({ data: { tareaId: id, estudianteId: account.id }, skipDuplicates: true })
  }

  /** Entregar o corregir la entrega. Se admite después de la fecha; queda marcada como tarde por su propia fecha. */
  @Post(':id/submit')
  @HttpCode(204)
  @RequirePermission('academico.consultar')
  async submit(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const enlace = requiredText(fields(body).enlace, 2000, 'Escribe el enlace de tu trabajo.')
    if (!URL.canParse(enlace) || !['http:', 'https:'].includes(new URL(enlace).protocol)) throw new BadRequestException('Escribe un enlace que empiece por http:// o https://.')
    await this.assigned(account, id)
    const data = { enlace, entregadaAt: new Date() }
    await this.db.tareaEstudiante.upsert({ where: { tareaId_estudianteId: { tareaId: id, estudianteId: account.id } }, update: data, create: { tareaId: id, estudianteId: account.id, ...data } })
  }

  private async mine(account: Account, cargaId: string) {
    if ((await cargaAccess(this.db, account, cargaId)).access !== 'editar') throw new ForbiddenException('Solo el docente de la asignatura puede hacer cambios.')
  }
  private async assigned(account: Account, id: string) {
    if (!await this.db.tarea.count({ where: { id, carga: { curso: { matriculas: { some: { estudianteId: account.id } } } } } })) throw new NotFoundException('Esta tarea no existe.')
  }
}
