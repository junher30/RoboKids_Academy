import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common'
import { cargaAccess, isAdmin, periodSelect, visibleCourses } from '../academics/academic.js'
import { Database } from '../database.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { dayText, fields, requiredDay, requiredId, requiredText, today } from '../validation.js'

/** Asistencia: el docente registra fallas por clase; el día con fallas es una inasistencia, que el estudiante puede excusar. */
@Controller('school/attendance')
export class AttendanceController {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** Lista del curso para una asignatura y un día, con quién faltó. */
  @Get('roll')
  @RequirePermission('academico.calificar')
  async roll(@Query('carga') carga: string, @Query('fecha') fecha: string, @CurrentAccount() account: Account) {
    const cargaId = requiredId(carga, 'Elige la asignatura y el curso.'), dia = requiredDay(fecha, 'Elige la fecha.')
    const { carga: found } = await this.own(account, cargaId)
    const [matriculas, fallas] = await Promise.all([
      this.db.matricula.findMany({ where: { cursoId: found.cursoId }, orderBy: { estudiante: { nombre: 'asc' } }, select: { estudiante: { select: { id: true, nombre: true } } } }),
      this.db.falla.findMany({ where: { cargaId, fecha: dia }, select: { estudianteId: true } }),
    ])
    const faltaron = new Set(fallas.map(f => f.estudianteId))
    return matriculas.map(m => ({ ...m.estudiante, falla: faltaron.has(m.estudiante.id) }))
  }

  /** Guarda la lista completa de quienes faltaron ese día a esa clase. */
  @Put('roll')
  @HttpCode(204)
  @RequirePermission('academico.calificar')
  async save(@Body() body: unknown, @CurrentAccount() account: Account) {
    const data = fields(body)
    const cargaId = requiredId(data.cargaId, 'Elige la asignatura y el curso.'), fecha = requiredDay(data.fecha, 'Elige la fecha.')
    if (fecha > today()) throw new BadRequestException('No se registran fallas de un día que aún no llega.')
    if (!Array.isArray(data.estudiantes) || data.estudiantes.length > 200) throw new BadRequestException('Indica quiénes faltaron.')
    const ids = [...new Set(data.estudiantes.map(id => requiredId(id, 'Indica quiénes faltaron.')))]
    const { carga } = await this.own(account, cargaId)
    const cerrado = await this.db.periodo.findFirst({ where: { cerrado: true, inicio: { lte: fecha }, fin: { gte: fecha } }, select: { nombre: true } })
    if (cerrado) throw new ConflictException(`${cerrado.nombre} está cerrado: sus fallas ya no cambian.`)
    if (await this.db.matricula.count({ where: { cursoId: carga.cursoId, estudianteId: { in: ids } } }) !== ids.length) throw new NotFoundException('Uno de los estudiantes no está en este curso.')
    await this.db.$transaction([
      this.db.falla.deleteMany({ where: { cargaId, fecha, estudianteId: { notIn: ids } } }),
      this.db.falla.createMany({ data: ids.map(estudianteId => ({ cargaId, estudianteId, fecha })), skipDuplicates: true }),
    ])
  }

  @Get('me')
  @RequirePermission('academico.consultar')
  async mine(@CurrentAccount() account: Account) {
    const matricula = await this.db.matricula.findUnique({ where: { estudianteId: account.id }, select: { cursoId: true } })
    if (!matricula) return { periodos: [], asignaturas: [], estudiantes: [] }
    return this.of(matricula.cursoId, {}, [account.id])
  }

  /** Fallas del curso: el director y la administración ven todas; otro docente, solo las de sus asignaturas. */
  @Get('courses/:id')
  async course(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    if (account.permisos.includes('academico.consultar') && !account.permisos.includes('academico.calificar') && !isAdmin(account)) throw new ForbiddenException('No tienes permiso para esta operación.')
    const curso = await this.db.curso.findFirst({ where: { AND: [{ id }, visibleCourses(account)] }, select: { directorId: true } })
    if (!curso) throw new NotFoundException('Este curso no existe.')
    const todas = isAdmin(account) || curso.directorId === account.id
    return { ...await this.of(id, todas ? {} : { docenteId: account.id }), revisa: todas }
  }

  @Post('excuses')
  @HttpCode(204)
  @RequirePermission('academico.consultar')
  async excuse(@Body() body: unknown, @CurrentAccount() account: Account) {
    const data = fields(body), fecha = requiredDay(data.fecha, 'Elige la fecha.')
    const motivo = requiredText(data.motivo, 200, 'Escribe el motivo, de hasta 200 caracteres.')
    if (!await this.db.falla.count({ where: { estudianteId: account.id, fecha } })) throw new NotFoundException('No tienes fallas ese día.')
    const key = { estudianteId: account.id, fecha }
    const previa = await this.db.excusa.findUnique({ where: { estudianteId_fecha: key } })
    if (previa?.estado === 'aceptada') throw new ConflictException('Esta excusa ya fue aceptada.')
    await this.db.excusa.upsert({ where: { estudianteId_fecha: key }, update: { motivo, estado: 'pendiente' }, create: { ...key, motivo } })
  }

