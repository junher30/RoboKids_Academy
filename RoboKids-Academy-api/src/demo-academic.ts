import type { Database } from './database.js'
import type { Credential } from './identity/passwords.js'
import { demoDate, demoYear, salesDemo } from './demo-dates.js'
import { demoStudent, demoTeacher } from './demo.js'

// Datos académicos de demostración (fase 2): el curso 3.° A con sus diez asignaturas, a mitad del año escolar.
// El primer periodo está cerrado y el segundo en curso, sin la evaluación final. Todo es ficticio.
// Antes estos datos se generaban en el navegador; ahora viven en la base y los lee la API como cualquier otro.

const year = demoYear, date = demoDate
const email = (nombre: string) => nombre.normalize('NFD').replace(/[^a-zA-Z ]/g, '').toLowerCase().replace(' ', '.') + '@demo.example.test'

const CURSO = '3.° A'
const DIRECTOR = 'Carlos Ramírez'
const ESTUDIANTES = ['Sofía Herrera', 'Mateo Rodríguez', 'Valentina López', 'Samuel García', 'Isabella Martínez', 'Santiago Torres', 'Mariana Castro', 'Emiliano Vargas']
const BASE: Record<string, number> = {
  'Sofía Herrera': 4.4, 'Mateo Rodríguez': 3.9, 'Valentina López': 4.3, 'Samuel García': 3.4,
  'Isabella Martínez': 4.1, 'Santiago Torres': 3.7, 'Mariana Castro': 4.5, 'Emiliano Vargas': 3.2,
}

const PERIODOS = [
  { numero: 1, nombre: 'Primer periodo', inicio: date(1, 26), fin: date(4, 10), cerrado: true },
  { numero: 2, nombre: 'Segundo periodo', inicio: date(4, 13), fin: salesDemo ? date(7, 3) : date(6, 19), cerrado: false },
  { numero: 3, nombre: 'Tercer periodo', inicio: date(7, 6), fin: date(9, 11), cerrado: false },
  { numero: 4, nombre: 'Cuarto periodo', inicio: date(9, 14), fin: date(11, 27), cerrado: false },
]

