import {
  BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Post, Put, Query,
} from '@nestjs/common'
import { randomBytes } from 'node:crypto'
import { Database } from '../database.js'
import type { Prisma } from '../generated/prisma/client.js'
import { isDuplicate } from '../errors.js'
import { emailPattern, friendlyPassword, requiredCode, searchIds } from '../identity/access-id.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { credentialFor } from '../identity/passwords.js'
import { decrypt, vaultEnabled } from '../identity/vault.js'
import { fields, requiredText } from '../validation.js'
import { assignableRoles, canGrant, manageable, permissions, rank, roleLabels } from './rules.js'

// Clave temporal legible, sin caracteres que se confundan (0/O, 1/l).
const temporaryPassword = () => [...randomBytes(12)].map(b => 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 55]).join('')

const userSelect = {
  id: true, nombre: true, email: true, codigo: true, estado: true, silenciado: true, createdAt: true,
  roles: { select: { rol: { select: { codigo: true, permisos: { select: { permiso: { select: { codigo: true } } } } } } } },
  fotos: { where: { vigente: true }, select: { fecha: true } },
  permisos: { select: { permiso: { select: { codigo: true } }, createdAt: true, autor: { select: { nombre: true } } } },
} as const

type Row = Prisma.UsuarioGetPayload<{ select: typeof userSelect }>

@Controller('admin')
export class UsersController {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** Lo que la cuenta puede asignar: roles por debajo del suyo y el catálogo de permisos. */
  @Get('catalog')
  @RequirePermission('usuarios.ver')
  catalog(@CurrentAccount() account: Account) {
    return {
      roles: assignableRoles(account).map(codigo => ({ codigo, etiqueta: roleLabels[codigo] })),
      permisos: Object.entries(permissions).map(([codigo, p]) => ({ codigo, ...p, otorgable: canGrant(account, codigo) })),
      acciones: {
        administrar: account.permisos.includes('usuarios.administrar'),
        silenciar: account.permisos.includes('usuarios.silenciar'),
        suspender: account.permisos.includes('usuarios.suspender'),
        otorgar: account.permisos.includes('permisos.otorgar'),
        // Solo la superadministración ve las credenciales y define una clave elegida para otra cuenta.
        asignarClave: rank(account.roles) >= 3 && account.permisos.includes('usuarios.administrar'),
        verCredenciales: rank(account.roles) >= 3 && account.permisos.includes('usuarios.administrar'),
      },
    }
  }

  /** Cuántas cuentas hay de cada tipo. */
  @Get('users/summary')
  @RequirePermission('usuarios.ver')
  async summary() {
    const rol = (codigo: string) => this.db.usuario.count({ where: { roles: { some: { rol: { codigo } } } } })
    const [todas, docentes, estudiantes, administrativos, silenciadas, suspendidas] = await Promise.all([
      this.db.usuario.count(), rol('profesor'), rol('estudiante'), rol('administrador'),
      this.db.usuario.count({ where: { silenciado: true } }), this.db.usuario.count({ where: { estado: 'deshabilitado' } }),
    ])
    return { todas, docentes, estudiantes, administrativos, silenciadas, suspendidas }
  }

  @Get('users')
  @RequirePermission('usuarios.ver')
  async list(@CurrentAccount() account: Account, @Query('q') q?: string, @Query('rol') rol?: string, @Query('estado') estado?: string,
    @Query('pagina') pagina?: string, @Query('porPagina') porPagina?: string) {
    const text = typeof q === 'string' ? q.trim().slice(0, 80) : ''
    const entero = (v: unknown, max: number, porDefecto: number) => /^\d{1,6}$/.test(String(v ?? '')) ? Math.min(max, Math.max(1, Number(v))) : porDefecto
    const take = entero(porPagina, 300, 50), page = entero(pagina, 100_000, 1)
    const where: Prisma.UsuarioWhereInput = {
        ...(text && { id: { in: await searchIds(this.db, text) } }),
        ...(rol && rol in roleLabels && { roles: { some: { rol: { codigo: rol } } } }),
        ...(estado === 'silenciado' ? { silenciado: true } : estado === 'suspendido' ? { estado: 'deshabilitado' } : {}),
    }
    const [total, users] = await Promise.all([
      this.db.usuario.count({ where }),
      this.db.usuario.findMany({ where, select: userSelect, orderBy: [{ nombre: 'asc' }, { id: 'asc' }], take, skip: (page - 1) * take }),
    ])
    return { total, pagina: page, paginas: Math.max(1, Math.ceil(total / take)), usuarios: users.map(user => this.present(user, account)) }
  }

