import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { isAdmin, isTeacher } from '../academics/academic.js'
import { Database } from '../database.js'
import { CurrentAccount } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { fields, requiredId, requiredText, requiredTimes } from '../validation.js'

/** Horario de atención a familias: cada docente registra el suyo y la administración, el de cualquiera. */
@Controller('school/office-hours')
export class OfficeHoursController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get()
  async list(@CurrentAccount() account: Account) {
    const admin = isAdmin(account)
    const docentes = await this.db.usuario.findMany({
      where: { estado: 'habilitado', roles: { some: { rol: { codigo: 'profesor' } } } }, orderBy: { nombre: 'asc' },
      select: { id: true, nombre: true, cursosDirigidos: { select: { nombre: true } }, cargas: { select: { asignatura: { select: { nombre: true } } } }, atencion: { orderBy: [{ dia: 'asc' }, { inicio: 'asc' }], omit: { docenteId: true } } },
    })
    return {
      editable: admin ? 'todos' : isTeacher(account) ? 'propio' : null,
      docentes: docentes.map(d => ({
        id: d.id, nombre: d.nombre, asignaturas: [...new Set(d.cargas.map(c => c.asignatura.nombre))].sort(), dirige: d.cursosDirigidos.map(c => c.nombre),
        horas: d.atencion, propio: d.id === account.id,
      })),
    }
  }

  @Post()
  async add(@Body() body: unknown, @CurrentAccount() account: Account) {
    const data = fields(body)
    const docenteId = isAdmin(account) ? requiredId(data.docenteId, 'Elige el docente.') : account.id
    if (!isAdmin(account) && !isTeacher(account)) throw new ForbiddenException('No tienes permiso para esta operación.')
    if (!Number.isInteger(data.dia) || (data.dia as number) < 1 || (data.dia as number) > 6) throw new BadRequestException('Elige un día de lunes a sábado.')
    const dia = data.dia as number, horas = requiredTimes(data.inicio, data.fin)
    const lugar = requiredText(data.lugar, 80, 'Escribe el lugar, de hasta 80 caracteres.')
    if (!await this.db.usuario.count({ where: { id: docenteId, roles: { some: { rol: { codigo: 'profesor' } } } } })) throw new NotFoundException('Este docente no existe.')
    const cruce = { dia, inicio: { lt: horas.fin }, fin: { gt: horas.inicio } }
    if (await this.db.horarioAtencion.count({ where: { docenteId, ...cruce } })) throw new ConflictException('Ya hay atención registrada en ese horario.')
    const clase = await this.db.horarioClase.findFirst({ where: { ...cruce, carga: { docenteId } }, select: { carga: { select: { curso: { select: { nombre: true } } } } } })
    if (clase) throw new ConflictException(`A esa hora hay clase en ${clase.carga.curso.nombre}.`)
    await this.db.horarioAtencion.create({ data: { docenteId, dia, ...horas, lugar } })
    return this.list(account)
  }

  @Delete(':id')
  @HttpCode(200)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const { count } = await this.db.horarioAtencion.deleteMany({ where: { id, ...(!isAdmin(account) && { docenteId: account.id }) } })
    if (!count) throw new NotFoundException('Este horario no existe.')
    return this.list(account)
  }
}
