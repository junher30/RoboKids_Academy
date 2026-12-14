import type { Database } from './database.js'
import type { Credential } from './identity/passwords.js'

// Perfiles de demostración: un profesor y una estudiante a mitad del año escolar (calendario A, junio),
// con grupos, compañeros, entregas, notas, metas, insignias y avance en los kits. Todo es ficticio.
export const demoTeacher = 'profesor.demo@example.test'
export const demoStudent = 'estudiante.demo@example.test'

const year = new Date().getFullYear()
const day = (month: number, date: number) => new Date(Date.UTC(year, month - 1, date, 14))
const email = (nombre: string) => nombre.normalize('NFD').replace(/[^a-zA-Z ]/g, '').toLowerCase().replace(' ', '.') + '@demo.example.test'

// Notas repetibles: la misma corrida del script da siempre los mismos datos.
let seed = 7
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const grade = (base: number) => Math.min(5, Math.max(2.8, Math.round((base + (random() - 0.5) * 1.2) * 10) / 10))

const feedback = (nota: number) => nota >= 4.6 ? ['Excelente trabajo: explicas con tus palabras y el montaje quedó muy cuidadoso.', 'Superaste lo que pedía la actividad. ¡Sigue así!']
  : nota >= 4 ? ['Muy bien. Revisa la parte final para que la explicación quede completa.', 'Buen trabajo en equipo; mejora la medición, toma tres intentos.']
  : nota >= 3.5 ? ['Vas bien. Te faltó nombrar algunas piezas; repásalas con el manual.', 'Cumples lo básico. Graba con más luz para que se vea el robot.']
  : ['Necesitas reforzar: repite la prueba con acompañamiento y vuelve a enviar tu evidencia.']

type Plan = {
  titulo: string; instrucciones: string; kit: string; enviada: [number, number]
  /** Qué parte del grupo ya entregó y qué parte de esas entregas ya tiene nota. */
  entregan: number; revisadas: number
  meta?: { nombre: string; insignia: string }
}
type Group = { nombre: string; horario: object[]; estudiantes: string[]; base: number[]; plan: Plan[] }

const groups: Group[] = [
  {
    nombre: 'Robótica 3.° A',
    horario: [
      { dia: 'martes', inicio: '08:00', fin: '09:30', lugar: 'Laboratorio de robótica' },
      { dia: 'jueves', inicio: '10:00', fin: '11:00', lugar: 'Sala de sistemas' },
    ],
    estudiantes: ['Sofía Herrera', 'Mateo Rodríguez', 'Valentina López', 'Samuel García', 'Isabella Martínez', 'Santiago Torres', 'Mariana Castro', 'Emiliano Vargas'],
    base: [4.4, 3.9, 4.3, 3.4, 4.1, 3.7, 4.5, 3.2],
    plan: [
      { titulo: 'Conozco mis piezas', kit: 'compactor', enviada: [2, 12], entregan: 1, revisadas: 1,
        instrucciones: 'Graba un video corto nombrando las pilas, los cables, el interruptor y el motorreductor. Di para qué sirve cada uno.' },
      { titulo: 'Carrera de vibración', kit: 'robot-race', enviada: [3, 5], entregan: 1, revisadas: 1,
        instrucciones: 'Pon tu robot en la pista y graba su recorrido completo. Cuenta cuántos segundos tardó.',
        meta: { nombre: 'Terminar la primera carrera', insignia: 'Piloto veloz' } },
      { titulo: 'Circuito encendido', kit: 'compactor', enviada: [3, 26], entregan: 1, revisadas: 1,
        instrucciones: 'Muestra en video tu circuito: enciende y apaga el motorreductor con el interruptor.',
        meta: { nombre: 'Armar un circuito que funcione', insignia: 'Electricista junior' } },
      { titulo: '¿Cuánto avanza mi compactador?', kit: 'compactor', enviada: [4, 23], entregan: 0.9, revisadas: 1,
        instrucciones: 'Mide en centímetros tres recorridos desde la misma salida. Comparte una foto de tu tabla con los resultados.' },
      { titulo: 'Presento mi compactador', kit: 'compactor', enviada: [5, 28], entregan: 0.75, revisadas: 0.4,
        instrucciones: 'Explica en un video cómo funciona tu compactador y qué cambiarías para que avance más.' },
      { titulo: 'Mejoro mi robot de carreras', kit: 'robot-race', enviada: [6, 20], entregan: 0, revisadas: 0,
        instrucciones: 'Cambia la posición de los cepillos, prueba de nuevo y cuenta si el robot fue más rápido o más lento.' },
    ],
  },
  {
    nombre: 'Robótica Transición B',
    horario: [{ dia: 'miércoles', inicio: '09:00', fin: '10:00', lugar: 'Laboratorio de robótica' }],
    estudiantes: ['Antonella Ruiz', 'Thiago Moreno', 'Salomé Jiménez', 'Jerónimo Díaz', 'Luciana Rojas', 'Martín Ortiz'],
    base: [4.4, 3.8, 4.7, 3.5, 4.0, 3.6],
    plan: [
      { titulo: 'Texturas del robot', kit: 'robot-race', enviada: [2, 26], entregan: 1, revisadas: 1,
        instrucciones: 'Con ayuda de tu familia, toma una foto de los materiales agrupados: los suaves, los duros y los que brillan.' },
      { titulo: 'Mi robot vibra', kit: 'robot-race', enviada: [4, 2], entregan: 1, revisadas: 1,
        instrucciones: 'Graba a tu robot moviéndose y cuenta qué lo hace vibrar.',
        meta: { nombre: 'Hacer vibrar el robot', insignia: 'Pequeño inventor' } },
      { titulo: 'El cocodrilo abre la boca', kit: 'crocodrile-bot', enviada: [5, 14], entregan: 0.85, revisadas: 0.5,
        instrucciones: 'Gira la manivela y graba cómo abre y cierra la boca tu cocodrilo.' },
      { titulo: 'Cuento del cocodrilo', kit: 'crocodrile-bot', enviada: [6, 18], entregan: 0, revisadas: 0,
        instrucciones: 'Inventa un cuento corto sobre tu cocodrilo y compártelo en un audio.' },
    ],
  },
]

