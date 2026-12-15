import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common'
import { Database } from '../database.js'
import { isDuplicate } from '../errors.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { fields, requiredId, requiredText } from '../validation.js'
import { periodSelect } from './academic.js'

const day = (v: unknown, message: string) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new BadRequestException(message)
  return new Date(v + 'T00:00:00Z')
}
const hasRole = (codigo: string) => ({ roles: { some: { rol: { codigo } } } })

/** Estructura académica: asignaturas, periodos, cursos, matrícula y carga académica. Solo la administración. */
@Controller('academic/admin')
@RequirePermission('academico.administrar')
export class StructureController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get()
  async structure() {
    const [asignaturas, periodos, cursos, cargas, docentes, estudiantes] = await Promise.all([
      this.db.asignatura.findMany({ orderBy: { nombre: 'asc' }, select: { id: true, nombre: true, area: true, _count: { select: { cargas: true } } } }),
      this.db.periodo.findMany({ orderBy: [{ anio: 'desc' }, { numero: 'asc' }], select: periodSelect }),
      this.db.curso.findMany({ orderBy: { nombre: 'asc' }, select: { id: true, nombre: true, directorId: true, _count: { select: { matriculas: true } } } }),
      this.db.carga.findMany({ orderBy: [{ curso: { nombre: 'asc' } }, { asignatura: { nombre: 'asc' } }], select: { id: true, cursoId: true, asignaturaId: true, docenteId: true, intensidad: true } }),
      this.db.usuario.findMany({ where: { estado: 'habilitado', ...hasRole('profesor') }, orderBy: { nombre: 'asc' }, select: { id: true, nombre: true } }),
      this.db.usuario.findMany({ where: { estado: 'habilitado', ...hasRole('estudiante') }, orderBy: { nombre: 'asc' }, select: { id: true, nombre: true, codigo: true, matricula: { select: { cursoId: true } } } }),
    ])
    return {
      asignaturas: asignaturas.map(({ _count, ...a }) => ({ ...a, cargas: _count.cargas })),
      periodos, cargas, docentes,
      cursos: cursos.map(({ _count, ...c }) => ({ ...c, estudiantes: _count.matriculas })),
      estudiantes: estudiantes.map(({ matricula, ...e }) => ({ ...e, cursoId: matricula?.cursoId ?? null })),
    }
  }

  @Post('subjects')
  async addSubject(@Body() body: unknown) {
    const { nombre, area } = fields(body)
    return this.unique(() => this.db.asignatura.create({ data: {
      nombre: requiredText(nombre, 80, 'Escribe el nombre de la asignatura (hasta 80 caracteres).'),
      area: typeof area === 'string' && area.trim() ? requiredText(area, 80, 'El área lleva hasta 80 caracteres.') : null,
    } }), 'Ya existe una asignatura con ese nombre.')
  }

  @Delete('subjects/:id')
  @HttpCode(204)
  async deleteSubject(@Param('id', ParseUUIDPipe) id: string) {
    if (await this.db.carga.count({ where: { asignaturaId: id } })) throw new BadRequestException('La asignatura está en la carga académica de algún curso. Quítala de ahí primero.')
    const { count } = await this.db.asignatura.deleteMany({ where: { id } })
    if (!count) throw new NotFoundException('Esta asignatura no existe.')
  }

  @Post('periods')
  async addPeriod(@Body() body: unknown) {
    const { anio, numero, nombre, inicio, fin } = fields(body)
    if (!Number.isInteger(anio) || (anio as number) < 2000 || (anio as number) > 2100) throw new BadRequestException('El año no es válido.')
    if (!Number.isInteger(numero) || (numero as number) < 1 || (numero as number) > 6) throw new BadRequestException('El número de periodo va de 1 a 6.')
    const desde = day(inicio, 'La fecha de inicio no es válida.'), hasta = day(fin, 'La fecha de fin no es válida.')
    if (desde > hasta) throw new BadRequestException('El periodo debe terminar después de empezar.')
    return this.unique(() => this.db.periodo.create({
      data: { anio: anio as number, numero: numero as number, nombre: requiredText(nombre, 40, 'Escribe el nombre del periodo (hasta 40 caracteres).'), inicio: desde, fin: hasta },
      select: periodSelect,
    }), 'Ese periodo ya existe para ese año.')
  }

  /** Cerrar un periodo congela sus notas, logros, recomendaciones y plan; reabrirlo permite corregirlos. */
  @Patch('periods/:id')
  async editPeriod(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const { cerrado } = fields(body)
    if (typeof cerrado !== 'boolean') throw new BadRequestException('Indica si el periodo queda cerrado.')
    const periodo = await this.db.periodo.findUnique({ where: { id } })
    if (!periodo) throw new NotFoundException('Este periodo no existe.')
    const [updated] = await this.db.$transaction([
      this.db.periodo.update({ where: { id }, data: { cerrado }, select: periodSelect }),
      this.db.eventoAuditoria.create({ data: { actorId: account.id, accion: cerrado ? 'cerrar' : 'reabrir', entidad: 'periodo', entidadId: id, detalle: `${periodo.nombre} ${periodo.anio}` } }),
    ])
    return updated
  }

  @Post('courses')
  async addCourse(@Body() body: unknown) {
    const { nombre, directorId } = fields(body)
    return this.unique(async () => this.db.curso.create({
      data: { nombre: requiredText(nombre, 40, 'Escribe el nombre del curso (hasta 40 caracteres).'), directorId: await this.teacher(directorId, true) },
      select: { id: true, nombre: true, directorId: true },
    }), 'Ya existe un curso con ese nombre.')
  }

  @Patch('courses/:id')
  async editCourse(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const { directorId } = fields(body)
    if (!await this.db.curso.findUnique({ where: { id } })) throw new NotFoundException('Este curso no existe.')
    return this.db.curso.update({ where: { id }, data: { directorId: await this.teacher(directorId, true) }, select: { id: true, nombre: true, directorId: true } })
  }

  @Delete('courses/:id')
  @HttpCode(204)
  async deleteCourse(@Param('id', ParseUUIDPipe) id: string) {
    if (await this.db.itemEvaluacion.count({ where: { carga: { cursoId: id } } })) throw new BadRequestException('El curso ya tiene actividades evaluativas; no se puede borrar.')
    const { count } = await this.db.curso.deleteMany({ where: { id } })
    if (!count) throw new NotFoundException('Este curso no existe.')
  }

  /** Mueve varios estudiantes a un curso, o los deja sin curso (cursoId nulo). Sirve para promover un curso completo. */
  @Post('enrollments/move')
  @HttpCode(200)
  async move(@Body() body: unknown, @CurrentAccount() account: Account) {
    const { estudiantes, cursoId } = fields(body)
    if (!Array.isArray(estudiantes) || !estudiantes.length || estudiantes.length > 500) throw new BadRequestException('Elige entre 1 y 500 estudiantes.')
    const ids = [...new Set(estudiantes.map(id => requiredId(id, 'Elige los estudiantes.')))]
    const destino = cursoId === null ? null : await this.db.curso.findUnique({ where: { id: requiredId(cursoId, 'Elige el curso de destino.') }, select: { id: true, nombre: true } })
    if (cursoId !== null && !destino) throw new NotFoundException('Este curso no existe.')
    if (await this.db.usuario.count({ where: { id: { in: ids }, ...hasRole('estudiante') } }) !== ids.length) throw new NotFoundException('Uno de los estudiantes no existe.')
    await this.db.$transaction([
      this.db.matricula.deleteMany({ where: { estudianteId: { in: ids } } }),
      ...(destino ? [this.db.matricula.createMany({ data: ids.map(estudianteId => ({ estudianteId, cursoId: destino.id })) })] : []),
      this.db.eventoAuditoria.create({ data: { actorId: account.id, accion: 'mover', entidad: 'matricula', entidadId: destino?.id ?? ids[0]!, detalle: `${ids.length} · ${destino?.nombre ?? 'sin curso'}` } }),
    ])
    return { movidos: ids.length }
  }

  /** Matricula al estudiante en un curso, lo cambia de curso o lo retira (cursoId nulo). */
  @Put('enrollments/:studentId')
  async enroll(@Param('studentId', ParseUUIDPipe) studentId: string, @Body() body: unknown) {
    const { cursoId } = fields(body)
    if (!await this.db.usuario.findFirst({ where: { id: studentId, ...hasRole('estudiante') } })) throw new NotFoundException('Este estudiante no existe.')
    if (cursoId === null) {
      await this.db.matricula.deleteMany({ where: { estudianteId: studentId } })
      return { cursoId: null }
    }
    const curso = requiredId(cursoId, 'Elige un curso.')
    if (!await this.db.curso.findUnique({ where: { id: curso } })) throw new NotFoundException('Este curso no existe.')
    await this.db.matricula.upsert({ where: { estudianteId: studentId }, create: { estudianteId: studentId, cursoId: curso }, update: { cursoId: curso } })
    return { cursoId: curso }
  }

  @Post('loads')
  async addLoad(@Body() body: unknown) {
    const { cursoId, asignaturaId, docenteId, intensidad } = fields(body)
    if (!Number.isInteger(intensidad) || (intensidad as number) < 1 || (intensidad as number) > 20) throw new BadRequestException('La intensidad horaria va de 1 a 20 horas semanales.')
    const curso = requiredId(cursoId, 'Elige un curso.'), asignatura = requiredId(asignaturaId, 'Elige una asignatura.')
    if (!await this.db.curso.findUnique({ where: { id: curso } })) throw new NotFoundException('Este curso no existe.')
    if (!await this.db.asignatura.findUnique({ where: { id: asignatura } })) throw new NotFoundException('Esta asignatura no existe.')
    return this.unique(async () => this.db.carga.create({
      data: { cursoId: curso, asignaturaId: asignatura, docenteId: (await this.teacher(docenteId, false))!, intensidad: intensidad as number },
      select: { id: true, cursoId: true, asignaturaId: true, docenteId: true, intensidad: true },
    }), 'Esa asignatura ya está en la carga del curso.')
  }

  /** Cambia el docente o la intensidad. Las notas ya puestas conservan quién las puso. */
  @Patch('loads/:id')
  async editLoad(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const { docenteId, intensidad } = fields(body)
    if (!await this.db.carga.findUnique({ where: { id } })) throw new NotFoundException('Esta carga no existe.')
    if (intensidad !== undefined && (!Number.isInteger(intensidad) || (intensidad as number) < 1 || (intensidad as number) > 20)) throw new BadRequestException('La intensidad horaria va de 1 a 20 horas semanales.')
    return this.db.carga.update({
      where: { id },
      data: { ...(docenteId !== undefined && { docenteId: (await this.teacher(docenteId, false))! }), ...(intensidad !== undefined && { intensidad: intensidad as number }) },
      select: { id: true, cursoId: true, asignaturaId: true, docenteId: true, intensidad: true },
    })
  }

  @Delete('loads/:id')
  @HttpCode(204)
  async deleteLoad(@Param('id', ParseUUIDPipe) id: string) {
    if (await this.db.notaParcial.count({ where: { item: { cargaId: id } } })) throw new BadRequestException('Esta asignatura ya tiene notas en el curso; no se puede quitar.')
    const { count } = await this.db.carga.deleteMany({ where: { id } })
    if (!count) throw new NotFoundException('Esta carga no existe.')
  }

  private async teacher(id: unknown, optional: boolean) {
    if (optional && (id === null || id === undefined || id === '')) return null
    const found = await this.db.usuario.findFirst({ where: { id: requiredId(id, 'Elige un docente.'), estado: 'habilitado', ...hasRole('profesor') }, select: { id: true } })
    if (!found) throw new BadRequestException('Elige un docente habilitado.')
    return found.id
  }

  private async unique<T>(create: () => Promise<T>, message: string) {
    try { return await create() } catch (error) {
      if (isDuplicate(error)) throw new ConflictException(message)
      throw error
    }
  }
}
