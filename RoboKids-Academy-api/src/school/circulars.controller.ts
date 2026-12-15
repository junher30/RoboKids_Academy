import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import { isAdmin, isTeacher } from '../academics/academic.js'
import { Database } from '../database.js'
import { isDuplicate } from '../errors.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { fields, requiredText, today } from '../validation.js'

const audiences = ['todos', 'estudiantes', 'docentes']
const rolesOf: Record<string, string[]> = { todos: ['estudiante', 'profesor'], estudiantes: ['estudiante'], docentes: ['profesor'] }
const forMe = (account: Account) => ({ audiencia: { in: ['todos', ...(account.permisos.includes('academico.consultar') ? ['estudiantes'] : []), ...(isTeacher(account) ? ['docentes'] : [])] } })

/** Circulares: las publica la administración y cada destinatario confirma su lectura. */
@Controller('school/circulars')
export class CircularsController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get()
  async list(@CurrentAccount() account: Account) {
    const admin = isAdmin(account)
    const circulares = await this.db.circular.findMany({
      where: admin ? {} : forMe(account), orderBy: [{ anio: 'desc' }, { numero: 'desc' }], take: 100,
      include: { autor: { select: { nombre: true } }, lecturas: { where: admin ? {} : { usuarioId: account.id }, select: { fecha: true, usuarioId: true } } },
    })
    const people = admin ? await this.db.usuario.findMany({ where: { estado: 'habilitado' }, orderBy: { nombre: 'asc' }, select: { id: true, nombre: true, roles: { select: { rol: { select: { codigo: true } } } } } }) : []
    return { editable: admin, circulares: circulares.map(c => {
      const destinatarios = people.filter(p => p.roles.some(r => rolesOf[c.audiencia]!.includes(r.rol.codigo)))
      const leyeron = new Set(c.lecturas.map(l => l.usuarioId))
      return {
        id: c.id, anio: c.anio, numero: c.numero, titulo: c.titulo, cuerpo: c.cuerpo, audiencia: c.audiencia, fecha: c.createdAt, autor: c.autor.nombre,
        leida: admin ? null : c.lecturas[0]?.fecha ?? null,
        lectura: admin ? { total: destinatarios.length, faltan: destinatarios.filter(p => !leyeron.has(p.id)).map(p => p.nombre) } : null,
      }
    }) }
  }

  @Post()
  @RequirePermission('academico.administrar')
  async publish(@Body() body: unknown, @CurrentAccount() account: Account) {
    const data = fields(body)
    const titulo = requiredText(data.titulo, 120, 'Escribe un título de hasta 120 caracteres.')
    const cuerpo = requiredText(data.cuerpo, 4000, 'Escribe la circular, de hasta 4000 caracteres.')
    if (typeof data.audiencia !== 'string' || !audiences.includes(data.audiencia)) throw new BadRequestException('Elige para quién es la circular.')
    const anio = today().getUTCFullYear()
    const ultima = await this.db.circular.aggregate({ where: { anio }, _max: { numero: true } })
    try {
      const c = await this.db.circular.create({ data: { anio, numero: (ultima._max.numero ?? 0) + 1, titulo, cuerpo, audiencia: data.audiencia, autorId: account.id }, select: { id: true, numero: true } })
      await this.audit(account, 'publicar', c.id, `${c.numero} · ${titulo}`)
      return c
    } catch (error) {
      throw isDuplicate(error) ? new ConflictException('Otra persona publicó una circular al mismo tiempo. Intenta de nuevo.') : error
    }
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('academico.administrar')
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const c = await this.db.circular.findUnique({ where: { id }, select: { numero: true, titulo: true } })
    if (!c) throw new NotFoundException('Esta circular no existe.')
    await this.db.circular.delete({ where: { id } })
    await this.audit(account, 'retirar', id, `${c.numero} · ${c.titulo}`)
  }

  @Post(':id/read')
  @HttpCode(204)
  async read(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    if (isAdmin(account) || !await this.db.circular.count({ where: { id, ...forMe(account) } })) throw new NotFoundException('Esta circular no existe.')
    await this.db.circularLectura.createMany({ data: { circularId: id, usuarioId: account.id }, skipDuplicates: true })
  }

  private audit(account: Account, accion: string, entidadId: string, detalle: string) {
    return this.db.eventoAuditoria.create({ data: { actorId: account.id, accion, entidad: 'circular', entidadId, detalle: detalle.slice(0, 120) } })
  }
}
