import { BadRequestException } from '@nestjs/common'
import { randomInt } from 'node:crypto'
import type { Database } from '../database.js'

// Con qué entra cada cuenta: su correo o, los estudiantes, el código que les dio el colegio.

export const normalCode = (value: string) => value.trim().toUpperCase()
export const validCode = (value: string) => /^[A-Z0-9-]{3,20}$/.test(value)
export const codeHelp = 'El código tiene de 3 a 20 letras, números o guiones, sin espacios.'
export function requiredCode(value: unknown) {
  const code = typeof value === 'string' ? normalCode(value) : ''
  if (!validCode(code)) throw new BadRequestException(codeHelp)
  return code
}
export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Busca por correo si el texto tiene «@»; si no, por código. */
export const byAccess = (text: string) => text.includes('@') ? { email: text.trim().toLowerCase() } : { codigo: normalCode(text) }
export const accessOf = (u: { email: string | null; codigo: string | null }) => u.codigo ?? u.email ?? ''

/** Texto sin tildes ni mayúsculas, para comparar nombres como los escribe la gente. */
export const plain = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Personas cuyo nombre, correo o código contiene el texto, sin distinguir tildes: «Sofia» encuentra a «Sofía». */
export async function searchIds(db: Database, text: string) {
  // Se compara aquí y no en SQL: así no depende de la codificación de la base. Un colegio son pocos miles de filas.
  const q = plain(text)
  const rows = await db.usuario.findMany({ select: { id: true, nombre: true, email: true, codigo: true } })
  return rows.filter(u => [u.nombre, u.email, u.codigo].some(v => v && plain(v).includes(q))).map(u => u.id)
}

// Palabras cortas, sin tildes ni eñes, fáciles de leer y escribir para un niño.
const words = `abeja aguila ajedrez alegre amigo ancla arbol arena ardilla arroz astro atleta avena avion azul bahia balon ballena bambu banco bandera barco barrio
bello bici blanco bloque bosque bota brisa broche brujula bueno bufanda buho burbuja caballo cabra cacao cactus caja camello camino campana campo canasta
cancha canela canguro canoa canto capitan caracol carpa carro carta casa casco castor cebra cereza chispa ciclo cielo cinta circo ciruela claro clave
clima cobre coco cohete cometa conejo coral corona correr cosmos cristal cuaderno cubo cuento cuerda dado danza delfin desierto dibujo dinosaurio disco
domino dragon dulce durazno eclipse elefante escudo esfera espejo estrella faro feliz feria fiesta flauta flecha flor foca fogata foto fresa fruta fuego
fuente galaxia galleta gato gema girasol globo gorila gorra granja grillo guante guitarra hada helado heroe hielo hilo hoja hormiga huella iglu iguana
iman isla jabon jaguar jardin jirafa joya juego jugo juguete karate koala lago lampara lapiz laser lechuga lemur leon libro limon lince linterna llama
llave lluvia lobo loro luna lupa madera magia maleta mango manta mapa marea mariposa martillo melon menta mesa metal miel mono montana motor mundo
musica naranja nave nido nieve nogal norte nota nube nuez oceano orca oro oso oveja pajaro paleta palma panda papaya parque pato patin pelota pera
perla piano piedra pincel pingueno pino pintura pirata pizarra planeta plata playa pluma poema polea portal prado puente puerta pulpo puma quimica
radar rana rayo receta regalo regla reloj remo reto rio robot roca rosa rueda sabana salto sandia satelite selva semilla sendero silla sirena sol
sombra sonido sonrisa surco tambor taza tesoro tigre titere tiza tomate torre tortuga tren trigo trompeta trueno tucan tunel uva valle vela velero
venado ventana verano verde viaje viento violin volcan yate yoyo zafiro zapato zorro`.split(/\s+/)

/** Clave fácil de dictar, por ejemplo «robot-luna-482». Al menos 10 caracteres. */
export function friendlyPassword(): string {
  const clave = `${words[randomInt(words.length)]}-${words[randomInt(words.length)]}-${randomInt(100, 1000)}`
  return clave.length < 10 ? friendlyPassword() : clave
}
