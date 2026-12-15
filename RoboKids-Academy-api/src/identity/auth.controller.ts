import { createHash } from 'node:crypto'
import { BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common'
import type { CookieOptions, Request, Response } from 'express'
import { CurrentAccount, Public, cookieName, sessionToken } from './access.guard.js'
import { AuthService, type Account } from './auth.service.js'
import { checkPassword, credentialFor } from './passwords.js'
import { rank } from '../administration/rules.js'
import { Database } from '../database.js'

const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  path: '/v1',
  secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true',
})

@Controller()
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService, @Inject(Database) private readonly db: Database) {}

  @Public()
  @Get('health')
  health() {
    return { status: 'ok' }
  }

  @Public()
  @Post('auth/login')
  @HttpCode(200)
  async login(@Body() body: unknown, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const { email, password, remember } = (body ?? {}) as Record<string, unknown>
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password
      || email.length > 254 || password.length > 256) {
      throw new BadRequestException('Indica tu correo o código y tu contraseña.')
    }
    const result = await this.auth.login(email, password, remember === true, request.ip ?? 'desconocida')
    await this.auth.logout(sessionToken(request))
    response.cookie(cookieName, result.token, {
      ...cookieOptions(), ...(remember === true && { maxAge: result.seconds * 1000 }),
    })
    return result.account
  }

  @Public()
  @Post('auth/logout')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(sessionToken(request))
    response.clearCookie(cookieName, cookieOptions())
  }

  @Get('me')
  me(@CurrentAccount() account: Account) {
    return account
  }

  /** Cambiar la propia clave, solo la administración: la de estudiantes y docentes la define el colegio. Cierra las demás sesiones abiertas. */
  @Post('me/password')
  @HttpCode(204)
  async changePassword(@Body() body: unknown, @CurrentAccount() account: Account, @Req() request: Request) {
    if (rank(account.roles) < 2) throw new ForbiddenException('Tu clave la administra el colegio. Si la olvidaste o alguien más la conoce, pide una nueva a la administración.')
    const { actual, nueva } = (body ?? {}) as Record<string, unknown>
    if (typeof actual !== 'string' || typeof nueva !== 'string' || !actual || actual.length > 256) {
      throw new BadRequestException('Escribe tu clave actual y la nueva.')
    }
    if (nueva.length < 10 || nueva.length > 128) throw new BadRequestException('La clave nueva debe tener entre 10 y 128 caracteres.')
    if (nueva === actual) throw new BadRequestException('La clave nueva debe ser distinta de la actual.')
    const user = await this.db.usuario.findUniqueOrThrow({ where: { id: account.id }, select: { passwordHash: true } })
    if (!await checkPassword(user.passwordHash, actual)) throw new BadRequestException('La clave actual no es correcta.')
    const token = sessionToken(request)!
    const current = createHash('sha256').update(token).digest('hex')
    await this.db.$transaction([
      this.db.usuario.update({ where: { id: account.id }, data: await credentialFor(nueva) }),
      this.db.sesion.deleteMany({ where: { usuarioId: account.id, tokenHash: { not: current } } }),
      this.db.eventoAuditoria.create({ data: { actorId: account.id, accion: 'cambiar-clave', entidad: 'usuario', entidadId: account.id } }),
    ])
  }
}