export async function seedDemo(db: Database, credential: Credential) {
  const account = (nombre: string, mail: string, codigo: 'profesor' | 'estudiante') => db.usuario.upsert({
    where: { email: mail }, update: { ...credential, estado: 'habilitado' },
    create: { nombre, email: mail, ...credential, estado: 'habilitado', roles: { create: { rol: { connect: { codigo } } } } },
  })
  const teacher = await account('Carlos Ramírez', demoTeacher, 'profesor')
  const versions = new Map((await db.versionKit.findMany({ where: { numero: 1, estado: 'publicado' }, select: { id: true, kit: { select: { codigo: true } } } })).map(v => [v.kit.codigo, v.id]))
  let student = ''

  for (const g of groups) {
    // El grupo se crea una sola vez: volver a correr el script no duplica entregas.
    if (await db.grupo.findFirst({ where: { nombre: g.nombre, profesorId: teacher.id } })) continue
    const members = []
    for (const nombre of g.estudiantes) {
      const mail = nombre === 'Sofía Herrera' ? demoStudent : email(nombre)
      members.push(await account(nombre, mail, 'estudiante'))
    }
    if (g.estudiantes[0] === 'Sofía Herrera') student = members[0].id
    const group = await db.grupo.create({ data: {
      nombre: g.nombre, profesorId: teacher.id, horario: JSON.stringify(g.horario),
      miembros: { create: members.map(m => ({ estudianteId: m.id })) },
    } })
    const assignments = new Map<string, string>()
    for (const kit of new Set(g.plan.map(p => p.kit))) {
      assignments.set(kit, (await db.asignacion.create({ data: { grupoId: group.id, versionKitId: versions.get(kit) } })).id)
    }
    for (const p of g.plan) {
      const activity = await db.actividad.create({ data: { asignacionId: assignments.get(p.kit)!, titulo: p.titulo, instrucciones: p.instrucciones } })
      const regla = p.meta && (await db.meta.create({ data: {
        actividadId: activity.id, nombre: p.meta.nombre, condicion: 'validacion_docente',
        reglas: { create: { recompensa: { create: { tipo: 'insignia', nombre: p.meta.insignia } } } },
      }, include: { reglas: true } })).reglas[0]
      const delivering = members.slice(0, Math.round(members.length * p.entregan))
      const reviewed = Math.round(delivering.length * p.revisadas)
      for (const [i, m] of delivering.entries()) {
        const enviadaAt = day(p.enviada[0], p.enviada[1] + (i % 3))
        const entrega = await db.entrega.create({ data: {
          actividadId: activity.id, estudianteId: m.id, enviadaAt,
          enlace: `https://evidencias.example.test/${email(m.nombre).split('@')[0]}/${activity.id.slice(0, 8)}`,
        } })
        // Las últimas entregas son las ya calificadas; las primeras esperan revisión.
        if (i < delivering.length - reviewed) continue
        const nota = grade(g.base[members.indexOf(m)])
        const options = feedback(nota)
        const validada = nota >= 3.5
        await db.evaluacion.create({ data: {
          // Revisada tres días después de la entrega; el historial de notas toma esta fecha.
          fecha: new Date(enviadaAt.getTime() + 3 * 86_400_000),
          entregaId: entrega.id, profesorId: teacher.id, nota, validada, retroalimentacion: options[Math.floor(random() * options.length)],
        } })
        if (regla && validada) {
          await db.progresoMeta.create({ data: { estudianteId: m.id, metaId: regla.metaId, validadaAt: enviadaAt } })
          await db.adjudicacion.create({ data: { estudianteId: m.id, reglaId: regla.id, otorgadaAt: enviadaAt } })
        }
      }
    }
  }
  if (student) await studentProgress(db, student)
}

// Avance de la estudiante: Robot Race terminado, el compactador a mitad y el cocodrilo sin empezar.
async function studentProgress(db: Database, estudianteId: string) {
  const kits = { 'robot-race': 1, compactor: 0.55 }
  for (const [codigo, part] of Object.entries(kits)) {
    const version = await db.versionKit.findFirst({ where: { numero: 1, kit: { codigo } }, select: { id: true, armado: true, etapas: { orderBy: { orden: 'asc' }, select: { id: true } } } })
    if (!version) continue
    const steps = (version.armado as { pasos?: unknown[] } | null)?.pasos?.length
    if (steps) await db.progresoArmado.create({ data: { estudianteId, versionKitId: version.id, pasos: Math.round(steps * part) } })
    const done = version.etapas.slice(0, Math.round(version.etapas.length * part))
    await db.progresoEtapa.createMany({ data: done.map(e => ({ estudianteId, etapaId: e.id })), skipDuplicates: true })
  }
  await db.proyecto.create({ data: {
    estudianteId, tipo: 'python', titulo: 'Mi robot sale del laberinto',
    versiones: { create: { version: 1, contenido: { codigo: 'for vuelta in range(2):\n    robot.avanzar(3)\n    robot.girar_derecha()\nrobot.avanzar(2)\n' } } },
  } })
}