  /** La acepta o rechaza el director del curso o la administración. */
  @Post('excuses/review')
  @HttpCode(204)
  async review(@Body() body: unknown, @CurrentAccount() account: Account) {
    const data = fields(body), fecha = requiredDay(data.fecha, 'Elige la fecha.')
    const estudianteId = requiredId(data.estudianteId, 'Elige el estudiante.')
    if (typeof data.aceptar !== 'boolean') throw new BadRequestException('Indica si aceptas la excusa.')
    if (!isAdmin(account) && !await this.db.matricula.count({ where: { estudianteId, curso: { directorId: account.id } } })) throw new ForbiddenException('Solo el director del curso o la administración revisan las excusas.')
    const { count } = await this.db.excusa.updateMany({ where: { estudianteId, fecha }, data: { estado: data.aceptar ? 'aceptada' : 'rechazada' } })
    if (!count) throw new NotFoundException('Esta excusa no existe.')
    await this.db.eventoAuditoria.create({ data: { actorId: account.id, accion: data.aceptar ? 'aceptar-excusa' : 'rechazar-excusa', entidad: 'usuario', entidadId: estudianteId, detalle: dayText(fecha) } })
  }

  private async own(account: Account, cargaId: string) {
    const found = await cargaAccess(this.db, account, cargaId)
    if (found.access !== 'editar') throw new ForbiddenException('Solo el docente de la asignatura registra sus fallas.')
    return found
  }

  /** Fallas por estudiante: conteo por asignatura y periodo, y los días de inasistencia con su excusa. */
  private async of(cursoId: string, carga: { docenteId?: string }, ids?: string[]) {
    const [periodos, cargas, matriculas] = await Promise.all([
      this.db.periodo.findMany({ orderBy: [{ anio: 'desc' }, { numero: 'asc' }], select: periodSelect }),
      this.db.carga.findMany({ where: { cursoId, ...carga }, orderBy: { asignatura: { nombre: 'asc' } }, select: { id: true, intensidad: true, asignatura: { select: { nombre: true } } } }),
      this.db.matricula.findMany({ where: { cursoId, ...(ids && { estudianteId: { in: ids } }) }, orderBy: { estudiante: { nombre: 'asc' } }, select: { estudiante: { select: { id: true, nombre: true } } } }),
    ])
    const estudiantes = matriculas.map(m => m.estudiante), estudianteId = { in: estudiantes.map(e => e.id) }
    // Solo el año escolar más reciente.
    const anio = periodos[0]?.anio ?? today().getUTCFullYear()
    // En calendario B el año escolar cruza diciembre: el rango cubre también las fechas de los periodos.
    const suyos = periodos.filter(p => p.anio === anio)
    const fecha = {
      gte: new Date(Math.min(Date.UTC(anio, 0, 1), ...suyos.map(p => +p.inicio))),
      lte: new Date(Math.max(Date.UTC(anio, 11, 31), ...suyos.map(p => +p.fin))),
    }
    const [fallas, excusas] = await Promise.all([
      this.db.falla.findMany({ where: { estudianteId, fecha, cargaId: { in: cargas.map(c => c.id) } }, orderBy: { fecha: 'desc' } }),
      this.db.excusa.findMany({ where: { estudianteId, fecha } }),
    ])
    const delAnio = suyos
    const periodoDe = (f: Date) => delAnio.find(p => p.inicio <= f && f <= p.fin)?.id ?? null
    return {
      periodos: delAnio, asignaturas: cargas.map(c => ({ cargaId: c.id, nombre: c.asignatura.nombre, intensidad: c.intensidad })),
      estudiantes: estudiantes.map(e => {
        const suyas = fallas.filter(f => f.estudianteId === e.id)
        return {
          ...e, total: suyas.length,
          fallas: suyas.map(f => ({ cargaId: f.cargaId, fecha: dayText(f.fecha), periodoId: periodoDe(f.fecha) })),
          dias: [...new Set(suyas.map(f => dayText(f.fecha)))].map(dia => {
            const x = excusas.find(y => y.estudianteId === e.id && dayText(y.fecha) === dia)
            return { fecha: dia, clases: suyas.filter(f => dayText(f.fecha) === dia).length, excusa: x ? { motivo: x.motivo, estado: x.estado } : null }
          }),
        }
      }),
    }
  }
}