  @Post('users')
  @RequirePermission('usuarios.administrar')
  async create(@Body() body: unknown, @CurrentAccount() account: Account) {
    const data = this.accountData(body, account)
    const clave = data.rol === 'estudiante' ? friendlyPassword() : temporaryPassword()
    try {
      const user = await this.db.usuario.create({
        data: { nombre: data.nombre, email: data.email, codigo: data.codigo, ...await credentialFor(clave), roles: { create: { rol: { connect: { codigo: data.rol } } } } },
        select: userSelect,
      })
      await this.audit(account, 'crear', user.id, data.rol)
      // La clave temporal solo se devuelve aquí; no se guarda en claro.
      return { usuario: this.present(user, account), claveTemporal: clave }
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('Ya hay una cuenta con ese correo o código.')
      throw error
    }
  }

  @Patch('users/:id')
  @RequirePermission('usuarios.administrar')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    await manageable(this.db, account, id)
    const data = this.accountData(body, account)
    try {
      const user = await this.db.$transaction(async tx => {
        await tx.usuarioRol.deleteMany({ where: { usuarioId: id } })
        return tx.usuario.update({
          where: { id }, select: userSelect,
          data: { nombre: data.nombre, email: data.email, codigo: data.codigo, roles: { create: { rol: { connect: { codigo: data.rol } } } } },
        })
      })
      await this.audit(account, 'editar', id, data.rol)
      return this.present(user, account)
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('Ya hay una cuenta con ese correo o código.')
      throw error
    }
  }

  /** Nueva clave temporal. Cierra las sesiones abiertas. */
  @Post('users/:id/password')
  @HttpCode(200)
  @RequirePermission('usuarios.administrar')
  async resetPassword(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const { roles } = await manageable(this.db, account, id)
    const clave = roles.includes('estudiante') ? friendlyPassword() : temporaryPassword()
    await this.db.$transaction([
      this.db.usuario.update({ where: { id }, data: await credentialFor(clave) }),
      this.db.sesion.deleteMany({ where: { usuarioId: id } }),
    ])
    await this.audit(account, 'restablecer-clave', id)
    return { claveTemporal: clave }
  }

  /**
   * Credenciales de un perfil (correo y clave), solo para la superadministración. La clave sale de su copia cifrada;
   * cada consulta queda en el historial. Si la cuenta aún no tiene copia (se creó antes de guardarlas y no ha
   * vuelto a entrar), la clave llega nula.
   */
  @Get('users/:id/credentials')
  @RequirePermission('usuarios.administrar')
  async credentials(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    if (rank(account.roles) < 3) throw new ForbiddenException('Solo la superadministración puede ver las credenciales.')
    await manageable(this.db, account, id)
    const user = await this.db.usuario.findUniqueOrThrow({ where: { id }, select: { email: true, codigo: true, claveCifrada: true } })
    await this.audit(account, 'ver-clave', id)
    return { email: user.email, codigo: user.codigo, clave: decrypt(user.claveCifrada), disponible: vaultEnabled() }
  }

  /**
   * La superadministración define la clave de un perfil. Cierra las sesiones abiertas.
   */
  @Put('users/:id/password')
  @HttpCode(200)
  @RequirePermission('usuarios.administrar')
  async setPassword(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    if (rank(account.roles) < 3) throw new ForbiddenException('Solo la superadministración puede definir la clave de otra cuenta.')
    await manageable(this.db, account, id)
    const clave = fields(body).clave
    if (typeof clave !== 'string' || clave.length < 10 || clave.length > 128) throw new BadRequestException('La clave debe tener entre 10 y 128 caracteres.')
    await this.db.$transaction([
      this.db.usuario.update({ where: { id }, data: await credentialFor(clave) }),
      this.db.sesion.deleteMany({ where: { usuarioId: id } }),
    ])
    await this.audit(account, 'asignar-clave', id)
    return { guardado: true }
  }

  /** Silenciar: puede entrar, pero no enviar mensajes. */
  @Post('users/:id/silence')
  @HttpCode(200)
  @RequirePermission('usuarios.silenciar')
  async silence(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const { silenciado } = fields(body)
    if (typeof silenciado !== 'boolean') throw new BadRequestException('Indica si la cuenta queda silenciada.')
    await manageable(this.db, account, id)
    const user = await this.db.usuario.update({ where: { id }, data: { silenciado }, select: userSelect })
    await this.audit(account, silenciado ? 'silenciar' : 'quitar-silencio', id)
    return this.present(user, account)
  }

  /** Suspender: no puede entrar. Cierra sus sesiones al instante. */
  @Post('users/:id/status')
  @HttpCode(200)
  @RequirePermission('usuarios.suspender')
  async status(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const { estado } = fields(body)
    if (estado !== 'habilitado' && estado !== 'deshabilitado') throw new BadRequestException('El estado es habilitado o deshabilitado.')
    await manageable(this.db, account, id)
    const [user] = await this.db.$transaction([
      this.db.usuario.update({ where: { id }, data: { estado }, select: userSelect }),
      ...(estado === 'deshabilitado' ? [this.db.sesion.deleteMany({ where: { usuarioId: id } })] : []),
    ])
    await this.audit(account, estado === 'deshabilitado' ? 'suspender' : 'reactivar', id)
    return this.present(user, account)
  }

  @Put('users/:id/permissions/:code')
  @RequirePermission('permisos.otorgar')
  async grant(@Param('id', ParseUUIDPipe) id: string, @Param('code') code: string, @CurrentAccount() account: Account) {
    if (!canGrant(account, code)) throw new BadRequestException('No puedes otorgar ese permiso.')
    await manageable(this.db, account, id)
    const permiso = await this.db.permiso.findUniqueOrThrow({ where: { codigo: code }, select: { id: true } })
    await this.db.usuarioPermiso.upsert({
      where: { usuarioId_permisoId: { usuarioId: id, permisoId: permiso.id } },
      create: { usuarioId: id, permisoId: permiso.id, otorgadoPor: account.id }, update: {},
    })
    await this.audit(account, 'otorgar-permiso', id, code)
    return this.present(await this.db.usuario.findUniqueOrThrow({ where: { id }, select: userSelect }), account)
  }

  @Delete('users/:id/permissions/:code')
  @RequirePermission('permisos.otorgar')
  async revoke(@Param('id', ParseUUIDPipe) id: string, @Param('code') code: string, @CurrentAccount() account: Account) {
    if (!canGrant(account, code)) throw new BadRequestException('No puedes retirar ese permiso.')
    await manageable(this.db, account, id)
    await this.db.usuarioPermiso.deleteMany({ where: { usuarioId: id, permiso: { codigo: code } } })
    await this.audit(account, 'retirar-permiso', id, code)
    return this.present(await this.db.usuario.findUniqueOrThrow({ where: { id }, select: userSelect }), account)
  }

  private accountData(body: unknown, account: Account) {
    const value = fields(body)
    const nombre = requiredText(value.nombre, 80, 'Escribe un nombre de hasta 80 caracteres.')
    if (typeof value.rol !== 'string' || !assignableRoles(account).includes(value.rol)) throw new BadRequestException('Elige un rol que puedas asignar.')
    // El código es solo de estudiantes; con él, el correo es opcional.
    const codigo = value.rol === 'estudiante' && value.codigo ? requiredCode(value.codigo) : null
    const email = codigo && !value.email ? null : requiredText(value.email, 254, 'Escribe un correo válido.').toLowerCase()
    if (email && !emailPattern.test(email)) throw new BadRequestException('Escribe un correo válido.')
    return { nombre, email, codigo, rol: value.rol }
  }

  private present(user: Row, account: Account) {
    const roles = user.roles.map(r => r.rol.codigo)
    return {
      id: user.id, nombre: user.nombre, email: user.email, codigo: user.codigo, estado: user.estado, silenciado: user.silenciado, creado: user.createdAt,
      foto: user.fotos[0] ? +user.fotos[0].fecha : null,
      roles, permisosRol: [...new Set(user.roles.flatMap(r => r.rol.permisos.map(p => p.permiso.codigo)))],
      permisosDirectos: user.permisos.map(p => ({ codigo: p.permiso.codigo, fecha: p.createdAt, autor: p.autor.nombre })),
      gestionable: user.id !== account.id && rank(roles) < rank(account.roles),
    }
  }

  private audit(account: Account, accion: string, entidadId: string, detalle?: string) {
    return this.db.eventoAuditoria.create({ data: { actorId: account.id, accion, entidad: 'usuario', entidadId, detalle } })
  }
}
