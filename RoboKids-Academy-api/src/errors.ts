// Código de Prisma para una violación de unicidad.
export const isDuplicate = (error: unknown) => (error as { code?: string } | null)?.code === 'P2002'
