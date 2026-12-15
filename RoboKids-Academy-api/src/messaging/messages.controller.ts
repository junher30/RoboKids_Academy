import {
  BadRequestException, Body, Controller, ForbiddenException, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Query,
} from '@nestjs/common'
import { Database } from '../database.js'
import { searchIds } from '../identity/access-id.js'
import { CurrentAccount } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { fields, requiredId, requiredText } from '../validation.js'
import { puedeEscribir, tipoDe, tipoLabels } from './rules.js'

const persona = { select: { id: true, nombre: true, roles: { select: { rol: { select: { codigo: true } } } } } } as const
type Persona = { id: string; nombre: string; roles: { rol: { codigo: string } }[] }
const codes = (p: Persona) => p.roles.map(r => r.rol.codigo)
const show = (p: Persona) => {
  const tipo = tipoDe(codes(p))
  return { id: p.id, nombre: p.nombre, tipo: tipo ? tipoLabels[tipo] : null }
}

// Bandeja de entrada de cada persona. Solo quien envía y quien recibe ven un mensaje.
@Controller('messages')
export class MessagesController {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** Personas a las que la cuenta puede escribir: las primeras 30 que coinciden con la búsqueda. */
  @Get('contacts')
  async contacts(@CurrentAccount() account: Account, @Query('q') q?: string) {
    const text = typeof q === 'string' ? q.trim().slice(0, 80) : ''
    const people = await this.db.usuario.findMany({
      where: { id: { not: account.id, ...(text && { in: await searchIds(this.db, text) }) }, estado: 'habilitado' }, ...persona, orderBy: { nombre: 'asc' },
    })
    const allowed = people.filter(p => puedeEscribir(account.roles, codes(p)))
    return { total: allowed.length, personas: allowed.slice(0, 30).map(show) }
  }

  @Get()
  async list(@CurrentAccount() account: Account, @Query('carpeta') carpeta?: string) {
    const enviados = carpeta === 'enviados'
    if (carpeta !== undefined && carpeta !== 'enviados' && carpeta !== 'recibidos') throw new BadRequestException('La carpeta es «recibidos» o «enviados».')
    const [mensajes, sinLeer] = await Promise.all([
      this.db.mensaje.findMany({
        where: enviados ? { remitenteId: account.id } : { destinatarioId: account.id },
        select: { id: true, asunto: true, createdAt: true, leidoAt: true, remitente: persona, destinatario: persona },
        orderBy: { createdAt: 'desc' }, take: 200,
      }),
      this.db.mensaje.count({ where: { destinatarioId: account.id, leidoAt: null } }),
    ])
    return {
      sinLeer,
      mensajes: mensajes.map(m => ({ id: m.id, asunto: m.asunto, fecha: m.createdAt, leido: m.leidoAt !== null, de: show(m.remitente), para: show(m.destinatario) })),
    }
  }

  /** Abre un mensaje; si la cuenta es quien lo recibe, queda leído. */
  @Get(':id')
  async open(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const m = await this.db.mensaje.findUnique({
      where: { id },
      select: {
        id: true, asunto: true, cuerpo: true, createdAt: true, leidoAt: true, remitente: persona, destinatario: persona,
        respuestaA: { select: { id: true, asunto: true, cuerpo: true, createdAt: true, remitente: { select: { nombre: true } } } },
      },
    })
    if (!m || (m.remitente.id !== account.id && m.destinatario.id !== account.id)) throw new NotFoundException('Este mensaje no existe.')
    if (m.destinatario.id === account.id && !m.leidoAt) await this.db.mensaje.update({ where: { id }, data: { leidoAt: new Date() } })
    const otro = m.remitente.id === account.id ? m.destinatario : m.remitente
    return {
      id: m.id, asunto: m.asunto, cuerpo: m.cuerpo, fecha: m.createdAt, de: show(m.remitente), para: show(m.destinatario),
      enviado: m.remitente.id === account.id,
      // Se puede responder mientras la regla de comunicación lo permita.
      respondible: puedeEscribir(account.roles, codes(otro)),
      respuestaA: m.respuestaA && { id: m.respuestaA.id, asunto: m.respuestaA.asunto, cuerpo: m.respuestaA.cuerpo, fecha: m.respuestaA.createdAt, de: m.respuestaA.remitente.nombre },
    }
  }

  @Post()
  async send(@Body() body: unknown, @CurrentAccount() account: Account) {
    if (account.silenciado) throw new ForbiddenException('Tu cuenta está silenciada: no puedes enviar mensajes.')
    const data = fields(body)
    const para = requiredId(data.para, 'Elige a quién escribir.')
    const asunto = requiredText(data.asunto, 120, 'Escribe un asunto de hasta 120 caracteres.')
    const cuerpo = requiredText(data.cuerpo, 4000, 'Escribe un mensaje de hasta 4000 caracteres.')
    const respuestaA = data.respuestaA === undefined || data.respuestaA === null ? null : requiredId(data.respuestaA, 'El mensaje que respondes no es válido.')
    const destinatario = await this.db.usuario.findFirst({ where: { id: para, estado: 'habilitado' }, ...persona })
    if (!destinatario || destinatario.id === account.id) throw new NotFoundException('No existe esa persona.')
    if (!puedeEscribir(account.roles, codes(destinatario))) {
      throw new ForbiddenException('No puedes escribir a esta persona: los estudiantes escriben a docentes y administración; los docentes, a administración y estudiantes; la administración, a docentes y estudiantes.')
    }
    if (respuestaA) {
      // Solo se responde un mensaje de la misma conversación entre las dos personas.
      const original = await this.db.mensaje.findFirst({ where: { id: respuestaA, OR: [
        { remitenteId: account.id, destinatarioId: para }, { remitenteId: para, destinatarioId: account.id },
      ] } })
      if (!original) throw new NotFoundException('El mensaje que respondes no existe.')
    }
    const m = await this.db.mensaje.create({ data: { remitenteId: account.id, destinatarioId: para, asunto, cuerpo, respuestaAId: respuestaA } })
    return { id: m.id }
  }
}
