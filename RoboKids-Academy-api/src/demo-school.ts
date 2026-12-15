import type { Database } from './database.js'
import { demoDate } from './demo-dates.js'
import { demoStudent, demoTeacher } from './demo.js'
import { dayText, today } from './validation.js'

// Vida escolar de demostración: tareas, circulares, agenda, fallas, atención y elecciones del curso 3.° A. Todo es ficticio.
// Las fallas caen en los dos primeros periodos; las tareas y los eventos, alrededor de hoy, para poder usarlos.
const MS = 86_400_000
const near = (days: number) => new Date(+today() + days * MS)

const TAREAS: [string, string, string, number, number][] = [
  ['Matemáticas', 'Taller de multiplicación', 'Resuelve los ejercicios 1 a 10 de la página 84. Muestra el procedimiento.', -2, 3],
  ['Tecnología e Informática', 'Video del compactador', 'Graba un video de un minuto explicando cómo funciona tu compactador.', -5, 6],
  ['Lenguaje', 'Mi cuento favorito', 'Escribe un resumen de tu cuento favorito con inicio, nudo y desenlace.', -6, 1],
  ['Ciencias Naturales', 'Germinador de fríjol', 'Registra cada día en tu cuaderno cómo cambia la semilla. Dibuja lo que observas.', -12, 8],
  ['Inglés', 'My family tree', 'Make a family tree with photos or drawings and write the names in English.', -15, -4],
  ['Ciencias Sociales', 'Mapa de las regiones', 'Colorea el mapa de las regiones naturales de Colombia y escribe un producto típico de cada una.', -20, -9],
]
const CIRCULARES: [string, string, string, number][] = [
  ['Uniforme de educación física', 'todos', 'Recordamos que el uniforme de educación física se usa solo los días de clase de esta asignatura, según el horario del grupo.', 40],
  ['Entrega de notas a coordinación', 'docentes', 'Las notas del periodo se registran en la plataforma antes del cierre. Después, el periodo solo lo reabre la administración.', 15],
  ['Feria de ciencia y robótica', 'todos', 'Invitamos a la feria de ciencia y robótica en el coliseo. Los grupos de Robótica mostrarán sus robots.', 8],
  ['Simulacro de evacuación', 'estudiantes', 'Haremos un simulacro de evacuación a las 9:00 a. m. Repasa con tu familia la ruta y el punto de encuentro.', 2],
]
const EVENTOS: [string, number, boolean][] = [
  ['Simulacro de evacuación', 2, false], ['Feria de ciencia y robótica', 5, false], ['Salida pedagógica al museo', 9, true], ['Entrega de boletines y reunión de familias', 14, false],
]
const ATENCION: [string, number, string, string, string][] = [
  ['Laura Medina', 1, '12:05', '13:00', 'Sala de profesores'], ['Patricia Suárez', 2, '13:00', '13:50', 'Biblioteca'], ['Jorge Cárdenas', 3, '13:00', '13:50', 'Laboratorio de ciencias'],
  ['Andrés Quintero', 4, '13:00', '13:50', 'Aula de idiomas'], ['Carlos Ramírez', 5, '10:15', '11:10', 'Sala de profesores'], ['Natalia Ríos', 5, '13:00', '13:50', 'Aula de artes'],
]
// Días sin asistir: estudiante, mes, día, motivo de la excusa y su estado.
const AUSENCIAS: [string, number, number, string?, string?][] = [
  ['Sofía Herrera', 2, 17, 'Cita médica', 'aceptada'], ['Sofía Herrera', 4, 22, 'Enfermedad', 'aceptada'], ['Sofía Herrera', 6, 2],
  ['Mateo Rodríguez', 3, 5, 'Viaje familiar', 'rechazada'], ['Mateo Rodríguez', 5, 19], ['Samuel García', 2, 24], ['Samuel García', 3, 11], ['Samuel García', 5, 6, 'Calamidad familiar', 'pendiente'],
  ['Isabella Martínez', 4, 28, 'Cita médica', 'aceptada'], ['Santiago Torres', 5, 14, 'Enfermedad', 'pendiente'], ['Emiliano Vargas', 2, 10], ['Emiliano Vargas', 3, 18], ['Emiliano Vargas', 4, 16], ['Emiliano Vargas', 5, 27],
]

