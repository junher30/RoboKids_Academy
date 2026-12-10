// Nota de 1,0 a 5,0 y su nivel de desempeño (Decreto 1290). Los rangos son de ejemplo:
// cada colegio fija los suyos en su sistema de evaluación (SIEE).
export const performance = (nota: number) => nota >= 4.6 ? 'Superior' : nota >= 4 ? 'Alto' : nota >= 3 ? 'Básico' : 'Bajo'
export const formatGrade = (nota: number) => nota.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const tone = (nota: number) => nota >= 4 ? 'bg-amarillo text-carbon' : nota >= 3 ? 'bg-cielo text-azul' : 'bg-rojo text-blanco'

export function GradeChip({ nota, className = '' }: { nota: number; className?: string }) {
  return <span title={performance(nota)} className={`mr-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-extrabold tabular-nums ${tone(nota)} ${className}`}>
    {formatGrade(nota)}<span className="sr-only"> de 5,0, desempeño {performance(nota).toLowerCase()}</span>
  </span>
}
