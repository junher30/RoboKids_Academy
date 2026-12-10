import { BadRequestException, Body, ConflictException, Controller, Get, Inject, NotFoundException, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common'
import { Database } from '../database.js'
import { isDuplicate } from '../errors.js'
import { CurrentAccount, RequirePermission } from '../identity/access.guard.js'
import type { Account } from '../identity/auth.service.js'

const maxContent = 90_000

// Taller 3D: hasta 200 piezas de formas conocidas, con medidas en milímetros dentro del plano.
const shapes = ['caja', 'cilindro', 'esfera', 'cono', 'piramide', 'cuna', 'toro']
const vector = (v: unknown, min: number, max: number) => Array.isArray(v) && v.length === 3
  && v.every(n => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max)
function validModel(contenido: object) {
  const { piezas } = contenido as { piezas?: unknown }
  return Array.isArray(piezas) && piezas.length <= 200 && piezas.every(p => {
    const { id, forma, posicion, rotacion, tamano, color, grupo } = (p ?? {}) as Record<string, unknown>
    return typeof id === 'string' && id.length <= 20 && shapes.includes(forma as string)
      && vector(posicion, -300, 300) && vector(rotacion, -360, 360) && vector(tamano, 1, 300)
      && typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) && (grupo === null || (typeof grupo === 'string' && grupo.length <= 20))
  })
}

@Controller('projects')
@RequirePermission('aprendizaje.participar')
export class ProjectsController {
  constructor(@Inject(Database) private readonly db: Database) {}

  @Get()
  list(@CurrentAccount() account: Account) {
    return this.db.proyecto.findMany({
      where: { estudianteId: account.id }, orderBy: { createdAt: 'desc' },
      select: { id: true, titulo: true, tipo: true, createdAt: true },
    })
  }

  @Post()
  create(@Body() body: unknown, @CurrentAccount() account: Account) {
    const { titulo, tipo } = (body ?? {}) as Record<string, unknown>
    if (tipo !== 'bloques' && tipo !== 'python' && tipo !== 'modelo3d') throw new BadRequestException('Tipo de proyecto no disponible.')
    if (typeof titulo !== 'string' || !titulo.trim() || titulo.trim().length > 80) {
      throw new BadRequestException('Escribe un nombre de hasta 80 caracteres.')
    }
    return this.db.proyecto.create({
      data: { titulo: titulo.trim(), tipo, estudianteId: account.id }, select: { id: true, titulo: true, tipo: true },
    })
  }

  @Get(':id')
  async detail(@Param('id', ParseUUIDPipe) id: string, @CurrentAccount() account: Account) {
    const project = await this.own(id, account)
    const [latest] = project.versiones
    return { id, titulo: project.titulo, tipo: project.tipo, version: latest?.version ?? 0, contenido: latest?.contenido ?? null }
  }

  @Put(':id/versions')
  async save(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @CurrentAccount() account: Account) {
    const { contenido, expectedVersion } = (body ?? {}) as Record<string, unknown>
    if (typeof contenido !== 'object' || contenido === null || Array.isArray(contenido)
      || JSON.stringify(contenido).length > maxContent || !Number.isInteger(expectedVersion)) {
      throw new BadRequestException('El proyecto no es válido o es demasiado grande.')
    }
    const project = await this.own(id, account)
    if (project.tipo === 'python' && (!('codigo' in contenido) || typeof contenido.codigo !== 'string')) {
      throw new BadRequestException('El proyecto Python debe incluir su código fuente.')
    }
    if (project.tipo === 'modelo3d' && !validModel(contenido)) throw new BadRequestException('El modelo 3D no es válido.')
    const conflict = new ConflictException('El proyecto cambió en otra ventana. Recarga para ver la última versión.')
    if ((project.versiones[0]?.version ?? 0) !== expectedVersion) throw conflict
    const version = (expectedVersion as number) + 1
    try {
      await this.db.versionProyecto.create({ data: { proyectoId: id, version, contenido } })
    } catch (error) {
      // Dos guardados simultáneos: la clave única solo admite uno.
      throw isDuplicate(error) ? conflict : error
    }
    return { version }
  }

  private async own(id: string, account: Account) {
    const project = await this.db.proyecto.findFirst({
      where: { id, estudianteId: account.id }, include: { versiones: { orderBy: { version: 'desc' }, take: 1 } },
    })
    if (!project) throw new NotFoundException('Proyecto no encontrado.')
    return project
  }
}
