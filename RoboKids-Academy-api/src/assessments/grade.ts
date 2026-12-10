// Prisma devuelve la nota como decimal; la API la entrega como número.
export const withGrade = <T extends { nota: unknown }>(review: T | null) => review && { ...review, nota: review.nota === null ? null : Number(review.nota) }
