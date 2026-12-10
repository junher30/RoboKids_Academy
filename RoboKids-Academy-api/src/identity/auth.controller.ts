import { BadRequestException, Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common'
import type { CookieOptions, Request, Response } from 'express'
import { CurrentAccount, Public, cookieName, sessionToken } from './access.guard.js'
import { AuthService, type Account } from './auth.service.js'

const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  path: '/v1',
  secure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true',
})

@Controller()
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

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
      throw new BadRequestException('Indica tu correo y contraseña.')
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
}
