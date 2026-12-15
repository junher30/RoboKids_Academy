export type Account = { id: string; nombre: string; email: string | null; codigo: string | null; roles: string[]; permisos: string[]; silenciado: boolean; /** Versión de la foto de perfil; nula si no tiene. */ foto: number | null }
export type Group = { id: string; nombre: string }
export type Goal = { nombre: string; insignia: string | null }
export type Submission = { id: string; enlace: string; enviadaAt: string; estudiante: string; evaluacion: { retroalimentacion: string; validada: boolean; nota: number | null } | null }
export type Activity = { id: string; titulo: string; instrucciones: string; kit: string | null; destinatario: string | null; meta: Goal | null; entregas: Submission[] }
export type GroupDetail = Group & {
  miembros: { id: string; nombre: string; acceso: string }[]
  asignaciones: { id: string; kit: string; version: number; estudiante: string | null }[]
}
export type RewardsData = {
  metas: { id: string; nombre: string; actividad: string; insignia: string | null; alcanzadaAt: string | null }[]
  insignias: { id: string; nombre: string; meta: string; otorgadaAt: string }[]
}

export type Project = { id: string; titulo: string; tipo: string; version: number; contenido: { codigo?: string; reto?: string; bloques?: object } | null }
export type ProjectSummary = { tipo: string; id: string; titulo: string; createdAt: string }
export type KitSummary = {
  id: string; titulo: string; descripcion: string; categoria: string; nivel: string; imagen: string | null
  versionId: string; tieneArmado: boolean; etapas: number; completadas: number
}
export type Vector = [number, number, number]
export type Piece = {
  id: string; nombre: string; instruccion: string
  partes: { forma: 'caja' | 'cilindro' | 'esfera' | 'toro' | 'engranaje'; tamano: number[]; posicion: Vector; rotacion: Vector; color: string }[]
}
export type KitDetail = {
  id: string; numero: number; titulo: string; descripcion: string; categoria: string; nivel: string; objetivos: string
  imagen: string | null; guiaDocente: string | null
  etapas: { id: string; orden: number; tipo: string; titulo: string; contenido: string; video: string | null; imagen: string | null; completada: boolean }[]
  materiales: { id: string; nombre: string; cantidad: number; funcion: string; seguridad: string | null; imagen: string | null }[]
  armado: { pasos: Piece[] } | null; pasosArmados: number
}
export type Assignment = {
  id: string; grupo: string; kit: string | null; versionKitId: string | null
  actividades: { id: string; titulo: string; instrucciones: string; meta: Goal | null
    entrega: { enlace: string; enviadaAt: string; evaluacion: { retroalimentacion: string; validada: boolean; nota: number | null; profesor: { nombre: string } } | null } | null
  }[]
}

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

export async function api<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
  let response: Response
  try {
    response = await fetch('/v1' + path, {
      method,
      ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
  } catch {
    throw new ApiError(0, 'No hay conexión con el servicio. Intenta de nuevo.')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(response.status, response.status < 500 && data?.message || 'El servicio no está disponible. Intenta de nuevo.')
  }
  return data as T
}
