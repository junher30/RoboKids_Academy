import type { Database } from './database.js'
import { demoStudent, demoTeacher } from './demo.js'

// Mensajes de ejemplo para las cuentas de demostración. Todos cumplen la regla de comunicación:
// docentes y administración escriben a la estudiante; administración y la estudiante, al docente.
const day = 86_400_000
type Demo = { de: string; para: string; asunto: string; cuerpo: string; dias: number; leido?: true }
const MENSAJES: Demo[] = [
  { de: demoTeacher, para: demoStudent, dias: 1, asunto: 'Reunión de familias del segundo periodo',
    cuerpo: 'Te recuerdo que el viernes a las 7:00 a. m. tendremos la reunión de familias para revisar el avance del segundo periodo. Avísale a tu familia, por favor.' },
  { de: 'Laura Medina', para: demoStudent, dias: 2, asunto: 'Taller de multiplicación',
    cuerpo: 'El taller de multiplicación se entrega el jueves. Puedes usar las tablas del cuaderno. ¡Ánimo!' },
  { de: 'admin@example.test', para: demoStudent, dias: 5, asunto: 'Calendario de evaluaciones finales',
    cuerpo: 'Las evaluaciones finales del segundo periodo serán la próxima semana. Revisa la agenda virtual para ver las fechas de cada asignatura.' },
  { de: 'Jorge Cárdenas', para: demoStudent, dias: 12, leido: true, asunto: 'Materiales para el experimento',
    cuerpo: 'Para la clase del jueves trae un frasco de vidrio, algodón y semillas de fríjol.' },
  { de: 'admin@example.test', para: demoTeacher, dias: 2, asunto: 'Cierre de notas del segundo periodo',
    cuerpo: 'Recuerda registrar todas las notas del segundo periodo antes del cierre. Después la plataforma no permite cambios sin reabrir el periodo.' },
  { de: demoStudent, para: demoTeacher, dias: 3, asunto: 'Pregunta sobre el proyecto de robótica',
    cuerpo: 'Profe, ¿podemos usar el sensor de luz en el proyecto final o solo el de distancia?' },
  { de: 'admin@example.test', para: demoTeacher, dias: 7, leido: true, asunto: 'Feria de ciencia y robótica',
    cuerpo: 'La feria será en el coliseo. Cada grupo de robótica presentará un proyecto. Gracias por tu apoyo.' },
]

/** Se crean una sola vez: si las cuentas de demostración ya tienen mensajes, no se repiten. */
export async function seedMessagesDemo(db: Database) {
  const cuentas = await db.usuario.findMany({ where: { OR: [{ email: { in: [demoStudent, demoTeacher, 'admin@example.test'] } }, { nombre: { in: ['Laura Medina', 'Jorge Cárdenas'] } }] } })
  const id = (clave: string) => cuentas.find(c => c.email === clave || c.nombre === clave)?.id
  const demo = [id(demoStudent), id(demoTeacher)].filter((x): x is string => !!x)
  if (demo.length < 2 || await db.mensaje.count({ where: { destinatarioId: { in: demo } } })) return
  const now = Date.now()
  for (const m of MENSAJES) {
    const remitenteId = id(m.de), destinatarioId = id(m.para)
    if (!remitenteId || !destinatarioId) continue
    const createdAt = new Date(now - m.dias * day)
    await db.mensaje.create({ data: { remitenteId, destinatarioId, asunto: m.asunto, cuerpo: m.cuerpo, createdAt, leidoAt: m.leido ? createdAt : null } })
  }
}
