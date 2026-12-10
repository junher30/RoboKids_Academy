// Quién puede escribir a quién. Hay tres tipos de cuenta y solo se escribe a un tipo distinto del propio:
// estudiantes con docentes y administración; docentes con administración y estudiantes; administración con
// docentes y estudiantes. Así no hay mensajes entre estudiantes, entre docentes ni entre administrativos.

export type Tipo = 'estudiante' | 'docente' | 'administracion'

export const tipoLabels: Record<Tipo, string> = { estudiante: 'Estudiante', docente: 'Docente', administracion: 'Administración' }

/** El tipo de cuenta según sus roles; si tiene varios, cuenta el de mayor rango. Sin rol conocido, ninguno. */
export function tipoDe(roles: string[]): Tipo | null {
  if (roles.includes('superadministrador') || roles.includes('administrador')) return 'administracion'
  if (roles.includes('profesor')) return 'docente'
  if (roles.includes('estudiante')) return 'estudiante'
  return null
}

export function puedeEscribir(remitente: string[], destinatario: string[]) {
  const de = tipoDe(remitente), para = tipoDe(destinatario)
  return de !== null && para !== null && de !== para
}
