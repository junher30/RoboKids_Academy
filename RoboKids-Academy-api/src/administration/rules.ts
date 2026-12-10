import { ForbiddenException, NotFoundException } from '@nestjs/common'
import type { Database } from '../database.js'
import type { Account } from '../identity/auth.service.js'

// Jerarquía: solo se gestiona a quien está por debajo. Así un administrador no toca a otro administrador
// ni al superadministrador, y nadie se gestiona a sí mismo.
const ranks: Record<string, number> = { estudiante: 1, profesor: 1, administrador: 2, superadministrador: 3 }
export const rank = (roles: string[]) => Math.max(1, ...roles.map(r => ranks[r] ?? 1))

export const roleLabels: Record<string, string> = {
  estudiante: 'Estudiante', profesor: 'Docente', administrador: 'Administrativo', superadministrador: 'Superadministrador',
}

/** Roles que la cuenta puede asignar al crear o editar. */
export const assignableRoles = (account: Account) => Object.keys(ranks).filter(r => ranks[r]! < rank(account.roles))

type Permission = { etiqueta: string; grupo: string; administrativo?: true }

// Catálogo con nombres legibles. Los administrativos solo los otorga el superadministrador.
export const permissions: Record<string, Permission> = {
  'aprendizaje.participar': { etiqueta: 'Usar kits, bloques, Python y actividades', grupo: 'Aprendizaje' },
  'entregas.revisar': { etiqueta: 'Revisar entregas y poner notas', grupo: 'Docencia' },
  'grupos.administrar': { etiqueta: 'Crear y administrar grupos', grupo: 'Docencia' },
  'metas.definir': { etiqueta: 'Definir metas e insignias', grupo: 'Docencia' },
  'horarios.ver': { etiqueta: 'Ver horarios', grupo: 'Horarios' },
  'horarios.proponer': { etiqueta: 'Proponer horarios', grupo: 'Horarios' },
  'horarios.autorizar': { etiqueta: 'Autorizar horarios', grupo: 'Horarios', administrativo: true },
  'usuarios.ver': { etiqueta: 'Ver cuentas', grupo: 'Administración', administrativo: true },
  'usuarios.administrar': { etiqueta: 'Crear y editar cuentas', grupo: 'Administración', administrativo: true },
  'usuarios.silenciar': { etiqueta: 'Silenciar cuentas', grupo: 'Administración', administrativo: true },
  'usuarios.suspender': { etiqueta: 'Suspender cuentas', grupo: 'Administración', administrativo: true },
  'permisos.otorgar': { etiqueta: 'Otorgar permisos', grupo: 'Administración', administrativo: true },
  'historial.ver': { etiqueta: 'Ver historial de notas y acciones', grupo: 'Administración', administrativo: true },
  'academico.consultar': { etiqueta: 'Consultar sus notas, logros y plan', grupo: 'Académico' },
  'academico.calificar': { etiqueta: 'Calificar, definir logros, recomendaciones y plan', grupo: 'Académico' },
  'academico.administrar': { etiqueta: 'Administrar asignaturas, periodos, cursos y carga académica', grupo: 'Académico', administrativo: true },
}

export const canGrant = (account: Account, code: string) =>
  code in permissions && (!permissions[code]!.administrativo || rank(account.roles) >= 3)

/** Trae a la persona y comprueba que la cuenta puede gestionarla. Una ajena y una inexistente responden distinto
 * solo en el código, porque el listado de cuentas ya es visible para quien gestiona. */
export async function manageable(db: Database, account: Account, id: string) {
  const user = await db.usuario.findUnique({ where: { id }, select: { id: true, estado: true, roles: { select: { rol: { select: { codigo: true } } } } } })
  if (!user) throw new NotFoundException('No existe esa cuenta.')
  const roles = user.roles.map(r => r.rol.codigo)
  if (user.id === account.id || rank(roles) >= rank(account.roles)) {
    throw new ForbiddenException('No puedes gestionar esta cuenta.')
  }
  return { ...user, roles }
}
