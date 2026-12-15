/** Diseños de insignia de RoboKids. Cada uno representa una habilidad de Robótica. */
export type Design = 'velocidad' | 'energia' | 'invento' | 'codigo' | 'construccion' | 'robot'
/** Diseños de la plataforma escolar: llevan laurel en lugar de alas. Se ganan con las notas (escolar/academico/insignias.ts). */
export type SchoolDesign = 'excelencia' | 'destacado' | 'responsable' | 'superacion' | 'constancia'
  | 'matematicas' | 'lenguaje' | 'ciencias' | 'ingles' | 'sociales' | 'tecnologia' | 'arte' | 'deporte' | 'valores'
/** Reconocimientos para docentes: llevan estrellas a los lados. Los códigos son los de la API (administration/recognitions.controller.ts). */
export type TeacherDesign = 'inspirador' | 'innovador' | 'dedicacion' | 'puntualidad' | 'equipo' | 'liderazgo' | 'guia' | 'comunicacion'
export const recognitions: { design: TeacherDesign; titulo: string; texto: string }[] = [
  { design: 'inspirador', titulo: 'Docente inspirador', texto: 'Despierta las ganas de aprender.' },
  { design: 'innovador', titulo: 'Docente innovador', texto: 'Lleva ideas nuevas al salón.' },
  { design: 'dedicacion', titulo: 'Dedicación', texto: 'Da siempre un poco más.' },
  { design: 'puntualidad', titulo: 'Puntualidad', texto: 'Cumple con sus clases y sus notas a tiempo.' },
  { design: 'equipo', titulo: 'Trabajo en equipo', texto: 'Apoya a sus compañeros.' },
  { design: 'liderazgo', titulo: 'Liderazgo', texto: 'Guía proyectos que mueven al colegio.' },
  { design: 'guia', titulo: 'Gran guía', texto: 'Acompaña a cada estudiante.' },
  { design: 'comunicacion', titulo: 'Buena comunicación', texto: 'Mantiene informadas a las familias y al colegio.' },
]
/** Qué premia cada diseño de Robótica. `ejemplo` es un nombre que lleva a ese diseño (ver designFor). */
export const robotics: { design: Design; titulo: string; texto: string; ejemplo: string }[] = [
  { design: 'velocidad', titulo: 'Velocidad', texto: 'Para metas de carreras y recorridos. Por ejemplo, «Piloto veloz».', ejemplo: 'Piloto veloz' },
  { design: 'energia', titulo: 'Energía', texto: 'Para metas de circuitos, pilas y luces. Por ejemplo, «Electricista junior».', ejemplo: 'Electricista junior' },
  { design: 'invento', titulo: 'Invento', texto: 'Para metas de ideas e inventos propios. Por ejemplo, «Pequeño inventor».', ejemplo: 'Pequeño inventor' },
  { design: 'codigo', titulo: 'Código', texto: 'Para metas de bloques y Python. Por ejemplo, «Maestro del código».', ejemplo: 'Maestro del código' },
  { design: 'construccion', titulo: 'Taller', texto: 'Para metas de armado y diseño 3D. Por ejemplo, «Gran constructor».', ejemplo: 'Gran constructor' },
  { design: 'robot', titulo: 'Robot', texto: 'Para metas con robots. Por ejemplo, «Amigo de los robots».', ejemplo: 'Amigo de los robots' },
]
export const designs: Design[] = ['velocidad', 'energia', 'invento', 'codigo', 'construccion', 'robot']

const words: [Design, RegExp][] = [
  ['velocidad', /veloz|velocidad|rapid|carrera|pilot|carro|meta\b/],
  ['energia', /electric|energia|circuito|bateria|corriente|led|luz\b|chispa/],
  ['codigo', /codigo|program|python|bloque|algoritm|logica/],
  ['construccion', /constru|arma|taller|3d|disen|estructura|mecanic|ingenier/],
  ['invento', /invent|idea|creativ|genio|innova|cientific/],
  ['robot', /robot|bot\b|androide|automat/],
]

/** El profesor solo escribe el nombre de la insignia: el diseño sale de sus palabras y, si ninguna coincide, siempre el mismo para ese nombre. */
export function designFor(name: string): Design {
  const plain = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
  const match = words.find(([, pattern]) => pattern.test(plain))
  if (match) return match[0]
  let sum = 0
  for (const letter of plain) sum = (sum * 31 + letter.codePointAt(0)!) >>> 0
  return designs[sum % designs.length]!
}
