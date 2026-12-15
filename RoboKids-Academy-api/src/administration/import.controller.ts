import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, HttpCode, Inject, NotFoundException, Post } from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import { isAdmin } from '../academics/academic.js'
import { Database } from '../database.js'
import { isDuplicate } from '../errors.js'
import { accessOf, codeHelp, emailPattern, friendlyPassword, normalCode, plain, validCode } from '../identity/access-id.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { credentialFor, type Credential } from '../identity/passwords.js'
import { decrypt } from '../identity/vault.js'
import { fields, requiredId } from '../validation.js'
import { rank } from './rules.js'

const maxRows = 2000
/** «3.° A», «3°A» y «3a» son el mismo curso. */
const courseKey = (nombre: string) => plain(nombre).replace(/[^a-z0-9]/g, '')
type Row = { fila: number; nombre: string; codigo: string; correo: string; curso: string; cursoId: string; estado: 'nueva' | 'existente' | 'error'; mensaje: string }

/** Alta de estudiantes por lista y fichas de acceso para imprimir. */
@Controller('admin/import')
@RequirePermission('usuarios.administrar')
export class ImportController {
  constructor(@Inject(Database) private readonly db: Database) {}

  /**
   * Revisa la lista y, con `confirmar`, crea las cuentas y la matrícula. Es todo o nada: con un error no se crea ninguna.
   * Los códigos que ya existen se omiten, así la misma lista se puede volver a subir con estudiantes nuevos.
   */
  @Post('students')
  @HttpCode(200)
  async students(@Body() body: unknown, @CurrentAccount() account: Account) {
    if (!isAdmin(account)) throw new ForbiddenException('No tienes permiso para matricular estudiantes.')
    const { filas, confirmar } = fields(body)
    if (!Array.isArray(filas) || !filas.length) throw new BadRequestException('La lista no tiene estudiantes.')
    if (filas.length > maxRows) throw new BadRequestException(`La lista tiene más de ${maxRows} estudiantes. Divídela en varias.`)
    const rows = await this.check(filas)
    const nuevas = rows.filter(r => r.estado === 'nueva'), errores = rows.filter(r => r.estado === 'error')
    const resumen = { nuevas: nuevas.length, existentes: rows.filter(r => r.estado === 'existente').length, errores: errores.length }
    if (confirmar !== true) return { ...resumen, filas: rows.map(({ cursoId: _, ...r }) => r), fichas: null }
    if (errores.length) throw new BadRequestException('Corrige los errores de la lista antes de crear las cuentas.')
    if (!nuevas.length) throw new BadRequestException('Todos los estudiantes de la lista ya tienen cuenta.')

    const rol = await this.db.rol.findUniqueOrThrow({ where: { codigo: 'estudiante' }, select: { id: true } })
    const cuentas: (Row & { id: string; clave: string; credential: Credential })[] = []
    // En tandas cortas: el hash es costoso a propósito y así quienes entran mientras tanto no esperan.
    for (let i = 0; i < nuevas.length; i += 3) {
      cuentas.push(...await Promise.all(nuevas.slice(i, i + 3).map(async r => {
        const clave = friendlyPassword()
        return { ...r, id: randomUUID(), clave, credential: await credentialFor(clave) }
      })))
    }
    try {
      await this.db.$transaction([
        this.db.usuario.createMany({ data: cuentas.map(c => ({ id: c.id, nombre: c.nombre, codigo: c.codigo, email: c.correo || null, ...c.credential })) }),
        this.db.usuarioRol.createMany({ data: cuentas.map(c => ({ usuarioId: c.id, rolId: rol.id })) }),
        this.db.matricula.createMany({ data: cuentas.map(c => ({ estudianteId: c.id, cursoId: c.cursoId })) }),
        this.db.eventoAuditoria.create({ data: { actorId: account.id, accion: 'importar-estudiantes', entidad: 'importacion', entidadId: randomUUID(), detalle: String(cuentas.length) } }),
      ])
    } catch (error) {
      throw isDuplicate(error) ? new ConflictException('Otra persona creó alguna de estas cuentas al mismo tiempo. Revisa la lista otra vez.') : error
    }
    // Las claves se devuelven solo aquí, para imprimir las fichas.
    return { ...resumen, filas: [], fichas: cuentas.map(c => ({ nombre: c.nombre, acceso: c.codigo, curso: c.curso, clave: c.clave })) }
  }

