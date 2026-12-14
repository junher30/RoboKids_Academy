import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { Database } from '../database.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { fields, requiredId } from '../validation.js'
import { isAdmin } from './academic.js'

// Horario general de clases. Cada curso (salón) tiene su horario, hecho de bloques de su carga académica.
// La administración lo registra. El estudiante ve el de su curso; el docente, el de los cursos donde dicta
// o que dirige, con sus clases resaltadas.

const time = /^([01]\d|2[0-3]):[0-5]\d$/
const dias = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const bloqueSelect = {
  id: true, dia: true, inicio: true, fin: true,
  carga: { select: { id: true, docenteId: true, curso: { select: { id: true, nombre: true } }, asignatura: { select: { nombre: true } }, docente: { select: { nombre: true } } } },
} as const
type Bloque = { id: string; dia: number; inicio: string; fin: string; carga: { id: string; docenteId: string; curso: { id: string; nombre: string }; asignatura: { nombre: string }; docente: { nombre: string } } }
const orden = { orderBy: [{ dia: 'asc' as const }, { inicio: 'asc' as const }] }

@Controller('academic/schedule')
export class ClassScheduleController {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** Cursos cuyo horario puede ver la cuenta. */
  @Get()
  @RequirePermission('horarios.ver')
  async courses(@CurrentAccount() account: Account) {
    const admin = isAdmin(account)
    const cursos = await this.db.curso.findMany({
      where: admin ? {} : { OR: [{ directorId: account.id }, { cargas: { some: { docenteId: account.id } } }, { matriculas: { some: { estudianteId: account.id } } }] },
      orderBy: { nombre: 'asc' }, select: { id: true, nombre: true, directorId: true, cargas: { where: { docenteId: account.id }, select: { id: true } } },
    })
    return {
      editable: admin,
      docente: account.roles.includes('profesor'),
      cursos: cursos.map(c => ({ id: c.id, nombre: c.nombre, dirige: c.directorId === account.id, dicta: c.cargas.length > 0 })),
    }
  }

  /** Las clases del docente en todos sus cursos. */
  @Get('mine')
  @RequirePermission('horarios.ver')
  async mine(@CurrentAccount() account: Account) {
    const bloques = await this.db.horarioClase.findMany({ where: { carga: { docenteId: account.id } }, select: bloqueSelect, ...orden })
    return bloques.map(b => this.present(b, account))
  }

  @Get('courses/:id')
  @RequirePermission('horarios.ver')
  async course(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const admin = isAdmin(account)
    const curso = await this.db.curso.findFirst({
      where: { id, ...(!admin && { OR: [{ directorId: account.id }, { cargas: { some: { docenteId: account.id } } }, { matriculas: { some: { estudianteId: account.id } } }] }) },
      select: { id: true, nombre: true, director: { select: { nombre: true } } },
    })
    if (!curso) throw new NotFoundException('Este curso no existe.')
    const bloques = await this.db.horarioClase.findMany({ where: { carga: { cursoId: id } }, select: bloqueSelect, ...orden })
    const cargas = admin ? await this.db.carga.findMany({
      where: { cursoId: id }, orderBy: { asignatura: { nombre: 'asc' } },
      select: { id: true, intensidad: true, asignatura: { select: { nombre: true } }, docente: { select: { nombre: true } }, _count: { select: { horario: true } } },
    }) : []
    return {
      curso: { id: curso.id, nombre: curso.nombre, director: curso.director?.nombre ?? null },
      editable: admin,
      bloques: bloques.map(b => this.present(b, account)),
      // Para registrar: las asignaturas del curso y cuántos bloques tienen frente a su intensidad semanal.
      cargas: cargas.map(c => ({ id: c.id, asignatura: c.asignatura.nombre, docente: c.docente.nombre, intensidad: c.intensidad, bloques: c._count.horario })),
    }
  }

  @Post('blocks')
  @RequirePermission('academico.administrar')
  async add(@Body() body: unknown, @CurrentAccount() account: Account) {
    const { cargaId, dia, inicio, fin } = fields(body)
    const id = requiredId(cargaId, 'Elige una asignatura del curso.')
    if (!Number.isInteger(dia) || (dia as number) < 1 || (dia as number) > 6) throw new BadRequestException('Elige un día de lunes a sábado.')
    if (typeof inicio !== 'string' || typeof fin !== 'string' || !time.test(inicio) || !time.test(fin) || inicio >= fin) {
      throw new BadRequestException('La hora de inicio debe ser anterior a la de fin (formato HH:MM).')
    }
    const carga = await this.db.carga.findUnique({ where: { id }, select: { cursoId: true, docenteId: true, docente: { select: { nombre: true } } } })
    if (!carga) throw new NotFoundException('Esta asignatura no está en la carga del curso.')
    const cruce = { dia: dia as number, inicio: { lt: fin }, fin: { gt: inicio } }
    const enCurso = await this.db.horarioClase.findFirst({ where: { ...cruce, carga: { cursoId: carga.cursoId } }, select: bloqueSelect })
    if (enCurso) throw new ConflictException(`El curso ya tiene ${enCurso.carga.asignatura.nombre} el ${dias[enCurso.dia]} de ${enCurso.inicio} a ${enCurso.fin}.`)
    const delDocente = await this.db.horarioClase.findFirst({ where: { ...cruce, carga: { docenteId: carga.docenteId } }, select: bloqueSelect })
    if (delDocente) throw new ConflictException(`${carga.docente.nombre} ya dicta ${delDocente.carga.asignatura.nombre} en ${delDocente.carga.curso.nombre} el ${dias[delDocente.dia]} de ${delDocente.inicio} a ${delDocente.fin}.`)
    const bloque = await this.db.horarioClase.create({ data: { cargaId: id, dia: dia as number, inicio, fin }, select: bloqueSelect })
    await this.audit(account, 'agregar-bloque', bloque)
    return this.present(bloque, account)
  }

  @Delete('blocks/:id')
  @HttpCode(204)
  @RequirePermission('academico.administrar')
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const bloque = await this.db.horarioClase.findUnique({ where: { id }, select: bloqueSelect })
    if (!bloque) throw new NotFoundException('Este bloque no existe.')
    await this.db.horarioClase.delete({ where: { id } })
    await this.audit(account, 'quitar-bloque', bloque)
  }

  private present(b: Bloque, account: Account) {
    return {
      id: b.id, dia: b.dia, inicio: b.inicio, fin: b.fin, cargaId: b.carga.id, curso: b.carga.curso.nombre, cursoId: b.carga.curso.id,
      asignatura: b.carga.asignatura.nombre, docente: b.carga.docente.nombre, mia: b.carga.docenteId === account.id,
    }
  }

  private audit(account: Account, accion: string, b: Bloque) {
    return this.db.eventoAuditoria.create({ data: {
      actorId: account.id, accion, entidad: 'horario', entidadId: b.id,
      detalle: `${b.carga.curso.nombre} · ${b.carga.asignatura.nombre} · ${dias[b.dia]} ${b.inicio}–${b.fin}`.slice(0, 120),
    } })
  }
}
