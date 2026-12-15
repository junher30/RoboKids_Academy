import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common'
import type { Response } from 'express'
import { manageable, rank } from '../administration/rules.js'
import { Database } from '../database.js'
import { fields } from '../validation.js'
import { accessOf } from './access-id.js'
import { CurrentAccount, RequirePermission } from './access.guard.js'
import type { Account } from './auth.service.js'

// La web reduce la foto a 320 px antes de enviarla; este límite cabe en el cuerpo JSON por defecto (100 kB).
const maxBytes = 70_000
/** El tipo sale de los primeros bytes, no de lo que diga quien la envía. */
function imageType(b: Buffer) {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg'
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp'
  return null
}
const key = (usuarioId: string, vigente: boolean) => ({ usuarioId_vigente: { usuarioId, vigente } })

/** Foto de perfil. Estudiantes y docentes la proponen y la administración la autoriza; la de la administración queda de inmediato. */
@Controller()
export class PhotosController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get('me/photo')
  async mine(@CurrentAccount() account: Account) {
    const fotos = await this.db.fotoPerfil.findMany({ where: { usuarioId: account.id }, select: { vigente: true, rechazada: true, fecha: true } })
    const propuesta = fotos.find(f => !f.vigente), vigente = fotos.find(f => f.vigente)
    return {
      vigente: vigente ? +vigente.fecha : null,
      propuesta: propuesta ? { fecha: +propuesta.fecha, rechazada: propuesta.rechazada } : null,
      directa: rank(account.roles) >= 2,
    }
  }

  @Post('me/photo')
  async upload(@Body() body: unknown, @CurrentAccount() account: Account) {
    const { imagen } = fields(body)
    const match = typeof imagen === 'string' ? /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(imagen) : null
    const bytes = match ? Buffer.from(match[1]!, 'base64') : null
    const tipo = bytes && imageType(bytes)
    if (!bytes || !tipo) throw new BadRequestException('Elige una imagen JPG, PNG o WebP.')
    if (bytes.length > maxBytes) throw new BadRequestException('La imagen es muy pesada.')
    const vigente = rank(account.roles) >= 2
    const data = { imagen: new Uint8Array(bytes), tipo, rechazada: false, fecha: new Date() }
    await this.db.fotoPerfil.upsert({ where: key(account.id, vigente), update: data, create: { usuarioId: account.id, vigente, ...data } })
    return this.mine(account)
  }

  /** Quita la foto vigente y la propuesta. */
  @Delete('me/photo')
  @HttpCode(200)
  async remove(@CurrentAccount() account: Account) {
    await this.db.fotoPerfil.deleteMany({ where: { usuarioId: account.id } })
    return this.mine(account)
  }

  /**
   * La imagen. La vigente la ven su dueño, los docentes y la administración; la de un docente o administrativo, todos.
   * La propuesta, solo su dueño y quien puede autorizarla.
   */
  @Get('photos/:id')
  async image(@Param('id', ParseUUIDPipe) id: string, @Query('propuesta') propuesta: string | undefined, @CurrentAccount() account: Account, @Res() response: Response) {
    if (id !== account.id) {
      if (propuesta) await manageable(this.db, account, id)
      else if (account.roles.every(r => r === 'estudiante') && await this.db.usuarioRol.count({ where: { usuarioId: id, rol: { codigo: 'estudiante' } } })) throw new NotFoundException('No hay foto.')
    }
    const foto = await this.db.fotoPerfil.findUnique({ where: key(id, !propuesta), select: { imagen: true, tipo: true } })
    if (!foto) throw new NotFoundException('No hay foto.')
    response.setHeader('Content-Type', foto.tipo)
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Content-Disposition', 'inline')
    response.end(Buffer.from(foto.imagen))
  }

  /** Fotos que esperan autorización, de las cuentas que esta puede gestionar. */
  @Get('admin/photos')
  @RequirePermission('usuarios.administrar')
  async pending(@CurrentAccount() account: Account) {
    const fotos = await this.db.fotoPerfil.findMany({
      where: { vigente: false, rechazada: false, usuarioId: { not: account.id } }, orderBy: { fecha: 'asc' },
      select: { fecha: true, usuario: { select: { id: true, nombre: true, email: true, codigo: true, roles: { select: { rol: { select: { codigo: true } } } } } } },
    })
    return fotos.map(f => ({ fecha: +f.fecha, id: f.usuario.id, nombre: f.usuario.nombre, acceso: accessOf(f.usuario), roles: f.usuario.roles.map(r => r.rol.codigo) }))
      .filter(f => rank(f.roles) < rank(account.roles))
  }

  @Post('admin/photos/:id')
  @HttpCode(200)
  @RequirePermission('usuarios.administrar')
  async review(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const { autorizar, fecha } = fields(body)
    if (typeof autorizar !== 'boolean' || typeof fecha !== 'number') throw new BadRequestException('Indica si autorizas la foto.')
    await manageable(this.db, account, id)
    await this.db.$transaction(async tx => {
      // La fecha asegura que se decide sobre la imagen que se vio y no sobre otra enviada después.
      const found = await tx.fotoPerfil.updateMany({ where: { usuarioId: id, vigente: false, rechazada: false, fecha: new Date(fecha) }, data: { rechazada: !autorizar } })
      if (!found.count) throw new NotFoundException('Esta foto ya no espera autorización. Vuelve a cargar la lista.')
      if (autorizar) {
        await tx.fotoPerfil.deleteMany({ where: { usuarioId: id, vigente: true } })
        await tx.fotoPerfil.update({ where: key(id, false), data: { vigente: true, fecha: new Date() } })
      }
      await tx.eventoAuditoria.create({ data: { actorId: account.id, accion: autorizar ? 'autorizar-foto' : 'rechazar-foto', entidad: 'usuario', entidadId: id } })
    })
    return this.pending(account)
  }
}