  /** Fichas de un curso, para volver a imprimirlas. Solo la superadministración, y queda en el historial. */
  @Post('slips')
  @HttpCode(200)
  async slips(@Body() body: unknown, @CurrentAccount() account: Account) {
    if (rank(account.roles) < 3) throw new ForbiddenException('Solo la superadministración puede ver las claves.')
    const cursoId = requiredId(fields(body).cursoId, 'Elige un curso.')
    const curso = await this.db.curso.findUnique({ where: { id: cursoId }, select: { nombre: true, matriculas: {
      where: { estudiante: { estado: 'habilitado' } }, orderBy: { estudiante: { nombre: 'asc' } },
      select: { estudiante: { select: { nombre: true, email: true, codigo: true, claveCifrada: true, roles: { select: { rol: { select: { codigo: true } } } } } } },
    } } })
    if (!curso) throw new NotFoundException('Este curso no existe.')
    await this.db.eventoAuditoria.create({ data: { actorId: account.id, accion: 'imprimir-fichas', entidad: 'curso', entidadId: cursoId, detalle: curso.nombre } })
    return curso.matriculas.map(m => m.estudiante).filter(e => rank(e.roles.map(r => r.rol.codigo)) === 1)
      .map(e => ({ nombre: e.nombre, acceso: accessOf(e), curso: curso.nombre, clave: decrypt(e.claveCifrada) }))
  }

  private async check(filas: unknown[]): Promise<Row[]> {
    const text = (v: unknown) => typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, 300) : ''
    const leidas = filas.map((f, i) => {
      const r = (f ?? {}) as Record<string, unknown>
      return { fila: Number.isInteger(r.fila) ? r.fila as number : i + 2, nombre: text(r.nombre), codigo: normalCode(text(r.codigo)), correo: text(r.correo).toLowerCase(), curso: text(r.curso) }
    })
    const [cursos, porCodigo, porCorreo, sinCodigo] = await Promise.all([
      this.db.curso.findMany({ select: { id: true, nombre: true } }),
      this.db.usuario.findMany({ where: { codigo: { in: leidas.map(r => r.codigo) } }, select: { codigo: true, nombre: true } }),
      this.db.usuario.findMany({ where: { email: { in: leidas.map(r => r.correo).filter(Boolean) } }, select: { email: true } }),
      this.db.usuario.findMany({ where: { codigo: null, roles: { some: { rol: { codigo: 'estudiante' } } } }, select: { nombre: true } }),
    ])
    const existentes = new Map(porCodigo.map(u => [u.codigo!, u.nombre])), correos = new Set(porCorreo.map(u => u.email)), nombres = new Set(sinCodigo.map(u => plain(u.nombre)))
    const codigos = new Map<string, number>(), vistos = new Set<string>()
    return leidas.map(r => {
      const iguales = cursos.filter(c => courseKey(c.nombre) === courseKey(r.curso))
      const curso = cursos.find(c => c.nombre === r.curso) ?? (iguales.length === 1 ? iguales[0] : undefined)
      const base = { ...r, curso: curso?.nombre ?? r.curso, cursoId: curso?.id ?? '' }
      const fail = (mensaje: string): Row => ({ ...base, estado: 'error', mensaje })
      if (!r.nombre || r.nombre.length > 80) return fail('Falta el nombre, o tiene más de 80 caracteres.')
      if (!validCode(r.codigo)) return fail(r.codigo ? codeHelp : 'Falta el código.')
      const antes = codigos.get(r.codigo)
      codigos.set(r.codigo, antes ?? r.fila)
      if (antes !== undefined) return fail(`El código ya está en la fila ${antes}.`)
      const actual = existentes.get(r.codigo)
      if (actual !== undefined) return plain(actual) === plain(r.nombre) ? { ...base, estado: 'existente', mensaje: 'Ya tiene cuenta; no cambia.' } : fail(`El código ya es de ${actual}.`)
      if (!curso) return fail(!r.curso ? 'Falta el curso.' : iguales.length > 1 ? 'Hay varios cursos parecidos; escribe el nombre exacto.' : 'El curso no existe. Créalo en «Estructura académica».')
      if (r.correo) {
        if (r.correo.length > 254 || !emailPattern.test(r.correo)) return fail('El correo no es válido.')
        if (correos.has(r.correo) || vistos.has(r.correo)) return fail('El correo ya está en uso.')
        vistos.add(r.correo)
      }
      return { ...base, estado: 'nueva', mensaje: nombres.has(plain(r.nombre)) ? 'Revisa: ya hay un estudiante con este nombre, sin código.' : '' }
    })
  }
}
