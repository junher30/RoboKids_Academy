import { BadRequestException, Body, Controller, Get, HttpCode, Inject, NotFoundException, Param, ParseUUIDPipe, Put } from '@nestjs/common'
import { Database } from '../database.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'

const published = { estado: 'publicado' } as const

/** La guía docente incluye criterios de valoración: solo la recibe quien administra grupos. */
const guideFor = (account: Account, guide: string | null) => account.permisos.includes('grupos.administrar') ? guide : null

@Controller('kits')
export class KitsController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get()
  async list(@CurrentAccount() account: Account) {
    const kits = await this.db.kit.findMany({
      where: { versiones: { some: published } },
      orderBy: { titulo: 'asc' },
      include: {
        versiones: {
          where: published, orderBy: { numero: 'desc' }, take: 1,
          include: { etapas: { include: { progresos: { where: { estudianteId: account.id } } } } },
        },
      },
    })
    return kits.map(({ versiones: [version], ...kit }) => ({
      ...kit, guiaDocente: guideFor(account, kit.guiaDocente), versionId: version.id, tieneArmado: version.armado !== null,
      etapas: version.etapas.length, completadas: version.etapas.filter(e => e.progresos.length).length,
    }))
  }

  // Se consulta por versión para que una asignación conserve el contenido con que se creó.
  @Get('versions/:id')
  async detail(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const version = await this.db.versionKit.findFirst({
      where: { id, ...published },
      include: {
        kit: true, materiales: { orderBy: { nombre: 'asc' } },
        etapas: { orderBy: { orden: 'asc' }, include: { progresos: { where: { estudianteId: account.id } } } },
        armados: { where: { estudianteId: account.id } },
      },
    })
    if (!version) throw new NotFoundException('Este kit no está disponible.')
    const { kit, armados, etapas, ...rest } = version
    return {
      ...rest, titulo: kit.titulo, descripcion: kit.descripcion, categoria: kit.categoria, nivel: kit.nivel, imagen: kit.imagen, guiaDocente: guideFor(account, kit.guiaDocente),
      etapas: etapas.map(({ progresos, ...etapa }) => ({ ...etapa, completada: progresos.length > 0 })),
      pasosArmados: armados[0]?.pasos ?? 0,
    }
  }

  @Put('stages/:id/progress')
  @RequirePermission('aprendizaje.participar')
  @HttpCode(204)
  async progress(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const { completada } = (body ?? {}) as Record<string, unknown>
    if (typeof completada !== 'boolean') throw new BadRequestException('Indica si la etapa está completada.')
    const stage = await this.db.etapa.findFirst({ where: { id, versionKit: published }, select: { id: true } })
    if (!stage) throw new NotFoundException('Esta etapa no está disponible.')
    if (completada) await this.db.progresoEtapa.createMany({ data: [{ estudianteId: account.id, etapaId: id }], skipDuplicates: true })
    else await this.db.progresoEtapa.deleteMany({ where: { estudianteId: account.id, etapaId: id } })
  }

  @Put('versions/:id/assembly')
  @RequirePermission('aprendizaje.participar')
  @HttpCode(204)
  async assembly(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const version = await this.db.versionKit.findFirst({ where: { id, ...published }, select: { armado: true } })
    const total = (version?.armado as { pasos: unknown[] } | null)?.pasos.length
    if (!total) throw new NotFoundException('Este kit no tiene armado 3D.')
    const { pasos } = (body ?? {}) as Record<string, unknown>
    if (typeof pasos !== 'number' || !Number.isInteger(pasos) || pasos < 0 || pasos > total) {
      throw new BadRequestException('El avance del armado no es válido.')
    }
    const key = { estudianteId: account.id, versionKitId: id }
    await this.db.progresoArmado.upsert({ where: { estudianteId_versionKitId: key }, create: { ...key, pasos }, update: { pasos } })
  }
}
