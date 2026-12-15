import type { SchoolDesign } from '@/components/badges'
import { delAnio, promedio, type MiAcademico } from './datos.ts'

/** Insignia de la plataforma escolar. `periodos` son los periodos cerrados en que se ganó; vacío, aún está por ganar. */
export type InsigniaEscolar = { design: SchoolDesign; titulo: string; como: string; periodos: string[] }

// «Educación Física» va antes de ciencias para no confundirla con la asignatura Física.
const MATERIAS: [SchoolDesign, string, RegExp, string][] = [
  ['matematicas', 'Mente matemática', /matemat|geometr|estadist|algebra|calculo/, 'Matemáticas'],
  ['ingles', 'Ciudadano del mundo', /ingles|english|bilingu/, 'Inglés'],
  ['lenguaje', 'Gran lector', /lengua|espanol|castellan|lectura|literatura/, 'Lenguaje'],
  ['deporte', 'Espíritu deportivo', /educacion fisica|deport/, 'Educación Física'],
  ['tecnologia', 'Mente digital', /tecnolog|informat|robot|mecatron/, 'Tecnología e Informática'],
  ['sociales', 'Explorador de Colombia', /social|histor|geograf|democra/, 'Ciencias Sociales'],
  ['ciencias', 'Joven científico', /natural|biolog|quimic|fisica|ciencia/, 'Ciencias Naturales'],
  ['arte', 'Artista creativo', /artist|\barte|music|danza|teatro/, 'Educación Artística'],
  ['valores', 'Gran corazón', /etica|valores|religi/, 'Ética y Valores o Educación Religiosa'],
]
const superior = (materia: string) => `Termina un periodo en desempeño superior (4,6 o más) en ${materia}.`
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/**
 * Las insignias se calculan de las notas reales y solo con periodos cerrados: así no aparecen y desaparecen
 * mientras el docente califica. Los cortes son los del desempeño (4,0 alto y 4,6 superior).
 */
export function insigniasEscolares({ periodos, asignaturas }: Pick<MiAcademico, 'periodos' | 'asignaturas'>): InsigniaEscolar[] {
  const anio = delAnio(periodos)
  const cerrados = anio.filter(p => p.cerrado)
  const general = new Map(cerrados.map(p => [p.id, promedio(asignaturas.map(a => a.periodos[p.id]?.nota))]))
  const nota = (id: string | undefined) => id === undefined ? null : general.get(id) ?? null
  const en = (cumple: (id: string, anterior: string | undefined) => boolean) =>
    cerrados.filter((p, i) => cumple(p.id, cerrados[i - 1]?.id)).map(p => p.nombre)

  const lista: InsigniaEscolar[] = [
    { design: 'excelencia', titulo: 'Excelencia académica', como: 'Termina un periodo con promedio de 4,6 o más.', periodos: en(id => (nota(id) ?? 0) >= 4.6) },
    { design: 'destacado', titulo: 'Estudiante destacado', como: 'Termina un periodo con promedio de 4,0 o más.', periodos: en(id => (nota(id) ?? 0) >= 4) },
    { design: 'responsable', titulo: 'Estudiante responsable', como: 'Termina un periodo con todas tus actividades calificadas y en 3,0 o más.', periodos: en(id => {
      const items = asignaturas.flatMap(a => a.periodos[id]?.items ?? [])
      return items.length > 0 && items.every(i => i.valor !== null && i.valor >= 3)
    }) },
    { design: 'superacion', titulo: 'Superación', como: 'Sube tu promedio de un periodo al siguiente.', periodos: en((id, antes) => {
      const hoy = nota(id), previa = nota(antes)
      return hoy !== null && previa !== null && hoy > previa
    }) },
    { design: 'constancia', titulo: 'Constancia', como: 'Mantén un promedio de 4,0 o más en dos periodos seguidos.', periodos: en((id, antes) => (nota(id) ?? 0) >= 4 && (nota(antes) ?? 0) >= 4) },
  ]
  for (const [design, titulo, patron] of MATERIAS) {
    const propias = asignaturas.filter(a => MATERIAS.find(([, , p]) => p.test(plain(a.asignatura)))?.[2] === patron)
    if (propias.length) lista.push({
      design, titulo, como: superior(propias.map(a => a.asignatura).join(' o ')),
      periodos: en(id => propias.some(a => (a.periodos[id]?.nota ?? 0) >= 4.6)),
    })
  }
  return lista
}

/** Todas las insignias del colegio, sin los datos de un estudiante. */
export const catalogoEscolar = (): InsigniaEscolar[] => [
  ...insigniasEscolares({ periodos: [], asignaturas: [] }),
  ...MATERIAS.map(([design, titulo, , materia]) => ({ design, titulo, como: superior(materia), periodos: [] })),
]
