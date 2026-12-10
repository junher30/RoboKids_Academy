import {
  BadRequestException, Body, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Put, Query,
} from '@nestjs/common'
import { Database } from '../database.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'
import { fields, requiredId, requiredText } from '../validation.js'
import { cargaAccess, isAdmin, openPeriod, periodGrade, periodSelect } from './academic.js'

const value = (v: unknown) => Number(v)
const optionalDate = (v: unknown) => {
  if (v === null || v === undefined || v === '') return null
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new BadRequestException('La fecha no es válida.')
  return new Date(v + 'T00:00:00Z')
}
const weight = (v: unknown) => {
  if (!Number.isInteger(v) || (v as number) < 1 || (v as number) > 100) throw new BadRequestException('El peso va de 1 a 100.')
  return v as number
}

/** Plataforma escolar, fase 2: notas, notas parciales, logros, recomendaciones y plan de actividades. */
@Controller('academic')
export class AcademicController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get('periods')
  periods() {
    return this.db.periodo.findMany({ orderBy: [{ anio: 'desc' }, { numero: 'asc' }], select: periodSelect })
  }

  /** Todo lo académico del estudiante: por asignatura y periodo, sus notas, logros, recomendaciones y plan. */
  @Get('me')
  @RequirePermission('academico.consultar')
  async me(@CurrentAccount() account: Account) {
    const matricula = await this.db.matricula.findUnique({
      where: { estudianteId: account.id },
      select: { curso: { select: { id: true, nombre: true, director: { select: { nombre: true } } } } },
    })
    const periodos = await this.periods()
    if (!matricula) return { curso: null, periodos, asignaturas: [] }
    return { curso: { id: matricula.curso.id, nombre: matricula.curso.nombre, director: matricula.curso.director?.nombre ?? null }, periodos,
      asignaturas: await this.subjectsFor(matricula.curso.id, [account.id]).then(r => r.map(({ estudiantes, ...a }) => ({ ...a, ...estudiantes[0]! }))) }
  }

  /** Cargas que dicta el docente y cursos que dirige. */
  @Get('teaching')
  @RequirePermission('academico.calificar')
  async teaching(@CurrentAccount() account: Account) {
    const [cargas, cursos] = await Promise.all([
      this.db.carga.findMany({
        where: { docenteId: account.id }, orderBy: [{ curso: { nombre: 'asc' } }, { asignatura: { nombre: 'asc' } }],
        select: { id: true, intensidad: true, asignatura: { select: { nombre: true } }, curso: { select: { id: true, nombre: true, _count: { select: { matriculas: true } } } } },
      }),
      this.db.curso.findMany({ where: { directorId: account.id }, orderBy: { nombre: 'asc' }, select: { id: true, nombre: true } }),
    ])
    return {
      periodos: await this.periods(), dirige: cursos,
      cargas: cargas.map(c => ({ id: c.id, asignatura: c.asignatura.nombre, curso: c.curso.nombre, cursoId: c.curso.id, intensidad: c.intensidad, estudiantes: c.curso._count.matriculas })),
    }
  }

  /** Planilla de una carga en un periodo: estudiantes, actividades, notas, logros, recomendaciones y plan. */
  @Get('cargas/:id')
  async carga(@Param('id', ParseUUIDPipe) id: string, @Query('periodo') periodoId: string | undefined, @CurrentAccount() account: Account) {
    const { carga, access } = await cargaAccess(this.db, account, id)
    const periodo = await this.db.periodo.findUnique({ where: { id: requiredId(periodoId, 'Elige un periodo.') }, select: periodSelect })
    if (!periodo) throw new NotFoundException('Este periodo no existe.')
    const where = { cargaId: id, periodoId: periodo.id }
    const [estudiantes, items, logros, recomendaciones, plan] = await Promise.all([
      this.db.matricula.findMany({ where: { cursoId: carga.cursoId }, orderBy: { estudiante: { nombre: 'asc' } }, select: { estudiante: { select: { id: true, nombre: true } } } }),
      this.db.itemEvaluacion.findMany({ where, orderBy: [{ orden: 'asc' }, { nombre: 'asc' }], include: { notas: { select: { estudianteId: true, valor: true } } } }),
      this.db.logro.findMany({ where, orderBy: { orden: 'asc' }, select: { id: true, descripcion: true } }),
      this.db.recomendacion.findMany({ where, select: { estudianteId: true, tipo: true, texto: true } }),
      this.db.planActividad.findMany({ where, orderBy: { orden: 'asc' }, select: { id: true, semanas: true, actividad: true } }),
    ])
    return {
      id: carga.id, asignatura: carga.asignatura.nombre, curso: carga.curso.nombre, docente: carga.docente.nombre, intensidad: carga.intensidad,
      periodo, editable: access === 'editar' && !periodo.cerrado,
      items: items.map(({ notas, cargaId, periodoId, ...i }) => i),
      logros, plan,
      estudiantes: estudiantes.map(({ estudiante }) => {
        const valores = new Map(items.flatMap(i => i.notas.filter(n => n.estudianteId === estudiante.id).map(n => [i.id, value(n.valor)] as const)))
        const recs = recomendaciones.filter(r => r.estudianteId === estudiante.id)
        return {
          ...estudiante, notas: Object.fromEntries(valores), nota: periodGrade(items, valores),
          recomendaciones: { parcial: recs.find(r => r.tipo === 'parcial')?.texto ?? null, boletin: recs.find(r => r.tipo === 'boletin')?.texto ?? null },
        }
      }),
    }
  }

  @Post('cargas/:id/items')
  async addItem(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    await this.editable(account, id)
    const { periodoId, nombre, peso, fecha } = fields(body)
    const periodo = await openPeriod(this.db, requiredId(periodoId, 'Elige un periodo.'))
    const orden = await this.db.itemEvaluacion.count({ where: { cargaId: id, periodoId: periodo.id } })
    return this.db.itemEvaluacion.create({
      data: { cargaId: id, periodoId: periodo.id, nombre: requiredText(nombre, 80, 'Escribe el nombre de la actividad (hasta 80 caracteres).'), peso: weight(peso), fecha: optionalDate(fecha), orden },
      select: { id: true, nombre: true, peso: true, fecha: true, orden: true },
    })
  }

  @Patch('items/:id')
  async editItem(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const item = await this.item(account, id)
    const { nombre, peso, fecha } = fields(body)
    return this.db.itemEvaluacion.update({
      where: { id: item.id },
      data: {
        ...(nombre !== undefined && { nombre: requiredText(nombre, 80, 'Escribe el nombre de la actividad (hasta 80 caracteres).') }),
        ...(peso !== undefined && { peso: weight(peso) }), ...(fecha !== undefined && { fecha: optionalDate(fecha) }),
      },
      select: { id: true, nombre: true, peso: true, fecha: true, orden: true },
    })
  }

  @Delete('items/:id')
  @HttpCode(204)
  async deleteItem(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const item = await this.item(account, id)
    if (await this.db.notaParcial.count({ where: { itemId: id } })) throw new BadRequestException('Esta actividad ya tiene notas. Bórralas antes de eliminarla.')
    await this.db.itemEvaluacion.delete({ where: { id: item.id } })
  }

  /** Notas de una actividad: valor de 1,0 a 5,0, o nulo para borrarla. */
  @Put('items/:id/grades')
  async grades(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const item = await this.item(account, id)
    const { notas } = fields(body)
    if (!Array.isArray(notas) || notas.length > 80) throw new BadRequestException('Envía la lista de notas.')
    const enrolled = new Set((await this.db.matricula.findMany({ where: { cursoId: item.carga.cursoId }, select: { estudianteId: true } })).map(m => m.estudianteId))
    const changes = notas.map(n => {
      const { estudianteId, valor } = fields(n)
      if (typeof estudianteId !== 'string' || !enrolled.has(estudianteId)) throw new BadRequestException('Un estudiante no pertenece a este curso.')
      if (valor !== null && (typeof valor !== 'number' || valor < 1 || valor > 5 || Math.round(valor * 10) !== valor * 10)) throw new BadRequestException('Cada nota va de 1,0 a 5,0, con un decimal.')
      return { estudianteId, valor: valor as number | null }
    })
    await this.db.$transaction(changes.map(({ estudianteId, valor }) => valor === null
      ? this.db.notaParcial.deleteMany({ where: { itemId: id, estudianteId } })
      : this.db.notaParcial.upsert({
        where: { itemId_estudianteId: { itemId: id, estudianteId } },
        create: { itemId: id, estudianteId, valor, profesorId: account.id }, update: { valor, profesorId: account.id, fecha: new Date() },
      })))
    return { guardadas: changes.length }
  }

  /** Reemplaza los logros de la carga en el periodo, en el orden recibido. */
  @Put('cargas/:id/achievements')
  async achievements(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    await this.editable(account, id)
    const { periodoId, logros } = fields(body)
    const periodo = await openPeriod(this.db, requiredId(periodoId, 'Elige un periodo.'))
    if (!Array.isArray(logros) || logros.length > 12) throw new BadRequestException('Envía hasta 12 logros.')
    const textos = logros.map(l => requiredText(l, 400, 'Cada logro lleva un texto de hasta 400 caracteres.'))
    await this.db.$transaction([
      this.db.logro.deleteMany({ where: { cargaId: id, periodoId: periodo.id } }),
      this.db.logro.createMany({ data: textos.map((descripcion, orden) => ({ cargaId: id, periodoId: periodo.id, orden, descripcion })) }),
    ])
    return { logros: textos.length }
  }

  /** Recomendación parcial o de boletín para un estudiante. Un texto vacío la borra. */
  @Put('cargas/:id/recommendations')
  async recommendation(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const carga = await this.editable(account, id)
    const { periodoId, estudianteId, tipo, texto } = fields(body)
    const periodo = await openPeriod(this.db, requiredId(periodoId, 'Elige un periodo.'))
    if (tipo !== 'parcial' && tipo !== 'boletin') throw new BadRequestException('La recomendación es parcial o de boletín.')
    const estudiante = requiredId(estudianteId, 'Elige un estudiante.')
    if (!await this.db.matricula.findFirst({ where: { estudianteId: estudiante, cursoId: carga.cursoId } })) throw new BadRequestException('El estudiante no pertenece a este curso.')
    const key = { cargaId: id, periodoId: periodo.id, estudianteId: estudiante, tipo }
    if (typeof texto === 'string' && !texto.trim()) {
      await this.db.recomendacion.deleteMany({ where: key })
      return { texto: null }
    }
    const limpio = requiredText(texto, 600, 'La recomendación lleva hasta 600 caracteres.')
    await this.db.recomendacion.upsert({ where: { cargaId_periodoId_estudianteId_tipo: key }, create: { ...key, texto: limpio }, update: { texto: limpio, fecha: new Date() } })
    return { texto: limpio }
  }

  /** Reemplaza el plan de actividades de la carga en el periodo. */
  @Put('cargas/:id/plan')
  async plan(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    await this.editable(account, id)
    const { periodoId, actividades } = fields(body)
    const periodo = await openPeriod(this.db, requiredId(periodoId, 'Elige un periodo.'))
    if (!Array.isArray(actividades) || actividades.length > 30) throw new BadRequestException('Envía hasta 30 actividades.')
    const data = actividades.map((a, orden) => {
      const { semanas, actividad } = fields(a)
      return { cargaId: id, periodoId: periodo.id, orden, semanas: requiredText(semanas, 40, 'Indica las semanas (hasta 40 caracteres).'), actividad: requiredText(actividad, 200, 'Describe la actividad (hasta 200 caracteres).') }
    })
    await this.db.$transaction([this.db.planActividad.deleteMany({ where: { cargaId: id, periodoId: periodo.id } }), this.db.planActividad.createMany({ data })])
    return { actividades: data.length }
  }

  /**
   * Notas del curso por asignatura y periodo. El director y la administración ven todas las asignaturas del curso;
   * cualquier otro docente del curso, solo las que dicta.
   * Lo usan las vistas que aún no tienen módulo propio (boletines, reportes y panel de control) para leer notas reales.
   */
  @Get('courses/:id/summary')
  async summary(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const curso = await this.db.curso.findUnique({ where: { id }, select: { id: true, nombre: true, directorId: true, director: { select: { nombre: true } }, cargas: { select: { docenteId: true } } } })
    if (!curso || !(isAdmin(account) || curso.directorId === account.id || curso.cargas.some(c => c.docenteId === account.id))) throw new NotFoundException('Este curso no existe.')
    const estudiantes = await this.db.matricula.findMany({ where: { cursoId: id }, orderBy: { estudiante: { nombre: 'asc' } }, select: { estudianteId: true } })
    const todas = isAdmin(account) || curso.directorId === account.id
    return {
      curso: { id: curso.id, nombre: curso.nombre, director: curso.director?.nombre ?? null }, periodos: await this.periods(),
      asignaturas: await this.subjectsFor(id, estudiantes.map(e => e.estudianteId), todas ? undefined : account.id),
    }
  }

  // Asignaturas de un curso con el detalle académico de los estudiantes pedidos.
  private async subjectsFor(cursoId: string, ids: string[], docenteId?: string) {
    const [cargas, nombres] = await Promise.all([
      this.db.carga.findMany({
        where: { cursoId, ...(docenteId && { docenteId }) }, orderBy: { asignatura: { nombre: 'asc' } },
        select: {
          id: true, intensidad: true, asignatura: { select: { nombre: true, area: true } }, docente: { select: { nombre: true } },
          items: { orderBy: { orden: 'asc' }, select: { id: true, periodoId: true, nombre: true, peso: true, fecha: true, notas: { where: { estudianteId: { in: ids } }, select: { estudianteId: true, valor: true } } } },
          logros: { orderBy: { orden: 'asc' }, select: { periodoId: true, descripcion: true } },
          recomendaciones: { where: { estudianteId: { in: ids } }, select: { periodoId: true, estudianteId: true, tipo: true, texto: true } },
          plan: { orderBy: { orden: 'asc' }, select: { periodoId: true, semanas: true, actividad: true } },
        },
      }),
      this.db.usuario.findMany({ where: { id: { in: ids } }, select: { id: true, nombre: true } }),
    ])
    const periodos = await this.db.periodo.findMany({ select: { id: true } })
    const nombre = new Map(nombres.map(u => [u.id, u.nombre]))
    return cargas.map(c => ({
      cargaId: c.id, asignatura: c.asignatura.nombre, area: c.asignatura.area, docente: c.docente.nombre, intensidad: c.intensidad,
      plan: Object.fromEntries(periodos.map(p => [p.id, c.plan.filter(a => a.periodoId === p.id).map(({ semanas, actividad }) => ({ semanas, actividad }))])),
      logros: Object.fromEntries(periodos.map(p => [p.id, c.logros.filter(l => l.periodoId === p.id).map(l => l.descripcion)])),
      estudiantes: ids.map(estudianteId => ({
        estudianteId, estudiante: nombre.get(estudianteId) ?? '',
        periodos: Object.fromEntries(periodos.map(p => {
          const items = c.items.filter(i => i.periodoId === p.id)
          const valores = new Map(items.flatMap(i => i.notas.filter(n => n.estudianteId === estudianteId).map(n => [i.id, value(n.valor)] as const)))
          const recs = c.recomendaciones.filter(r => r.periodoId === p.id && r.estudianteId === estudianteId)
          return [p.id, {
            nota: periodGrade(items, valores),
            items: items.map(i => ({ id: i.id, nombre: i.nombre, peso: i.peso, fecha: i.fecha, valor: valores.get(i.id) ?? null })),
            recomendaciones: { parcial: recs.find(r => r.tipo === 'parcial')?.texto ?? null, boletin: recs.find(r => r.tipo === 'boletin')?.texto ?? null },
          }]
        })),
      })),
    }))
  }

  private async editable(account: Account, cargaId: string) {
    const { carga, access } = await cargaAccess(this.db, account, cargaId)
    if (access !== 'editar') throw new ForbiddenException('Solo el docente de la asignatura puede hacer cambios.')
    return carga
  }

  private async item(account: Account, id: string) {
    const item = await this.db.itemEvaluacion.findUnique({ where: { id }, include: { carga: { select: { id: true, cursoId: true } } } })
    if (!item) throw new NotFoundException('Esta actividad no existe.')
    await this.editable(account, item.cargaId)
    await openPeriod(this.db, item.periodoId)
    return item
  }
}