/** Se crea una sola vez: si el curso ya tiene tareas, no se repite. */
export async function seedSchoolDemo(db: Database) {
  const curso = await db.curso.findUnique({ where: { nombre: '3.° A' }, include: { cargas: { include: { asignatura: true, docente: true, horario: true } }, matriculas: { include: { estudiante: true } } } })
  const autor = await db.usuario.findFirst({ where: { roles: { some: { rol: { codigo: { in: ['administrador', 'superadministrador'] } } } } }, orderBy: { createdAt: 'asc' } })
  if (!curso || !autor || await db.tarea.count({ where: { carga: { cursoId: curso.id } } })) return
  const alumno = (nombre: string) => curso.matriculas.find(m => m.estudiante.nombre === nombre)?.estudianteId
  const sofia = curso.matriculas.find(m => m.estudiante.email === demoStudent)?.estudianteId

  for (const [asignatura, titulo, detalle, enviada, entrega] of TAREAS) {
    const carga = curso.cargas.find(c => c.asignatura.nombre === asignatura)
    if (!carga) continue
    const { id } = await db.tarea.create({ data: { cargaId: carga.id, titulo, detalle, entrega: near(entrega), createdAt: near(enviada) } })
    const lectura = curso.matriculas.flatMap((m, i) => {
      // La estudiante de la demostración tiene las tareas vigentes sin leer, para probar la lectura y la entrega.
      if (m.estudianteId === sofia ? entrega >= 0 : (i + titulo.length) % 4 === 0) return []
      const entregada = entrega < 0 ? near(entrega - 1) : null
      return [{ tareaId: id, estudianteId: m.estudianteId, leidaAt: near(enviada + 1), entregadaAt: entregada, enlace: entregada && `https://evidencias.example.test/${id.slice(0, 8)}/${i + 1}` }]
    })
    await db.tareaEstudiante.createMany({ data: lectura })
  }

  const anio = today().getUTCFullYear()
  if (!await db.circular.count()) {
    const docente = await db.usuario.findUnique({ where: { email: demoTeacher } })
    for (const [i, [titulo, audiencia, cuerpo, dias]] of CIRCULARES.entries()) {
      const lectores = i < 2 ? [...(audiencia === 'todos' ? curso.matriculas.map(m => m.estudianteId) : []), ...(docente ? [docente.id] : [])] : []
      await db.circular.create({ data: { anio, numero: i + 1, titulo, audiencia, cuerpo, autorId: autor.id, createdAt: near(-dias), lecturas: { create: lectores.map(usuarioId => ({ usuarioId })) } } })
    }
  }
  if (!await db.eventoAgenda.count()) await db.eventoAgenda.createMany({ data: EVENTOS.map(([titulo, dias, delCurso]) => ({ titulo, fecha: near(dias), cursoId: delCurso ? curso.id : null, autorId: autor.id })) })

  for (const [nombre, mes, dia, motivo, estado] of AUSENCIAS) {
    const estudianteId = alumno(nombre), fecha = demoDate(mes, dia)
    const cargas = curso.cargas.filter(c => c.horario.some(h => h.dia === fecha.getUTCDay()))
    if (!estudianteId || !cargas.length || fecha > today()) continue
    await db.falla.createMany({ data: cargas.map(c => ({ cargaId: c.id, estudianteId, fecha })), skipDuplicates: true })
    if (motivo) await db.excusa.createMany({ data: { estudianteId, fecha, motivo, estado }, skipDuplicates: true })
  }
  for (const [nombre, dia, inicio, fin, lugar] of ATENCION) {
    const docente = curso.cargas.find(c => c.docente.nombre === nombre)?.docente
    if (docente && !await db.horarioAtencion.count({ where: { docenteId: docente.id } })) await db.horarioAtencion.create({ data: { docenteId: docente.id, dia, inicio, fin, lugar } })
  }

  if (await db.eleccion.count()) return
  // Personería y procuraduría ya elegidas; la contraloría con la votación abierta para probarla.
  const elecciones: [string, boolean, [string, number, [string, number][]][]][] = [
    ['personero', true, [['Mariana Castro', 4, [['Buzón de sugerencias en cada piso', 100], ['Torneo interclases de fútbol y voleibol', 60], ['Club de lectura en los descansos', 30]]], ['Santiago Torres', 2, [['Más actividades culturales', 0]]]]],
    ['procurador', true, [['Valentina López', 5, [['Mediadores de paz en cada grado', 80], ['Campaña contra el acoso escolar', 50]]], ['Samuel García', 1, [['Charlas sobre el manual de convivencia', 0]]]]],
    ['contralor', false, [['Isabella Martínez', 2, [['Cuidado de los kits de robótica', 0], ['Reciclaje en cada salón', 0]]], ['Mateo Rodríguez', 1, [['Informe trimestral de la tienda escolar', 0]]]]],
  ]
  for (const [cargo, cerrada, candidatos] of elecciones) {
    const votosBlanco = cerrada ? 1 : 0
    const total = candidatos.reduce((n, [, votos]) => n + votos, votosBlanco)
    await db.eleccion.create({ data: {
      anio, cargo, estado: cerrada ? 'cerrada' : 'abierta', cerradaAt: cerrada ? new Date(dayText(near(-30)) + 'T20:00:00Z') : null, votosBlanco,
      votantes: { create: curso.matriculas.filter(m => cerrada || m.estudianteId !== sofia).slice(0, total).map(m => ({ estudianteId: m.estudianteId })) },
      candidatos: { create: candidatos.flatMap(([nombre, votos, propuestas]) => {
        const estudianteId = alumno(nombre)
        return estudianteId ? [{ estudianteId, votos, propuestas: { create: propuestas.map(([texto, avance], orden) => ({ texto, avance, orden })) } }] : []
      }) },
    } })
  }
}
