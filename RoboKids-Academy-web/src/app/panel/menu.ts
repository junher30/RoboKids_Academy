import type { IconName } from '@/components/Icon'
import type { Account } from '@/api'

export type MenuItem = { href: string; label: string; icon?: IconName }

/** Apartados de Robótica según los permisos de la cuenta. Las notas y los logros viven en la plataforma escolar. */
export function roboticaItems(account: Account): MenuItem[] {
  const student = account.permisos.includes('aprendizaje.participar')
  return [
    { href: '/panel/kits', label: 'Kits', icon: 'kits' },
    ...(student ? [
      { href: '/panel/programar', label: 'Bloques', icon: 'programar' as const }, { href: '/panel/python', label: 'Python', icon: 'python' as const },
      { href: '/panel/taller-3d', label: 'Taller 3D', icon: 'cubo' as const },
      { href: '/panel/actividades', label: 'Actividades', icon: 'actividades' as const },
    ] : []),
  ]
}

/** Apartados de administración: cuentas, estructura, horarios e historial, según los permisos. */
export function adminItems(account: Account): MenuItem[] {
  const has = (p: string) => account.permisos.includes(p)
  return [
    ...(has('usuarios.ver') ? [{ href: '/panel/admin/cuentas', label: 'Cuentas y permisos', icon: 'usuarios' as const }] : []),
    ...(has('usuarios.administrar') && has('academico.administrar') ? [{ href: '/panel/admin/importar', label: 'Importar estudiantes', icon: 'mas' as const }] : []),
    ...(has('usuarios.ver') && has('usuarios.administrar') ? [{ href: '/panel/admin/reconocimientos', label: 'Reconocimientos', icon: 'logros' as const }] : []),
    ...(has('usuarios.administrar') ? [{ href: '/panel/admin/fotos', label: 'Fotos por autorizar', icon: 'persona' as const }] : []),
    ...(has('academico.administrar') ? [{ href: '/panel/escolar/horario-clases', label: 'Horarios de clase', icon: 'horario' as const }] : []),
    ...(has('academico.administrar') ? [{ href: '/panel/admin/academico', label: 'Estructura académica', icon: 'plan' as const }] : []),
    ...(has('historial.ver') ? [{ href: '/panel/admin/historial', label: 'Historial', icon: 'historial' as const }] : []),
  ]
}

export type SchoolItem = { slug: string; label: string; icon: IconName; text: string; /** Solo para la administración. */ soloAdmin?: true }

// Apartados de la plataforma escolar, por categoría. Todos usan datos de la base.
export const schoolGroups: { title: string; items: SchoolItem[] }[] = [
  { title: 'Académico', items: [
    { slug: 'logros', label: 'Logros', icon: 'logros', text: 'Los logros de cada asignatura en el periodo.' },
    { slug: 'notas', label: 'Notas', icon: 'nota', text: 'Las calificaciones definitivas de cada periodo.' },
    { slug: 'notas-parciales', label: 'Notas parciales', icon: 'parcial', text: 'Cómo van las notas antes de cerrar el periodo.' },
    { slug: 'recomendaciones-boletin', label: 'Recomendaciones Bol.', icon: 'comentario', text: 'Las recomendaciones que acompañan el boletín.' },
    { slug: 'recomendaciones-parciales', label: 'Recomendaciones Parciales', icon: 'comentario', text: 'Las recomendaciones del corte parcial.' },
    { slug: 'plan-actividad-academica', label: 'Plan de actividad Acad.', icon: 'plan', text: 'El plan de actividades académicas del periodo.' },
  ] },
  { title: 'Comunicación', items: [
    { slug: 'panel-de-control', label: 'Panel de Control', icon: 'tablero', text: 'Un resumen de todo lo pendiente en un solo lugar.' },
    { slug: 'agenda-virtual', label: 'Agenda virtual', icon: 'agenda', text: 'Las tareas y compromisos anotados día a día.' },
    { slug: 'bandeja-de-entrada', label: 'Bandeja de Entrada', icon: 'bandeja', text: 'Mensajes entre estudiantes, docentes y la administración.' },
    { slug: 'enviar-tareas', label: 'Enviar Tareas', icon: 'enviar', text: 'Para enviar y entregar las tareas sin salir de la plataforma.' },
    { slug: 'control-lectura-tareas', label: 'Control lectura tareas', icon: 'lectura', text: 'Quién ya leyó cada tarea enviada.' },
    { slug: 'circulares', label: 'Circulares', icon: 'circular', text: 'Los comunicados oficiales del colegio.' },
  ] },
  { title: 'Asistencia y horarios', items: [
    { slug: 'fallas', label: 'Fallas', icon: 'alerta', text: 'Las fallas registradas por asignatura.' },
    { slug: 'inasistencias', label: 'Inasistencias', icon: 'ausente', text: 'Los días de inasistencia y sus excusas.' },
    { slug: 'horario-clases', label: 'Horario de clases', icon: 'horario', text: 'El horario de clases de cada curso.' },
    { slug: 'horario-atencion', label: 'Horario Atención', icon: 'reloj', text: 'Cuándo atiende cada docente a las familias.' },
  ] },
  { title: 'Gobierno escolar', items: [
    { slug: 'personero', label: 'Personero', icon: 'persona', text: 'La personería estudiantil y sus propuestas.' },
    { slug: 'procurador', label: 'Procurador', icon: 'balanza', text: 'La procuraduría estudiantil.' },
    { slug: 'contralor', label: 'Contralor', icon: 'lupa', text: 'La contraloría estudiantil.' },
  ] },
  { title: 'Boletines y reportes', items: [
    { slug: 'imprimir-boletines', label: 'Imprimir boletines', icon: 'imprimir', text: 'El boletín del periodo de cada estudiante, listo para imprimir.', soloAdmin: true },
    { slug: 'imprimir-parciales', label: 'Imprimir parciales', icon: 'imprimir', text: 'El informe parcial del periodo en curso, listo para imprimir.', soloAdmin: true },
    { slug: 'reportes', label: 'Reportes', icon: 'reporte', text: 'Los reportes del periodo.' },
    { slug: 'reportes-parciales', label: 'Reportes parciales', icon: 'reporte', text: 'Los reportes del corte parcial.' },
  ] },
  { title: 'Cuenta', items: [
    { slug: 'foto-de-perfil', label: 'Foto de perfil', icon: 'persona', text: 'Para poner o cambiar tu foto.' },
    { slug: 'cambiar-clave', label: 'Cambiar Clave', icon: 'clave', text: 'Para cambiar la clave de la plataforma escolar.', soloAdmin: true },
  ] },
]
export const schoolItems = schoolGroups.flatMap(g => g.items)

/** Los apartados escolares que ve la cuenta: los de impresión de boletines son solo de la administración. */
export const schoolGroupsFor = (account: Account) => {
  const admin = account.permisos.includes('academico.administrar')
  return schoolGroups.map(g => ({ ...g, items: g.items.filter(i => admin || !i.soloAdmin) })).filter(g => g.items.length)
}
