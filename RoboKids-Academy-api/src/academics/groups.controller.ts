import {
  BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param,
  ParseUUIDPipe, Patch, Post,
} from '@nestjs/common'
import { Database } from '../database.js'
import { isDuplicate } from '../errors.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { withGrade } from '../assessments/grade.js'
import { accessOf, byAccess } from '../identity/access-id.js'
import { fields, requiredId, requiredText } from '../validation.js'

const nameMessage = 'Escribe un nombre de hasta 80 caracteres.'

@Controller('groups')
@RequirePermission('grupos.administrar')
export class GroupsController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get()
  list(@CurrentAccount() account: Account) {
    return this.db.grupo.findMany({
      where: { profesorId: account.id }, select: { id: true, nombre: true }, orderBy: { nombre: 'asc' },
    })
  }

  @Post()
  create(@Body() body: unknown, @CurrentAccount() account: Account) {
    const nombre = requiredText(fields(body).nombre, 80, nameMessage)
    return this.db.grupo.create({ data: { nombre, profesorId: account.id }, select: { id: true, nombre: true } })
  }

  @Patch(':id')
  async rename(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    await this.assertOwn(id, account)
    const nombre = requiredText(fields(body).nombre, 80, nameMessage)
    return this.db.grupo.update({ where: { id }, data: { nombre }, select: { id: true, nombre: true } })
  }

  @Get(':id')
  async detail(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    await this.assertOwn(id, account)
    const person = { select: { id: true, nombre: true, email: true, codigo: true } }
    const { miembros, asignaciones, ...group } = await this.db.grupo.findUniqueOrThrow({
      where: { id },
      select: {
        id: true, nombre: true,
        miembros: { orderBy: { estudiante: { nombre: 'asc' } }, select: { estudiante: person } },
        asignaciones: {
          where: { versionKitId: { not: null } }, orderBy: { versionKit: { kit: { titulo: 'asc' } } },
          select: { id: true, versionKit: { select: { numero: true, kit: { select: { titulo: true } } } }, estudiante: { select: { nombre: true } } },
        },
      },
    })
    return {
      ...group, miembros: miembros.map(({ estudiante: e }) => ({ id: e.id, nombre: e.nombre, acceso: accessOf(e) })),
      asignaciones: asignaciones.map(a => ({ id: a.id, kit: a.versionKit!.kit.titulo, version: a.versionKit!.numero, estudiante: a.estudiante?.nombre ?? null })),
    }
  }

  @Post(':id/members')
  async addMember(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    await this.assertOwn(id, account)
    const acceso = requiredText(fields(body).acceso, 254, 'Escribe el código o el correo del estudiante.')
    const student = await this.db.usuario.findFirst({
      where: { ...byAccess(acceso), estado: 'habilitado', roles: { some: { rol: { codigo: 'estudiante' } } } }, select: { id: true, nombre: true, email: true, codigo: true },
    })
    if (!student) throw new NotFoundException('No hay un estudiante habilitado con ese código o correo.')
    // Vincular de nuevo a la misma persona no cambia nada.
    await this.db.membresiaGrupo.createMany({ data: [{ grupoId: id, estudianteId: student.id }], skipDuplicates: true })
    return { id: student.id, nombre: student.nombre, acceso: accessOf(student) }
  }

  // Solo retira el acceso al grupo: entregas e insignias se conservan.
  @Delete(':id/members/:studentId')
  @HttpCode(204)
  async removeMember(
    @Param('id', ParseUUIDPipe) id: string, @Param('studentId', ParseUUIDPipe) estudianteId: string, @CurrentAccount() account: Account,
  ) {
    await this.assertOwn(id, account)
    await this.db.membresiaGrupo.deleteMany({ where: { grupoId: id, estudianteId } })
  }

  @Post(':id/assignments')
  async assign(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    await this.assertOwn(id, account)
    const input = fields(body)
    const versionKitId = requiredId(input.versionKitId, 'Selecciona un kit.')
    const estudianteId = input.estudianteId ? requiredId(input.estudianteId, 'Selecciona un estudiante del grupo.') : null
    const version = await this.db.versionKit.findFirst({ where: { id: versionKitId, estado: 'publicado' }, select: { id: true } })
    if (!version) throw new BadRequestException('Este kit no está publicado y no se puede asignar.')
    if (estudianteId && !(await this.db.membresiaGrupo.count({ where: { grupoId: id, estudianteId } }))) {
      throw new BadRequestException('El estudiante debe pertenecer al grupo.')
    }
    try {
      return await this.db.asignacion.create({ data: { grupoId: id, versionKitId, estudianteId }, select: { id: true } })
    } catch (error) {
      throw isDuplicate(error) ? new ConflictException('Este kit ya está asignado a ese destinatario.') : error
    }
  }

  @Post(':id/activities')
  async createActivity(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    await this.assertOwn(id, account)
    const input = fields(body)
    const titulo = requiredText(input.titulo, 120, 'Escribe un título de hasta 120 caracteres.')
    const instrucciones = requiredText(input.instrucciones, 1500, 'Escribe las instrucciones, de hasta 1500 caracteres.')
    if (input.modalidad !== 'enlace') throw new BadRequestException('Selecciona la modalidad de entrega.')
    const asignacionId = requiredId(input.asignacionId, 'Selecciona un kit asignado.')
    const assignment = await this.db.asignacion.findFirst({ where: { id: asignacionId, grupoId: id }, select: { id: true } })
    if (!assignment) throw new BadRequestException('Selecciona un kit asignado a este grupo.')
    return this.db.actividad.create({ data: { asignacionId, titulo, instrucciones, modalidad: 'enlace' }, select: { id: true, titulo: true } })
  }

  @Get(':id/activities')
  async activities(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    await this.assertOwn(id, account)
    const activities = await this.db.actividad.findMany({
      where: { asignacion: { grupoId: id } },
      orderBy: { titulo: 'asc' },
      select: {
        id: true, titulo: true, instrucciones: true,
        asignacion: { select: { versionKit: { select: { kit: { select: { titulo: true } } } }, estudiante: { select: { nombre: true } } } },
        meta: { select: { nombre: true, reglas: { select: { recompensa: { select: { nombre: true } } } } } },
        entregas: {
          orderBy: { enviadaAt: 'asc' },
          select: {
            id: true, enlace: true, enviadaAt: true, estudiante: { select: { nombre: true } },
            evaluacion: { select: { retroalimentacion: true, validada: true, nota: true } },
          },
        },
      },
    })
    return activities.map(({ meta, entregas, asignacion, ...activity }) => ({
      ...activity, kit: asignacion.versionKit?.kit.titulo ?? null, destinatario: asignacion.estudiante?.nombre ?? null,
      meta: meta && { nombre: meta.nombre, insignia: meta.reglas[0]?.recompensa.nombre ?? null },
      entregas: entregas.map(({ estudiante, evaluacion, ...e }) => ({ ...e, estudiante: estudiante.nombre, evaluacion: withGrade(evaluacion) })),
    }))
  }

  private async assertOwn(id: string, account: Account) {
    const group = await this.db.grupo.findFirst({ where: { id, profesorId: account.id }, select: { id: true } })
    // Un grupo ajeno y uno inexistente responden igual.
    if (!group) throw new ForbiddenException('No tienes permiso sobre este grupo.')
  }
}
