import type { Prisma } from '../generated/prisma/client.js'

type Tx = Prisma.TransactionClient

// Serializa revisiones y metas de una actividad: sin este bloqueo, una meta creada
// mientras se valida una entrega podría no registrar el logro.
export const lockActivity = (tx: Tx, id: string) => tx.$queryRaw`SELECT 1 FROM "actividad" WHERE "id" = ${id}::uuid FOR UPDATE`

// Registra el cumplimiento de todas las entregas validadas y otorga sus recompensas.
// Se puede repetir: las claves únicas descartan lo ya registrado.
export async function grantAchievements(tx: Tx, actividadId: string, actorId: string) {
  const meta = await tx.meta.findUnique({ where: { actividadId }, include: { reglas: true } })
  if (!meta) return
  const validated = await tx.entrega.findMany({
    where: { actividadId, evaluacion: { validada: true } }, select: { estudianteId: true },
  })
  await tx.progresoMeta.createMany({
    data: validated.map(({ estudianteId }) => ({ estudianteId, metaId: meta.id })), skipDuplicates: true,
  })
  const granted = await tx.adjudicacion.createManyAndReturn({
    data: meta.reglas.flatMap(regla => validated.map(({ estudianteId }) => ({ estudianteId, reglaId: regla.id }))),
    skipDuplicates: true, select: { id: true },
  })
  await tx.eventoAuditoria.createMany({
    data: granted.map(({ id }) => ({ actorId, accion: 'otorgar', entidad: 'adjudicacion', entidadId: id })),
  })
}
