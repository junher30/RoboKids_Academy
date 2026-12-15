import { readFileSync } from 'node:fs'
import type { Database } from './database.js'

type KitContent = {
  codigo: string; titulo: string; descripcion: string; categoria: string; nivel: string; objetivos: string; armado?: object
  imagen?: string; guiaDocente?: string
  etapas: { tipo: string; titulo: string; contenido: string; video?: string; imagen?: string }[]
  materiales: { nombre: string; cantidad: number; funcion: string; seguridad?: string; imagen?: string }[]
}

export async function seedKits(db: Database) {
  // Kits de ejemplo anteriores: se retiran del catálogo, sin borrar lo que ya se hizo con ellos.
  await db.versionKit.updateMany({ where: { kit: { codigo: { in: ['robot-explorador', 'componentes', 'circuito'] } } }, data: { estado: 'borrador' } })

  // Proyectos de aula de Kids Academic. Una versión publicada no cambia, así que un kit existente se conserva.
  const kits: KitContent[] = JSON.parse(readFileSync(new URL('../../content/kits.json', import.meta.url), 'utf8'))
  for (const { etapas, materiales, objetivos, armado, ...kit } of kits) {
    if (await db.kit.findUnique({ where: { codigo: kit.codigo } })) continue
    await db.kit.create({
      data: {
        ...kit,
        versiones: {
          create: {
            numero: 1, estado: 'publicado', objetivos, armado,
            etapas: { create: etapas.map((etapa, i) => ({ ...etapa, orden: i + 1 })) },
            materiales: { create: materiales },
          },
        },
      },
    })
  }
}
