import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { isAdmin } from '../academics/academic.js'
import { Database } from '../database.js'
import { isDuplicate } from '../errors.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { fields, requiredId, requiredText, today } from '../validation.js'

const cargos = ['personero', 'procurador', 'contralor']
const states = ['preparacion', 'abierta', 'cerrada']

/**
 * Elecciones del gobierno escolar. La administración las prepara, abre y cierra; cada estudiante matriculado vota una vez.
 * El voto es secreto: se suma al candidato y aparte se anota que la persona ya votó, sin relación entre los dos.
 * Los resultados solo se ven al cerrar, también para la administración.
 */
@Controller('school/government')
export class GovernmentController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get(':cargo')
  async show(@Param('cargo') cargo: string, @CurrentAccount() account: Account) {
    this.check(cargo)
    const admin = isAdmin(account), votante = account.permisos.includes('academico.consultar')
    const [e, matriculados] = await Promise.all([
      // La más reciente: sigue visible hasta que se prepara la del año siguiente.
      this.db.eleccion.findFirst({ where: { cargo, ...(!admin && { estado: { not: 'preparacion' } }) }, orderBy: { anio: 'desc' }, include: {
        _count: { select: { votantes: true } }, votantes: { where: { estudianteId: account.id } },
        candidatos: { include: { estudiante: { select: { nombre: true, matricula: { select: { curso: { select: { nombre: true } } } } } }, propuestas: { orderBy: { orden: 'asc' } } } },
      } }),
      this.db.matricula.count(),
    ])
    const estudiantes = admin ? await this.db.matricula.findMany({ orderBy: { estudiante: { nombre: 'asc' } }, select: { estudiante: { select: { id: true, nombre: true } }, curso: { select: { nombre: true } } } }) : []
    const cerrada = e?.estado === 'cerrada'
    const candidatos = (e?.candidatos ?? []).map(c => ({
      id: c.id, nombre: c.estudiante.nombre, curso: c.estudiante.matricula?.curso.nombre ?? null, votos: cerrada ? c.votos : null,
      propuestas: c.propuestas.map(p => ({ id: p.id, texto: p.texto, avance: p.avance })),
    })).sort((a, b) => (b.votos ?? 0) - (a.votos ?? 0) || a.nombre.localeCompare(b.nombre))
    return {
      editable: admin, anioActual: today().getUTCFullYear(),
      eleccion: e && {
        id: e.id, anio: e.anio, estado: e.estado, cerrada: e.cerradaAt, candidatos, blancos: cerrada ? e.votosBlanco : null,
        // La participación se ve durante la votación; con pocos votantes no revela por quién votó nadie.
        votaron: e._count.votantes, habilitados: matriculados, yaVoto: e.votantes.length > 0,
        puedeVotar: e.estado === 'abierta' && votante && !e.votantes.length && await this.db.matricula.count({ where: { estudianteId: account.id } }) > 0,
      },
      estudiantes: estudiantes.map(m => ({ ...m.estudiante, curso: m.curso.nombre })),
    }
  }

  /** Prepara la elección de este año. */
  @Post(':cargo')
  @RequirePermission('academico.administrar')
  async create(@Param('cargo') cargo: string, @CurrentAccount() account: Account) {
    this.check(cargo)
    try {
      const e = await this.db.eleccion.create({ data: { cargo, anio: today().getUTCFullYear() } })
      await this.audit(account, 'preparar', e.id, cargo)
    } catch (error) { throw isDuplicate(error) ? new ConflictException('La elección de este año ya existe.') : error }
    return this.show(cargo, account)
  }

  @Post('elections/:id/candidates')
  @RequirePermission('academico.administrar')
  async candidate(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const data = fields(body), estudianteId = requiredId(data.estudianteId, 'Elige el estudiante.')
    if (!Array.isArray(data.propuestas) || data.propuestas.length > 10) throw new BadRequestException('Escribe hasta 10 propuestas.')
    const propuestas = data.propuestas.map(p => requiredText(p, 160, 'Cada propuesta tiene hasta 160 caracteres.'))
    const e = await this.preparing(id)
    if (!await this.db.matricula.count({ where: { estudianteId } })) throw new NotFoundException('Este estudiante no está matriculado.')
    try {
      await this.db.candidato.create({ data: { eleccionId: id, estudianteId, propuestas: { create: propuestas.map((texto, orden) => ({ texto, orden })) } } })
    } catch (error) { throw isDuplicate(error) ? new ConflictException('Ya es candidato en esta elección.') : error }
    return this.show(e.cargo, account)
  }

  @Delete('candidates/:id')
  @HttpCode(200)
  @RequirePermission('academico.administrar')
  async withdraw(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const c = await this.db.candidato.findUnique({ where: { id }, select: { eleccionId: true } })
    if (!c) throw new NotFoundException('Este candidato no existe.')
    const e = await this.preparing(c.eleccionId)
    await this.db.candidato.delete({ where: { id } })
    return this.show(e.cargo, account)
  }

  /** Solo avanza: preparación, abierta, cerrada. Así nadie reabre una votación después de ver el resultado. */
  @Post('elections/:id/status')
  @HttpCode(200)
  @RequirePermission('academico.administrar')
  async status(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const { estado } = fields(body), i = states.indexOf(estado as string)
    if (i < 1) throw new BadRequestException('Elige abrir o cerrar la votación.')
    const e = await this.db.eleccion.findUnique({ where: { id }, include: { _count: { select: { candidatos: true } } } })
    if (!e) throw new NotFoundException('Esta elección no existe.')
    if (estado === 'abierta' && !e._count.candidatos) throw new ConflictException('Agrega al menos un candidato antes de abrir la votación.')
    const { count } = await this.db.eleccion.updateMany({ where: { id, estado: states[i - 1]! }, data: { estado: states[i]!, ...(estado === 'cerrada' && { cerradaAt: new Date() }) } })
    if (!count) throw new ConflictException('La votación ya cambió de estado. Vuelve a cargar la página.')
    await this.audit(account, estado === 'abierta' ? 'abrir' : 'cerrar', id, e.cargo)
    return this.show(e.cargo, account)
  }

  /** `candidatoId` nulo es voto en blanco. */
  @Post('elections/:id/vote')
  @HttpCode(200)
  @RequirePermission('academico.consultar')
  async vote(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const { candidatoId } = fields(body)
    const candidato = candidatoId === null ? null : requiredId(candidatoId, 'Elige un candidato o el voto en blanco.')
    if (!await this.db.matricula.count({ where: { estudianteId: account.id } })) throw new NotFoundException('Solo votan los estudiantes matriculados.')
    const cargo = await this.db.$transaction(async tx => {
      // El bloqueo impide que la votación se cierre mientras se cuenta este voto.
      const [e] = await tx.$queryRaw<{ estado: string; cargo: string }[]>`SELECT estado, cargo FROM eleccion WHERE id = ${id}::uuid FOR UPDATE`
      if (!e) throw new NotFoundException('Esta elección no existe.')
      if (e.estado !== 'abierta') throw new ConflictException('La votación no está abierta.')
      const { count } = await tx.votante.createMany({ data: { eleccionId: id, estudianteId: account.id }, skipDuplicates: true })
      if (!count) throw new ConflictException('Ya votaste en esta elección.')
      const sumado = candidato ? (await tx.candidato.updateMany({ where: { id: candidato, eleccionId: id }, data: { votos: { increment: 1 } } })).count : -1
      if (sumado === 0) throw new NotFoundException('Este candidato no existe.')
      if (!candidato) await tx.eleccion.update({ where: { id }, data: { votosBlanco: { increment: 1 } } })
      return e.cargo
    })
    return this.show(cargo, account)
  }

  /** Avance de las propuestas de quien ganó. */
  @Post('proposals/:id')
  @HttpCode(200)
  @RequirePermission('academico.administrar')
  async progress(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const { avance } = fields(body)
    if (!Number.isInteger(avance) || (avance as number) < 0 || (avance as number) > 100) throw new BadRequestException('El avance va de 0 a 100.')
    const p = await this.db.propuesta.findUnique({ where: { id }, select: { candidato: { select: { eleccion: { select: { cargo: true, estado: true } } } } } })
    if (!p) throw new NotFoundException('Esta propuesta no existe.')
    if (p.candidato.eleccion.estado !== 'cerrada') throw new ConflictException('El avance se registra después de la elección.')
    await this.db.propuesta.update({ where: { id }, data: { avance: avance as number } })
    return this.show(p.candidato.eleccion.cargo, account)
  }

  private check(cargo: string) { if (!cargos.includes(cargo)) throw new NotFoundException('Este cargo no existe.') }
  private async preparing(id: string) {
    const e = await this.db.eleccion.findUnique({ where: { id }, select: { estado: true, cargo: true } })
    if (!e) throw new NotFoundException('Esta elección no existe.')
    if (e.estado !== 'preparacion') throw new ConflictException('Los candidatos solo cambian antes de abrir la votación.')
    return e
  }
  private audit(account: Account, accion: string, entidadId: string, detalle: string) {
    return this.db.eventoAuditoria.create({ data: { actorId: account.id, accion, entidad: 'eleccion', entidadId, detalle } })
  }
}
