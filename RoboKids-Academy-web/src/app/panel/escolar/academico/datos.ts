// Tipos de la API académica (fase 2) y utilidades compartidas por las vistas.

export type Periodo = { id: string; anio: number; numero: number; nombre: string; inicio: string; fin: string; cerrado: boolean }
export type ItemNota = { id: string; nombre: string; peso: number; fecha: string | null; valor: number | null }
export type Recs = { parcial: string | null; boletin: string | null }
export type PeriodoEstudiante = { nota: number | null; items: ItemNota[]; recomendaciones: Recs }
export type ActividadPlan = { semanas: string; actividad: string }

type AsignaturaBase = {
  cargaId: string; asignatura: string; area: string | null; docente: string; intensidad: number
  plan: Record<string, ActividadPlan[]>; logros: Record<string, string[]>
}
export type DelEstudiante = { estudianteId: string; estudiante: string; periodos: Record<string, PeriodoEstudiante> }
export type Curso = { id: string; nombre: string; director: string | null }

/** GET /academic/me */
export type MiAcademico = { curso: Curso | null; periodos: Periodo[]; asignaturas: (AsignaturaBase & DelEstudiante)[] }
/** GET /academic/courses/:id/summary */
export type ResumenCurso = { curso: Curso; periodos: Periodo[]; asignaturas: (AsignaturaBase & { estudiantes: DelEstudiante[] })[] }
/** GET /academic/teaching */
export type Docencia = {
  periodos: Periodo[]; dirige: { id: string; nombre: string }[]
  cargas: { id: string; asignatura: string; curso: string; cursoId: string; intensidad: number; estudiantes: number }[]
}
/** GET /academic/cargas/:id?periodo= */
export type Planilla = {
  id: string; asignatura: string; curso: string; docente: string; intensidad: number; periodo: Periodo; editable: boolean
  items: { id: string; nombre: string; peso: number; fecha: string | null; orden: number }[]
  logros: { id: string; descripcion: string }[]
  plan: { id: string; semanas: string; actividad: string }[]
  estudiantes: { id: string; nombre: string; notas: Record<string, number>; nota: number | null; recomendaciones: Recs }[]
}

/** Periodos del año más reciente, en orden. */
export const delAnio = (periodos: Periodo[]) => {
  const anio = Math.max(...periodos.map(p => p.anio))
  return periodos.filter(p => p.anio === anio).sort((a, b) => a.numero - b.numero)
}
/** El periodo en curso: el primero sin cerrar del año; si todos están cerrados, el último. */
export const actual = (periodos: Periodo[]) => {
  const lista = delAnio(periodos)
  return lista.find(p => !p.cerrado) ?? lista.at(-1)
}
/** Periodos que ya empezaron o tienen datos: los que se muestran al estudiante. */
export const empezados = (periodos: Periodo[]) => {
  const hoy = actual(periodos)
  return delAnio(periodos).filter(p => hoy && p.numero <= hoy.numero)
}

export const promedio = (lista: (number | null | undefined)[]) => {
  const n = lista.filter((v): v is number => typeof v === 'number')
  return n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length * 10) / 10 : null
}
export const fecha = (iso: string | null, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  iso ? new Date(iso.slice(0, 10) + 'T12:00:00').toLocaleDateString('es-CO', opts) : ''
/** Hoy en Colombia como «AAAA-MM-DD», igual que las fechas de la API. */
export const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())
/** Día de Colombia de una fecha con hora. */
export const diaDe = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date(iso))
export const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
