// Datos simulados de la plataforma escolar para las cuentas de demostración.
// Todo es ficticio y se genera igual en cada visita a partir del nombre de la persona.
// Fecha de referencia: 10 de junio, a mitad del año escolar (calendario A).

import { performance } from '@/components/Grade'

const year = new Date().getFullYear()
export const TODAY = new Date(year, 5, 10)
export const date = (d: Date, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => d.toLocaleDateString('es-CO', opts)
const d = (month: number, day: number) => new Date(year, month - 1, day)

/** Cuentas de demostración: el profesor, la estudiante y sus compañeros. */
export const isDemo = (email: string) => email.endsWith('.demo@example.test') || email.endsWith('@demo.example.test')

export const TEACHER = 'Carlos Ramírez'
export const GROUPS: Record<string, string[]> = {
  'Robótica 3.° A': ['Sofía Herrera', 'Mateo Rodríguez', 'Valentina López', 'Samuel García', 'Isabella Martínez', 'Santiago Torres', 'Mariana Castro', 'Emiliano Vargas'],
  'Robótica Transición B': ['Antonella Ruiz', 'Thiago Moreno', 'Salomé Jiménez', 'Jerónimo Díaz', 'Luciana Rojas', 'Martín Ortiz'],
}
export const CLASS = GROUPS['Robótica 3.° A']
const BASE: Record<string, number> = {
  'Sofía Herrera': 4.4, 'Mateo Rodríguez': 3.9, 'Valentina López': 4.3, 'Samuel García': 3.4, 'Isabella Martínez': 4.1, 'Santiago Torres': 3.7,
  'Mariana Castro': 4.5, 'Emiliano Vargas': 3.2, 'Antonella Ruiz': 4.4, 'Thiago Moreno': 3.8, 'Salomé Jiménez': 4.7, 'Jerónimo Díaz': 3.5,
  'Luciana Rojas': 4.0, 'Martín Ortiz': 3.6,
}

export type Subject = { id: string; nombre: string; docente: string; ih: number }
export const SUBJECTS: Subject[] = [
  { id: 'mat', nombre: 'Matemáticas', docente: 'Laura Medina', ih: 5 },
  { id: 'len', nombre: 'Lenguaje', docente: 'Patricia Suárez', ih: 5 },
  { id: 'nat', nombre: 'Ciencias Naturales', docente: 'Jorge Cárdenas', ih: 3 },
  { id: 'soc', nombre: 'Ciencias Sociales', docente: 'Diana Pardo', ih: 3 },
  { id: 'ing', nombre: 'Inglés', docente: 'Andrés Quintero', ih: 3 },
  { id: 'tec', nombre: 'Tecnología e Informática', docente: TEACHER, ih: 2 },
  { id: 'art', nombre: 'Educación Artística', docente: 'Natalia Ríos', ih: 2 },
  { id: 'fis', nombre: 'Educación Física', docente: 'Felipe Arango', ih: 2 },
  { id: 'eti', nombre: 'Ética y Valores', docente: 'Diana Pardo', ih: 1 },
  { id: 'rel', nombre: 'Educación Religiosa', docente: 'Patricia Suárez', ih: 1 },
]
export const subject = (id: string) => SUBJECTS.find(s => s.id === id)

// Horario semanal de 3.° A. `null` es una hora libre; los demás códigos no son asignaturas.
export const BLOCKS = ['7:00 – 7:55', '7:55 – 8:50', '8:50 – 9:45', '10:15 – 11:10', '11:10 – 12:05', '12:05 – 13:00']
export const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes']
export const SCHEDULE: (string | null)[][] = [
  ['mat', 'len', 'nat', 'ing', 'soc', 'art'],
  ['len', 'tec', 'mat', 'fis', 'ing', 'eti'],
  ['mat', 'len', 'soc', 'nat', 'fis', 'rel'],
  ['len', 'mat', 'ing', 'tec', 'nat', 'art'],
  ['mat', 'len', 'soc', 'lec', 'dir', null],
]
export const EXTRA: Record<string, string> = { lec: 'Plan lector', dir: 'Dirección de grupo' }
// Horario del profesor: [día, bloque, clase, grupo, lugar].
export const TEACHER_SCHEDULE: [number, number, string, string, string][] = [
  [1, 1, 'Tecnología e Informática', '3.° A', 'Laboratorio de robótica'],
  [2, 2, 'Robótica', 'Transición B', 'Laboratorio de robótica'],
  [3, 3, 'Tecnología e Informática', '3.° A', 'Sala de sistemas'],
  [4, 3, 'Atención a familias', '—', 'Sala de profesores'],
  [4, 4, 'Dirección de grupo', '3.° A', 'Aula 3.° A'],
]
export const OFFICE_HOURS: [string, string, string, string][] = [
  ['Laura Medina', 'Matemáticas', 'Lunes, 12:05 a 13:00', 'Sala de profesores'],
  ['Patricia Suárez', 'Lenguaje y Educación Religiosa', 'Martes, 11:10 a 12:05', 'Biblioteca'],
  ['Jorge Cárdenas', 'Ciencias Naturales', 'Miércoles, 7:00 a 7:55', 'Laboratorio de ciencias'],
  ['Diana Pardo', 'Ciencias Sociales y Ética', 'Miércoles, 12:05 a 13:00', 'Sala de profesores'],
  ['Andrés Quintero', 'Inglés', 'Jueves, 7:00 a 7:55', 'Aula de idiomas'],
  [TEACHER, 'Tecnología e Informática · Director de 3.° A', 'Viernes, 10:15 a 11:10', 'Sala de profesores'],
  ['Natalia Ríos', 'Educación Artística', 'Viernes, 7:55 a 8:50', 'Aula de artes'],
  ['Felipe Arango', 'Educación Física', 'Viernes, 11:10 a 12:05', 'Coliseo'],
]

// Números pseudoaleatorios repetibles a partir de un texto.
function rng(key: string) {
  let h = 2166136261
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}
const round = (n: number) => Math.round(n * 10) / 10
const clamp = (n: number) => Math.min(5, Math.max(2.4, round(n)))
export const avg = (list: number[]) => list.length ? round(list.reduce((a, b) => a + b, 0) / list.length) : null

export const P2_ITEMS = ['Taller 1', 'Taller 2', 'Evaluación parcial', 'Participación', 'Evaluación final']
export type Grades = { subject: Subject; p1: number; items: (number | null)[]; p2: number }

/** Notas por asignatura: primer periodo cerrado y segundo periodo en curso (falta la evaluación final). */
export function grades(student: string): Grades[] {
  const base = BASE[student] ?? 4
  return SUBJECTS.map(s => {
    const r = rng(student + s.id)
    const level = base + (r() - 0.5) * 0.8
    const items = P2_ITEMS.map((_, i) => i === 4 ? null : clamp(level + (r() - 0.5) * 1.1))
    return { subject: s, p1: clamp(level + (r() - 0.5) * 0.6), items, p2: avg(items.filter((n): n is number => n !== null))! }
  })
}


export const ACHIEVEMENTS: Record<string, [string, string]> = {
  mat: ['Resuelve problemas de suma y resta con números hasta 9999.', 'Usa la multiplicación para resolver problemas de repartos y arreglos.'],
  len: ['Comprende textos narrativos e identifica personajes, tiempo y lugar.', 'Escribe descripciones con inicio, desarrollo y cierre.'],
  nat: ['Clasifica seres vivos según sus características.', 'Explica el ciclo del agua con ejemplos de su entorno.'],
  soc: ['Ubica su municipio y departamento en el mapa de Colombia.', 'Reconoce las regiones naturales de Colombia y sus paisajes.'],
  ing: ['Saluda, se presenta y describe a su familia en inglés.', 'Nombra objetos del salón y rutinas diarias en inglés.'],
  tec: ['Identifica las piezas de un circuito eléctrico simple.', 'Arma y programa un robot sencillo siguiendo una secuencia.'],
  art: ['Usa colores primarios y secundarios en composiciones propias.', 'Representa escenas con títeres y expresión corporal.'],
  fis: ['Coordina desplazamientos y saltos en juegos de equipo.', 'Respeta las reglas y el turno en juegos predeportivos.'],
  eti: ['Reconoce sus emociones y las expresa con respeto.', 'Propone acuerdos para la convivencia del salón.'],
  rel: ['Reconoce el valor de la solidaridad en su comunidad.', 'Participa en actividades que promueven el cuidado del otro.'],
}
const RECOMMENDATIONS: Record<string, string[]> = {
  Superior: ['Sigue así: tus aportes ayudan al grupo. Te invitamos a apoyar a tus compañeros.', 'Excelente desempeño. Puedes profundizar con las lecturas complementarias.'],
  Alto: ['Buen trabajo. Repasa en casa los temas de la última unidad para llegar a superior.', 'Vas muy bien; cuida la entrega puntual de los talleres.'],
  Básico: ['Practica 15 minutos diarios en casa y pregunta en clase cuando tengas dudas.', 'Necesitas mayor constancia: revisa el cuaderno y completa los talleres pendientes.'],
  Bajo: ['Asiste a las tutorías del jueves y trabaja con tu familia el plan de mejoramiento.'],
}
export const recommendation = (student: string, subjectId: string, nota: number, period: number) => {
  const list = RECOMMENDATIONS[performance(nota)]
  return list[Math.floor(rng(student + subjectId + period)() * list.length)]
}

export type Absence = { fecha: Date; motivo: string; excusa: boolean }
const REASONS: [string, boolean][] = [['Cita médica', true], ['Calamidad familiar', true], ['Enfermedad', true], ['Sin justificar', false], ['Viaje familiar', true]]

/** Inasistencias del año: días de clase completos. Las fallas por asignatura salen del horario de ese día. */
export function absences(student: string): Absence[] {
  const r = rng(student + 'ausencias')
  const count = student === 'Sofía Herrera' ? 3 : 1 + Math.floor(r() * 5)
  const days: Absence[] = []
  while (days.length < count) {
    const fecha = new Date(year, 1 + Math.floor(r() * 4), 2 + Math.floor(r() * 26))
    if (fecha.getDay() === 0 || fecha.getDay() === 6 || fecha >= TODAY || days.some(a => +a.fecha === +fecha)) continue
    const [motivo, excusa] = REASONS[Math.floor(r() * REASONS.length)]
    days.push({ fecha, motivo, excusa })
  }
  return days.sort((a, b) => +a.fecha - +b.fecha)
}
export const P2_START = d(4, 13)
export function fallas(student: string) {
  const counts = Object.fromEntries(SUBJECTS.map(s => [s.id, [0, 0]])) as Record<string, number[]>
  for (const a of absences(student)) {
    for (const id of SCHEDULE[a.fecha.getDay() - 1] ?? []) if (id && counts[id]) counts[id][a.fecha < P2_START ? 0 : 1]++
  }
  return counts
}

export type Message = { id: string; de: string; rol: string; asunto: string; fecha: Date; cuerpo: string }
export const STUDENT_MESSAGES: Message[] = [
  { id: 'm1', de: TEACHER, rol: 'Director de grupo', asunto: 'Reunión de familias del segundo periodo', fecha: d(6, 9), cuerpo: 'Les recuerdo que el viernes 19 de junio a las 7:00 a. m. tendremos la reunión de familias para revisar el avance del segundo periodo. Por favor confirmen asistencia.' },
  { id: 'm2', de: 'Laura Medina', rol: 'Matemáticas', asunto: 'Taller de multiplicación', fecha: d(6, 8), cuerpo: 'El taller de multiplicación se entrega el jueves. Pueden usar las tablas del cuaderno. ¡Ánimo!' },
  { id: 'm3', de: 'Coordinación académica', rol: 'Coordinación', asunto: 'Calendario de evaluaciones finales', fecha: d(6, 5), cuerpo: 'Las evaluaciones finales del segundo periodo serán del 15 al 18 de junio. Revisen la agenda virtual para ver las fechas de cada asignatura.' },
  { id: 'm4', de: 'Andrés Quintero', rol: 'Inglés', asunto: 'Spelling bee', fecha: d(6, 2), cuerpo: 'Practiquen las palabras de la lista para el spelling bee del grupo. Great job last week!' },
  { id: 'm5', de: 'Jorge Cárdenas', rol: 'Ciencias Naturales', asunto: 'Materiales para el experimento', fecha: d(5, 28), cuerpo: 'Para la clase del jueves traigan un frasco de vidrio, algodón y semillas de fríjol.' },
  { id: 'm6', de: 'Bienestar estudiantil', rol: 'Bienestar', asunto: 'Semana de la convivencia', fecha: d(5, 20), cuerpo: 'Durante la semana de la convivencia haremos actividades en el descanso. ¡Participa con tu grupo!' },
]
export const TEACHER_MESSAGES: Message[] = [
  { id: 't1', de: 'Acudiente de Samuel García', rol: 'Familia', asunto: 'Excusa por inasistencia', fecha: d(6, 9), cuerpo: 'Buenos días, profesor. Samuel no pudo asistir ayer por una cita médica. Adjunto la constancia. Gracias.' },
  { id: 't2', de: 'Coordinación académica', rol: 'Coordinación', asunto: 'Cierre de notas del segundo periodo', fecha: d(6, 8), cuerpo: 'Recuerden registrar todas las notas del segundo periodo antes del 19 de junio. Después la plataforma cierra el periodo.' },
  { id: 't3', de: 'Acudiente de Emiliano Vargas', rol: 'Familia', asunto: 'Solicitud de cita', fecha: d(6, 6), cuerpo: 'Quisiera una cita para hablar del avance de Emiliano en el periodo. ¿Podría ser en su horario de atención del jueves?' },
  { id: 't4', de: 'Rectoría', rol: 'Rectoría', asunto: 'Feria de ciencia y robótica', fecha: d(6, 3), cuerpo: 'La feria será el 12 de junio en el coliseo. Cada grupo de robótica presentará un proyecto. Gracias por su apoyo.' },
  { id: 't5', de: 'Laura Medina', rol: 'Docente', asunto: 'Estudiantes con dificultades en 3.° A', fecha: d(5, 29), cuerpo: 'Como director de grupo, te comparto que Samuel y Emiliano necesitan refuerzo en multiplicación. Podemos coordinar tutorías.' },
]

export type Circular = { id: string; numero: number; titulo: string; fecha: Date; para: string; cuerpo: string }
export const CIRCULARS: Circular[] = [
  { id: 'c1', numero: 18, titulo: 'Vacaciones de mitad de año', fecha: d(6, 5), para: 'Familias y estudiantes', cuerpo: 'Las vacaciones de mitad de año van del 22 de junio al 10 de julio. Las clases del tercer periodo comienzan el lunes 13 de julio en el horario habitual.' },
  { id: 'c2', numero: 17, titulo: 'Entrega de boletines del segundo periodo', fecha: d(6, 1), para: 'Familias', cuerpo: 'La entrega de boletines será el viernes 19 de junio de 7:00 a 10:00 a. m. con el director de grupo. Las familias deben estar a paz y salvo.' },
  { id: 'c3', numero: 16, titulo: 'Feria de ciencia y robótica', fecha: d(5, 25), para: 'Toda la comunidad', cuerpo: 'Invitamos a la feria de ciencia y robótica el 12 de junio en el coliseo. Los grupos de IA y Mecatrónica mostrarán sus robots.' },
  { id: 'c4', numero: 15, titulo: 'Simulacro de evacuación', fecha: d(5, 12), para: 'Toda la comunidad', cuerpo: 'El 20 de mayo haremos un simulacro de evacuación a las 9:00 a. m. Repasen con sus hijos la ruta y el punto de encuentro.' },
  { id: 'c5', numero: 14, titulo: 'Uniforme de educación física', fecha: d(4, 20), para: 'Familias', cuerpo: 'Recordamos que el uniforme de educación física se usa solo los días de clase de esta asignatura, según el horario del grupo.' },
]

export type Task = { id: string; materia: string; titulo: string; detalle: string; enviada: Date; entrega: Date }
export const TASKS: Task[] = [
  { id: 'k1', materia: 'mat', titulo: 'Taller de multiplicación', detalle: 'Resuelve los ejercicios 1 a 10 de la página 84. Muestra el procedimiento.', enviada: d(6, 8), entrega: d(6, 11) },
  { id: 'k2', materia: 'tec', titulo: 'Video del compactador', detalle: 'Graba un video de un minuto explicando cómo funciona tu compactador.', enviada: d(6, 4), entrega: d(6, 12) },
  { id: 'k3', materia: 'len', titulo: 'Mi cuento favorito', detalle: 'Escribe un resumen de tu cuento favorito con inicio, nudo y desenlace.', enviada: d(6, 3), entrega: d(6, 10) },
  { id: 'k4', materia: 'nat', titulo: 'Germinador de fríjol', detalle: 'Registra cada día en tu cuaderno cómo cambia la semilla. Dibuja lo que observas.', enviada: d(5, 28), entrega: d(6, 15) },
  { id: 'k5', materia: 'ing', titulo: 'My family tree', detalle: 'Make a family tree with photos or drawings and write the names in English.', enviada: d(5, 26), entrega: d(6, 5) },
  { id: 'k6', materia: 'soc', titulo: 'Mapa de las regiones', detalle: 'Colorea el mapa de las regiones naturales de Colombia y escribe un producto típico de cada una.', enviada: d(5, 20), entrega: d(5, 29) },
]
/** Quién leyó cada tarea y cuándo. Las tareas recientes tienen menos lecturas. */
export function readers(task: Task) {
  const r = rng(task.id)
  return CLASS.flatMap(name => {
    const late = (+TODAY - +task.enviada) / 86400000
    if (name === 'Sofía Herrera' ? task.id === 'k1' : r() > Math.min(0.95, 0.45 + late * 0.06)) return []
    return [{ name, fecha: new Date(+task.enviada + Math.floor(r() * Math.min(late, 3) + 0.3) * 86400000) }]
  })
}
/** Si el estudiante entregó una tarea ya vencida. A quienes tienen promedio bajo se les pasa alguna. */
export const delivered = (task: Task, student: string) => task.entrega < TODAY && rng(task.id + student)() > ((BASE[student] ?? 4) < 3.6 ? 0.35 : 0.06)

export type AgendaEntry = { fecha: Date; tipo: 'Tarea' | 'Evaluación' | 'Evento'; titulo: string; materia?: string }
export const AGENDA = ([
  ...TASKS.map(t => ({ fecha: t.entrega, tipo: 'Tarea' as const, titulo: t.titulo, materia: t.materia })),
  { fecha: d(6, 12), tipo: 'Evento', titulo: 'Feria de ciencia y robótica' },
  { fecha: d(6, 15), tipo: 'Evaluación', titulo: 'Evaluación final', materia: 'mat' },
  { fecha: d(6, 16), tipo: 'Evaluación', titulo: 'Evaluación final', materia: 'len' },
  { fecha: d(6, 16), tipo: 'Evaluación', titulo: 'Evaluación final', materia: 'ing' },
  { fecha: d(6, 17), tipo: 'Evaluación', titulo: 'Evaluación final', materia: 'nat' },
  { fecha: d(6, 18), tipo: 'Evaluación', titulo: 'Evaluación final', materia: 'soc' },
  { fecha: d(6, 19), tipo: 'Evento', titulo: 'Entrega de boletines y reunión de familias' },
  { fecha: d(6, 22), tipo: 'Evento', titulo: 'Inicio de vacaciones de mitad de año' },
] as AgendaEntry[]).sort((a, b) => +a.fecha - +b.fecha)

export type Candidate = { nombre: string; grado: string; votos: number; propuestas: [string, number][] }
export const ELECTIONS: Record<string, { cargo: string; fecha: Date; texto: string; candidatos: Candidate[] }> = {
  personero: {
    cargo: 'Personería estudiantil', fecha: d(3, 6),
    texto: 'Promueve los derechos y deberes de los estudiantes. Lo eligen todos los estudiantes entre los de último grado.',
    candidatos: [
      { nombre: 'Daniela Ospina', grado: '11.°', votos: 412, propuestas: [['Buzón de sugerencias en cada piso', 100], ['Torneo interclases de fútbol y voleibol', 60], ['Club de lectura en los descansos', 30]] },
      { nombre: 'Juan Esteban Rueda', grado: '11.°', votos: 298, propuestas: [['Más actividades culturales', 0]] },
      { nombre: 'Voto en blanco', grado: '', votos: 41, propuestas: [] },
    ],
  },
  procurador: {
    cargo: 'Procuraduría estudiantil', fecha: d(3, 6),
    texto: 'Vigila que se cumpla el manual de convivencia y acompaña la solución de conflictos entre estudiantes.',
    candidatos: [
      { nombre: 'Camila Restrepo', grado: '10.°', votos: 389, propuestas: [['Mediadores de paz en cada grado', 80], ['Campaña contra el acoso escolar', 50]] },
      { nombre: 'Tomás Villegas', grado: '10.°', votos: 321, propuestas: [['Charlas sobre el manual de convivencia', 0]] },
      { nombre: 'Voto en blanco', grado: '', votos: 41, propuestas: [] },
    ],
  },
  contralor: {
    cargo: 'Contraloría estudiantil', fecha: d(3, 6),
    texto: 'Vela por el buen uso de los recursos y bienes del colegio, como la tienda escolar y los materiales.',
    candidatos: [
      { nombre: 'Sebastián Mejía', grado: '11.°', votos: 455, propuestas: [['Informe trimestral de la tienda escolar', 70], ['Cuidado de los kits de robótica', 90], ['Reciclaje en cada salón', 40]] },
      { nombre: 'Laura Giraldo', grado: '10.°', votos: 255, propuestas: [['Revisión de precios de la tienda', 0]] },
      { nombre: 'Voto en blanco', grado: '', votos: 41, propuestas: [] },
    ],
  },
}

export const PLAN: Record<string, [string, string][]> = {
  mat: [['Semanas 1 y 2', 'Repaso de suma y resta con llevadas'], ['Semanas 3 y 4', 'Tablas de multiplicar del 2 al 9'], ['Semanas 5 a 7', 'Problemas de multiplicación'], ['Semanas 8 y 9', 'Introducción a la división'], ['Semana 10', 'Evaluación final y plan de mejoramiento']],
  len: [['Semanas 1 y 2', 'El cuento: inicio, nudo y desenlace'], ['Semanas 3 a 5', 'La descripción de personas y lugares'], ['Semanas 6 y 7', 'Uso de mayúsculas y signos de puntuación'], ['Semanas 8 y 9', 'Lectura en voz alta y comprensión'], ['Semana 10', 'Evaluación final']],
  nat: [['Semanas 1 a 3', 'Seres vivos y no vivos'], ['Semanas 4 a 6', 'Las plantas y sus partes: germinador'], ['Semanas 7 a 9', 'El ciclo del agua'], ['Semana 10', 'Evaluación final']],
  soc: [['Semanas 1 a 3', 'Mi municipio y mi departamento'], ['Semanas 4 a 7', 'Regiones naturales de Colombia'], ['Semanas 8 y 9', 'Símbolos patrios'], ['Semana 10', 'Evaluación final']],
  ing: [['Semanas 1 a 3', 'My family'], ['Semanas 4 a 6', 'The classroom'], ['Semanas 7 a 9', 'Daily routines'], ['Semana 10', 'Final test and spelling bee']],
  tec: [['Semanas 1 y 2', 'Piezas del circuito eléctrico'], ['Semanas 3 a 5', 'Armado del compactador'], ['Semanas 6 y 7', 'Medición de recorridos'], ['Semanas 8 y 9', 'Programación por bloques'], ['Semana 10', 'Feria de ciencia y robótica']],
  art: [['Semanas 1 a 4', 'Colores primarios y secundarios'], ['Semanas 5 a 8', 'Títeres con material reciclado'], ['Semanas 9 y 10', 'Muestra artística']],
  fis: [['Semanas 1 a 4', 'Desplazamientos y saltos'], ['Semanas 5 a 8', 'Juegos predeportivos'], ['Semanas 9 y 10', 'Festival de juegos']],
  eti: [['Semanas 1 a 5', 'Mis emociones'], ['Semanas 6 a 10', 'Acuerdos de convivencia']],
  rel: [['Semanas 1 a 5', 'La solidaridad'], ['Semanas 6 a 10', 'El cuidado del otro']],
}