type Asignatura = { id: string; nombre: string; area: string; docente: string; ih: number; logros: [string, string]; plan: [string, string][] }
const ASIGNATURAS: Asignatura[] = [
  { id: 'mat', nombre: 'Matemáticas', area: 'Matemáticas', docente: 'Laura Medina', ih: 5,
    logros: ['Resuelve problemas de suma y resta con números hasta 9999.', 'Usa la multiplicación para resolver problemas de repartos y arreglos.'],
    plan: [['Semanas 1 y 2', 'Repaso de suma y resta con llevadas'], ['Semanas 3 y 4', 'Tablas de multiplicar del 2 al 9'], ['Semanas 5 a 7', 'Problemas de multiplicación'], ['Semanas 8 y 9', 'Introducción a la división'], ['Semana 10', 'Evaluación final y plan de mejoramiento']] },
  { id: 'len', nombre: 'Lenguaje', area: 'Humanidades', docente: 'Patricia Suárez', ih: 5,
    logros: ['Comprende textos narrativos e identifica personajes, tiempo y lugar.', 'Escribe descripciones con inicio, desarrollo y cierre.'],
    plan: [['Semanas 1 y 2', 'El cuento: inicio, nudo y desenlace'], ['Semanas 3 a 5', 'La descripción de personas y lugares'], ['Semanas 6 y 7', 'Uso de mayúsculas y signos de puntuación'], ['Semanas 8 y 9', 'Lectura en voz alta y comprensión'], ['Semana 10', 'Evaluación final']] },
  { id: 'nat', nombre: 'Ciencias Naturales', area: 'Ciencias Naturales', docente: 'Jorge Cárdenas', ih: 3,
    logros: ['Clasifica seres vivos según sus características.', 'Explica el ciclo del agua con ejemplos de su entorno.'],
    plan: [['Semanas 1 a 3', 'Seres vivos y no vivos'], ['Semanas 4 a 6', 'Las plantas y sus partes: germinador'], ['Semanas 7 a 9', 'El ciclo del agua'], ['Semana 10', 'Evaluación final']] },
  { id: 'soc', nombre: 'Ciencias Sociales', area: 'Ciencias Sociales', docente: 'Diana Pardo', ih: 3,
    logros: ['Ubica su municipio y departamento en el mapa de Colombia.', 'Reconoce las regiones naturales de Colombia y sus paisajes.'],
    plan: [['Semanas 1 a 3', 'Mi municipio y mi departamento'], ['Semanas 4 a 7', 'Regiones naturales de Colombia'], ['Semanas 8 y 9', 'Símbolos patrios'], ['Semana 10', 'Evaluación final']] },
  { id: 'ing', nombre: 'Inglés', area: 'Humanidades', docente: 'Andrés Quintero', ih: 3,
    logros: ['Saluda, se presenta y describe a su familia en inglés.', 'Nombra objetos del salón y rutinas diarias en inglés.'],
    plan: [['Semanas 1 a 3', 'My family'], ['Semanas 4 a 6', 'The classroom'], ['Semanas 7 a 9', 'Daily routines'], ['Semana 10', 'Final test and spelling bee']] },
  { id: 'tec', nombre: 'Tecnología e Informática', area: 'Tecnología e Informática', docente: DIRECTOR, ih: 2,
    logros: ['Identifica las piezas de un circuito eléctrico simple.', 'Arma y programa un robot sencillo siguiendo una secuencia.'],
    plan: [['Semanas 1 y 2', 'Piezas del circuito eléctrico'], ['Semanas 3 a 5', 'Armado del ventilador FAN'], ['Semanas 6 y 7', 'Laboratorio de la brisa'], ['Semanas 8 y 9', 'Programación por bloques'], ['Semana 10', 'Feria de ciencia y robótica']] },
  { id: 'art', nombre: 'Educación Artística', area: 'Educación Artística', docente: 'Natalia Ríos', ih: 2,
    logros: ['Usa colores primarios y secundarios en composiciones propias.', 'Representa escenas con títeres y expresión corporal.'],
    plan: [['Semanas 1 a 4', 'Colores primarios y secundarios'], ['Semanas 5 a 8', 'Títeres con material reciclado'], ['Semanas 9 y 10', 'Muestra artística']] },
  { id: 'fis', nombre: 'Educación Física', area: 'Educación Física', docente: 'Felipe Arango', ih: 2,
    logros: ['Coordina desplazamientos y saltos en juegos de equipo.', 'Respeta las reglas y el turno en juegos predeportivos.'],
    plan: [['Semanas 1 a 4', 'Desplazamientos y saltos'], ['Semanas 5 a 8', 'Juegos predeportivos'], ['Semanas 9 y 10', 'Festival de juegos']] },
  { id: 'eti', nombre: 'Ética y Valores', area: 'Ética y Valores', docente: 'Diana Pardo', ih: 1,
    logros: ['Reconoce sus emociones y las expresa con respeto.', 'Propone acuerdos para la convivencia del salón.'],
    plan: [['Semanas 1 a 5', 'Mis emociones'], ['Semanas 6 a 10', 'Acuerdos de convivencia']] },
  { id: 'rel', nombre: 'Educación Religiosa', area: 'Educación Religiosa', docente: 'Patricia Suárez', ih: 1,
    logros: ['Reconoce el valor de la solidaridad en su comunidad.', 'Participa en actividades que promueven el cuidado del otro.'],
    plan: [['Semanas 1 a 5', 'La solidaridad'], ['Semanas 6 a 10', 'El cuidado del otro']] },
]

