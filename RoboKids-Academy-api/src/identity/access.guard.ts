import {
  CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, SetMetadata, UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { Request } from 'express'
import { AuthService, type Account } from './auth.service.js'

export const cookieName = 'rk_session'
export type AccountRequest = Request & { account: Account }

export const Public = () => SetMetadata('public', true)
export const RequirePermission = (code: string) => SetMetadata('permission', code)
export const CurrentAccount = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AccountRequest>().account,
)

export const sessionToken = (request: Request) =>
  /(?:^|;\s*)rk_session=([a-f0-9]{64})(?:;|$)/.exec(request.headers.cookie ?? '')?.[1]

// Guarda global: toda ruta exige sesión salvo las marcadas con @Public().
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthService) private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()]
    if (this.reflector.getAllAndOverride<boolean>('public', targets)) return true
    const request = context.switchToHttp().getRequest<AccountRequest>()
    const account = await this.auth.accountFor(sessionToken(request))
    if (!account) throw new UnauthorizedException('Inicia sesión para continuar.')
    request.account = account
    const permission = this.reflector.getAllAndOverride<string>('permission', targets)
    if (permission && !account.permisos.includes(permission)) {
      throw new ForbiddenException('No tienes permiso para esta operación.')
    }
    return true
  }
}
