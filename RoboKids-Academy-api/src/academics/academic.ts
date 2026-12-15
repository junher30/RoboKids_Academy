import { ForbiddenException, NotFoundException } from '@nestjs/common'
import type { Database } from '../database.js'
import type { Account } from '../identity/auth.service.js'

// Reglas del módulo académico (fase 2), compartidas por los controladores.

/** Nota del periodo: promedio ponderado de las actividades ya calificadas, a un decimal. Nula si no hay ninguna. */
export function periodGrade(items: { id: string; peso: number }[], valores: Map<string, number>) {
  let suma = 0, pesos = 0
  for (const item of items) {
    const valor = valores.get(item.id)
    if (valor === undefined) continue
    suma += valor * item.peso
    pesos += item.peso
  }
  return pesos ? Math.round(suma * 10 / pesos) / 10 : null
}

export const isAdmin = (account: Account) => account.permisos.includes('academico.administrar')

export type Access = 'editar' | 'ver'

/**
 * Qué puede hacer la cuenta con una carga académica: su docente la edita; el director del curso y la
 * administración la consultan. La administración no califica: para corregir una nota se reabre el periodo
 * y la corrige el docente, así cada cambio del historial tiene un responsable claro.
 */
export async function cargaAccess(db: Database, account: Account, cargaId: string) {
  const carga = await db.carga.findUnique({
    where: { id: cargaId },
    include: { asignatura: true, curso: { select: { id: true, nombre: true, directorId: true } }, docente: { select: { id: true, nombre: true } } },
  })
  if (!carga) throw new NotFoundException('Esta asignatura no existe.')
  const access: Access | null = carga.docenteId === account.id && account.permisos.includes('academico.calificar') ? 'editar'
    : carga.curso.directorId === account.id || isAdmin(account) ? 'ver' : null
  if (!access) throw new NotFoundException('Esta asignatura no existe.')
  return { carga, access }
}

export async function openPeriod(db: Database, periodoId: string) {
  const periodo = await db.periodo.findUnique({ where: { id: periodoId } })
  if (!periodo) throw new NotFoundException('Este periodo no existe.')
  if (periodo.cerrado) throw new ForbiddenException('El periodo está cerrado. Pide a la administración que lo reabra para hacer cambios.')
  return periodo
}

export const periodSelect = { id: true, anio: true, numero: true, nombre: true, inicio: true, fin: true, cerrado: true } as const

export const isTeacher = (account: Account) => account.permisos.includes('academico.calificar')
/** Cursos que la cuenta puede consultar: todos la administración; los que dicta o dirige el docente; el suyo el estudiante. */
export const visibleCourses = (account: Account) => isAdmin(account) ? {} : {
  OR: [{ directorId: account.id }, { cargas: { some: { docenteId: account.id } } }, { matriculas: { some: { estudianteId: account.id } } }],
}
