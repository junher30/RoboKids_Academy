import { readFileSync } from 'node:fs'
import type { Database } from './database.js'
import { demoStudent, demoTeacher, groups } from './demo.js'
import type { Prisma } from './generated/prisma/client.js'

type KitContent = {
  codigo: string; titulo: string; descripcion: string; categoria: string; nivel: string; objetivos: string; armado?: object
  imagen?: string; guiaDocente?: string
  etapas: { tipo: string; titulo: string; contenido: string; video?: string; imagen?: string }[]
  materiales: { nombre: string; cantidad: number; funcion: string; seguridad?: string; imagen?: string }[]
}

export async function seedKits(db: Database) {
  // Proyectos de aula de Kids Academic. Una versión publicada no cambia, así que un kit existente se conserva.
  const kits: KitContent[] = JSON.parse(readFileSync(new URL('../../content/kits.json', import.meta.url), 'utf8'))
  for (const { etapas, materiales, objetivos, armado, ...kit } of kits) {
    if (await db.kit.findUnique({ where: { codigo: kit.codigo } })) continue
    await db.kit.create({
      data: {
        ...kit,
        versiones: {
          create: {
            numero: 1, estado: 'publicado', objetivos, armado,
            etapas: { create: etapas.map((etapa, i) => ({ ...etapa, orden: i + 1 })) },
            materiales: { create: materiales },
          },
        },
      },
    })
  }
  if (await db.$transaction(retireKits, { timeout: 60_000 })) {
    const student = await db.usuario.findUnique({ where: { email: demoStudent }, select: { id: true } })
    if (student) await seedKitProgress(db, student.id)
  }
}

// Kits anteriores, reemplazados por los de content/kits.json.
const retired = ['robot-explorador', 'componentes', 'circuito', 'robot-race', 'compactor', 'crocodrile-bot']
/** Actividades de ejemplo hechas con los kits anteriores: título viejo → actividad nueva. Las demás están en `antes`, en demo.ts. */
const renamed = (): Record<string, { kit: string; titulo: string; instrucciones: string; meta?: { nombre: string; insignia: string } }> => ({
  'Presenta tu robot': { kit: 'robot-line', titulo: 'Mi informe de inventor', instrucciones: 'Explica en un video corto cómo Robot Line sigue la línea y comparte el enlace.' },
  'La gran carrera': { kit: 'robot-line', titulo: 'Reto de precisión en pista', instrucciones: 'Graba un video corto de tu robot en la pista y comparte el enlace.' },
  ...Object.fromEntries(groups.flatMap(g => g.plan).map(p => [p.antes, p])),
})

/**
 * Retira los kits anteriores. Las actividades de ejemplo pasan al kit nuevo con sus entregas y notas.
 * Si un docente real asignó un kit retirado, este queda en borrador: sale del catálogo y no se pierde nada. Los demás se borran.
 */
async function retireKits(db: Prisma.TransactionClient) {
  const old = await db.kit.findMany({ where: { codigo: { in: retired } }, select: { id: true } })
  if (!old.length) return false
  const now = renamed()
  const kitId = { in: old.map(k => k.id) }
  const activities = await db.actividad.findMany({
    where: { titulo: { in: Object.keys(now) }, asignacion: { estudianteId: null, versionKit: { kitId }, grupo: { profesor: { email: { in: ['docente@example.test', demoTeacher] } } } } },
    select: { id: true, titulo: true, asignacion: { select: { id: true, grupoId: true } }, meta: { select: { id: true, reglas: { select: { recompensaId: true } } } } },
  })
  for (const a of activities) {
    const { kit, meta, titulo, instrucciones } = now[a.titulo]!
    const version = await db.versionKit.findFirstOrThrow({ where: { numero: 1, kit: { codigo: kit } }, select: { id: true } })
    const key = { grupoId: a.asignacion.grupoId, versionKitId: version.id, estudianteId: null }
    const { id: asignacionId } = await db.asignacion.findFirst({ where: key }) ?? await db.asignacion.create({ data: key })
    await db.actividad.update({ where: { id: a.id }, data: { titulo, instrucciones, asignacionId } })
    if (meta && a.meta) {
      await db.meta.update({ where: { id: a.meta.id }, data: { nombre: meta.nombre } })
      await db.recompensa.updateMany({ where: { id: { in: a.meta.reglas.map(r => r.recompensaId) } }, data: { nombre: meta.insignia } })
    }
    // La asignación anterior se quita solo cuando ya no le queda ninguna actividad.
    await db.asignacion.deleteMany({ where: { id: a.asignacion.id, actividades: { none: {} } } })
  }
  await db.tarea.updateMany({ where: { detalle: 'Graba un video de un minuto explicando cómo funciona tu compactador.' },
    data: { titulo: 'Video del FAN', detalle: 'Graba un video de un minuto explicando cómo funciona tu ventilador FAN.' } })
  const compactor = 'Armado del compactador'
  await db.planActividad.updateMany({ where: { actividad: 'Medición de recorridos', carga: { plan: { some: { actividad: compactor } } } }, data: { actividad: 'Laboratorio de la brisa' } })
  await db.planActividad.updateMany({ where: { actividad: compactor }, data: { actividad: 'Armado del ventilador FAN' } })

  const unused = await db.kit.findMany({ where: { id: kitId, versiones: { none: { asignaciones: { some: {} } } } }, select: { id: true } })
  const versionKit = { kitId: { in: unused.map(k => k.id) } }
  await db.progresoArmado.deleteMany({ where: { versionKit } })
  await db.progresoEtapa.deleteMany({ where: { etapa: { versionKit } } })
  await db.etapa.deleteMany({ where: { versionKit } })
  await db.material.deleteMany({ where: { versionKit } })
  await db.versionKit.deleteMany({ where: versionKit })
  await db.kit.deleteMany({ where: { id: versionKit.kitId } })
  await db.versionKit.updateMany({ where: { kitId }, data: { estado: 'borrador' } })
  return true
}

/** Avance de la estudiante de demostración: Ant Bot terminado, FAN a mitad y los demás sin empezar. No toca lo que ya avanzó. */
export async function seedKitProgress(db: Database, estudianteId: string) {
  for (const [codigo, part] of Object.entries({ 'ant-bot': 1, fan: 0.55 })) {
    const version = await db.versionKit.findFirst({ where: { numero: 1, kit: { codigo } }, select: { id: true, armado: true, etapas: { orderBy: { orden: 'asc' }, select: { id: true } } } })
    if (!version || await db.progresoEtapa.findFirst({ where: { estudianteId, etapa: { versionKitId: version.id } } })) continue
    const steps = (version.armado as { pasos?: unknown[] } | null)?.pasos?.length
    if (steps) await db.progresoArmado.createMany({ data: [{ estudianteId, versionKitId: version.id, pasos: Math.round(steps * part) }], skipDuplicates: true })
    const done = version.etapas.slice(0, Math.round(version.etapas.length * part))
    await db.progresoEtapa.createMany({ data: done.map(e => ({ estudianteId, etapaId: e.id })), skipDuplicates: true })
  }
}