// Actividades evaluativas: el primer periodo tiene sus cuatro notas; el segundo aún no tiene la evaluación final.
const ITEMS: Record<number, [string, number, [number, number]][]> = {
  1: [['Taller 1', 25, [2, 13]], ['Taller 2', 25, [3, 6]], ['Evaluación parcial', 25, [3, 20]], ['Evaluación final', 25, [4, 3]]],
  2: [['Taller 1', 20, [4, 24]], ['Taller 2', 20, [5, 8]], ['Evaluación parcial', 20, [5, 22]], ['Participación', 20, [6, 5]], ['Evaluación final', 20, [6, 17]]],
}

const RECOMENDACIONES: Record<string, string[]> = {
  Superior: ['Sigue así: tus aportes ayudan al grupo. Te invitamos a apoyar a tus compañeros.', 'Excelente desempeño. Puedes profundizar con las lecturas complementarias.'],
  Alto: ['Buen trabajo. Repasa en casa los temas de la última unidad para llegar a superior.', 'Vas muy bien; cuida la entrega puntual de los talleres.'],
  Básico: ['Practica 15 minutos diarios en casa y pregunta en clase cuando tengas dudas.', 'Necesitas mayor constancia: revisa el cuaderno y completa los talleres pendientes.'],
  Bajo: ['Asiste a las tutorías del jueves y trabaja con tu familia el plan de mejoramiento.'],
}
const desempeno = (nota: number) => nota >= 4.6 ? 'Superior' : nota >= 4 ? 'Alto' : nota >= 3 ? 'Básico' : 'Bajo'

// Números repetibles a partir de un texto: la misma corrida da siempre las mismas notas.
function rng(key: string) {
  let h = 2166136261
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}
const nota = (n: number) => Math.min(5, Math.max(2.4, Math.round(n * 10) / 10))
const promedio = (l: number[]) => Math.round(l.reduce((a, b) => a + b, 0) / l.length * 10) / 10

/** Notas de un estudiante en una asignatura, por periodo. `null` es una actividad aún sin calificar. */
function notas(estudiante: string, asignatura: string): Record<number, (number | null)[]> {
  const r = rng(estudiante + asignatura)
  const nivel = (BASE[estudiante] ?? 4) + (r() - 0.5) * 0.8
  const p2 = ITEMS[2].map((_, i) => i === 4 ? null : nota(nivel + (r() - 0.5) * 1.1))
  const r1 = rng(estudiante + asignatura + 'p1')
  return { 1: ITEMS[1].map(() => nota(nivel + (r1() - 0.5) * 0.9)), 2: p2 }
}

