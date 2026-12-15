import { byAccess } from './access-id.js'
import { HttpException, Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { createHash, randomBytes } from 'node:crypto'
import { Database } from '../database.js'
import { checkPassword } from './passwords.js'
import { encrypt } from './vault.js'

export type Account = { id: string; nombre: string; email: string | null; codigo: string | null; roles: string[]; permisos: string[]; silenciado: boolean; /** Versión de la foto de perfil vigente; nula si no tiene. */ foto: number | null }

const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex')

function setting(name: string, fallback: number) {
  const value = Number(process.env[name] || fallback)
  if (!Number.isFinite(value) || value <= 0) throw new Error(name + ' debe ser un número positivo')
  return value
}

const limits = {
  windowMs: setting('LOGIN_WINDOW_MINUTES', 15) * 60_000,
  pair: setting('LOGIN_MAX_PER_ACCOUNT_AND_IP', 5),
  account: setting('LOGIN_MAX_PER_ACCOUNT', 25),
  ip: setting('LOGIN_MAX_PER_IP', 1000),
}

@Injectable()
export class AuthService {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** `access` es el correo o el código. */
  async login(access: string, password: string, remember: boolean, ip: string) {
    const where = byAccess(access)
    const user = await this.db.usuario.findFirst({ where })
    // Los intentos se cuentan por cuenta: entrar por correo y por código no da el doble de intentos.
    const email = user ? user.email ?? user.codigo! : where.email ?? where.codigo!
    const attempt = await this.reserveAttempt(email, ip)
    const valid = await checkPassword(user?.passwordHash, password)
    // La misma respuesta para correo, contraseña o estado evita revelar qué dato falló.
    if (!user || !valid || user.estado !== 'habilitado') {
      throw new UnauthorizedException('Los datos no son correctos. Revisa tu correo o código y tu contraseña.')
    }

    // Las cuentas anteriores a la copia cifrada la obtienen al entrar, único momento en que se conoce su clave.
    if (!user.claveCifrada) {
      const claveCifrada = encrypt(password)
      if (claveCifrada) await this.db.usuario.update({ where: { id: user.id }, data: { claveCifrada } })
    }

    const token = randomBytes(32).toString('hex')
    const seconds = remember ? 7 * 86_400 : 8 * 3_600
    await this.db.$transaction([
      this.db.intentoAcceso.deleteMany({ where: { OR: [{ id: attempt }, { email, ip }] } }),
      this.db.sesion.deleteMany({ where: { usuarioId: user.id, expiraAt: { lte: new Date() } } }),
      this.db.sesion.create({
        data: { tokenHash: tokenHash(token), usuarioId: user.id, expiraAt: new Date(Date.now() + seconds * 1000) },
      }),
    ])
    return { token, seconds, account: (await this.accountFor(token))! }
  }

  async logout(token: string | undefined) {
    if (token) await this.db.sesion.deleteMany({ where: { tokenHash: tokenHash(token) } })
  }

  async accountFor(token: string | undefined): Promise<Account | null> {
    if (!token) return null
    const session = await this.db.sesion.findFirst({
      where: { tokenHash: tokenHash(token), expiraAt: { gt: new Date() }, usuario: { estado: 'habilitado' } },
      include: {
        usuario: { include: {
          roles: { include: { rol: { include: { permisos: { include: { permiso: true } } } } } },
          permisos: { include: { permiso: true } },
          fotos: { where: { vigente: true }, select: { fecha: true } },
        } },
      },
    })
    if (!session) return null
    const { id, nombre, email, codigo, roles, permisos, silenciado, fotos } = session.usuario
    return {
      id, nombre, email, codigo, silenciado, foto: fotos[0] ? +fotos[0].fecha : null,
      roles: roles.map(r => r.rol.codigo),
      // Los del rol más los otorgados a la persona.
      permisos: [...new Set([...roles.flatMap(r => r.rol.permisos.map(p => p.permiso.codigo)), ...permisos.map(p => p.permiso.codigo)])],
    }
  }

  // El intento se registra antes de verificar: así las solicitudes simultáneas también cuentan.
  private async reserveAttempt(email: string, ip: string) {
    const since = new Date(Date.now() - limits.windowMs)
    await this.db.intentoAcceso.deleteMany({ where: { createdAt: { lt: since } } })
    const { id } = await this.db.intentoAcceso.create({ data: { email, ip } })
    const recent = { createdAt: { gte: since } }
    const [pair, account, fromIp] = await Promise.all([
      this.db.intentoAcceso.count({ where: { email, ip, ...recent } }),
      this.db.intentoAcceso.count({ where: { email, ...recent } }),
      this.db.intentoAcceso.count({ where: { ip, ...recent } }),
    ])
    if (pair > limits.pair || account > limits.account || fromIp > limits.ip) {
      // Un intento rechazado no prolonga el bloqueo.
      await this.db.intentoAcceso.deleteMany({ where: { id } })
      throw new HttpException('Demasiados intentos. Espera unos minutos.', 429)
    }
    return id
  }
}