export async function seedAcademicDemo(db: Database, credential: Credential) {
  // Se crea una sola vez: volver a correr el script no duplica notas.
  if (await db.curso.findUnique({ where: { nombre: CURSO } })) return
  const cuenta = (nombre: string, mail: string, codigo: 'profesor' | 'estudiante') => db.usuario.upsert({
    where: { email: mail }, update: {},
    create: { nombre, email: mail, ...credential, estado: 'habilitado', roles: { create: { rol: { connect: { codigo } } } } },
  })
  const docentes = new Map<string, string>()
  for (const nombre of new Set(ASIGNATURAS.map(a => a.docente))) {
    docentes.set(nombre, (await cuenta(nombre, nombre === DIRECTOR ? demoTeacher : email(nombre), 'profesor')).id)
  }
  const estudiantes = new Map<string, string>()
  for (const nombre of ESTUDIANTES) estudiantes.set(nombre, (await cuenta(nombre, nombre === 'Sofía Herrera' ? demoStudent : email(nombre), 'estudiante')).id)

  const periodos = new Map<number, string>()
  for (const p of PERIODOS) {
    periodos.set(p.numero, (await db.periodo.upsert({ where: { anio_numero: { anio: year, numero: p.numero } }, update: {}, create: { anio: year, ...p } })).id)
  }
  const curso = await db.curso.create({ data: {
    nombre: CURSO, directorId: docentes.get(DIRECTOR),
    matriculas: { create: [...estudiantes.values()].map(estudianteId => ({ estudianteId })) },
  } })

  for (const a of ASIGNATURAS) {
    const asignatura = await db.asignatura.upsert({ where: { nombre: a.nombre }, update: {}, create: { nombre: a.nombre, area: a.area } })
    const docenteId = docentes.get(a.docente)!
    const carga = await db.carga.create({ data: { cursoId: curso.id, asignaturaId: asignatura.id, docenteId, intensidad: a.ih } })
    const valores = new Map(ESTUDIANTES.map(e => [e, notas(e, a.id)]))
    for (const numero of [1, 2]) {
      const periodoId = periodos.get(numero)!
      await db.logro.create({ data: { cargaId: carga.id, periodoId, orden: 0, descripcion: a.logros[numero - 1] } })
      const items: { id: string; fecha: Date | null }[] = []
      for (const [orden, [nombre, peso, [m, d]]] of ITEMS[numero].entries()) {
        items.push(await db.itemEvaluacion.create({ data: { cargaId: carga.id, periodoId, nombre, peso, fecha: date(m, d), orden } }))
      }
      await db.notaParcial.createMany({ data: ESTUDIANTES.flatMap(e => items.flatMap((item, i) => {
        const valor = valores.get(e)![numero][i]
        // Calificada dos días después de la actividad; el historial de notas toma esta fecha.
        return valor === null ? [] : [{ itemId: item.id, estudianteId: estudiantes.get(e)!, valor, profesorId: docenteId, fecha: new Date(item.fecha!.getTime() + 2 * 86_400_000 + 15 * 3_600_000) }]
      })) })
      // Recomendación del boletín (al cierre) en el primer periodo; recomendación parcial en el segundo.
      await db.recomendacion.createMany({ data: ESTUDIANTES.map(e => {
        const lista = RECOMENDACIONES[desempeno(promedio(valores.get(e)![numero].filter((n): n is number => n !== null)))]!
        return {
          cargaId: carga.id, periodoId, estudianteId: estudiantes.get(e)!, tipo: numero === 1 ? 'boletin' : 'parcial',
          texto: lista[Math.floor(rng(e + a.id + numero)() * lista.length)]!, fecha: numero === 1 ? date(4, 10) : date(6, 9),
        }
      }) })
    }
    await db.planActividad.createMany({ data: a.plan.map(([semanas, actividad], orden) => ({ cargaId: carga.id, periodoId: periodos.get(2)!, orden, semanas, actividad })) })
  }
}

// Horario de 3.° A: seis bloques de lunes a viernes (los de plan lector y dirección de grupo no son de la carga).
const BLOQUES = [['07:00', '07:55'], ['07:55', '08:50'], ['08:50', '09:45'], ['10:15', '11:10'], ['11:10', '12:05'], ['12:05', '13:00']] as const
const SEMANA: (string | null)[][] = [
  ['mat', 'len', 'nat', 'ing', 'soc', 'art'],
  ['len', 'tec', 'mat', 'fis', 'ing', 'eti'],
  ['mat', 'len', 'soc', 'nat', 'fis', 'rel'],
  ['len', 'mat', 'ing', 'tec', 'nat', 'art'],
  ['mat', 'len', 'soc', null, null, null],
]

/** Registra el horario de demostración del curso si aún no tiene ninguno. */
export async function seedScheduleDemo(db: Database) {
  const curso = await db.curso.findUnique({ where: { nombre: CURSO }, select: { id: true } })
  if (!curso || await db.horarioClase.count({ where: { carga: { cursoId: curso.id } } })) return
  const cargas = await db.carga.findMany({ where: { cursoId: curso.id }, select: { id: true, asignatura: { select: { nombre: true } } } })
  const carga = (codigo: string) => cargas.find(c => c.asignatura.nombre === ASIGNATURAS.find(a => a.id === codigo)?.nombre)?.id
  const data = SEMANA.flatMap((fila, d) => fila.flatMap((codigo, b) => {
    const cargaId = codigo ? carga(codigo) : undefined
    return cargaId ? [{ cargaId, dia: d + 1, inicio: BLOQUES[b]![0], fin: BLOQUES[b]![1] }] : []
  }))
  await db.horarioClase.createMany({ data })
}
