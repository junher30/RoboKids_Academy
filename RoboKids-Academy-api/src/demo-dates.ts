// Fechas de los datos de ejemplo. Están escritas para un 10 de junio, a mitad del segundo periodo.
// Con MODO_DEMO=venta se corren semanas completas (cada fecha conserva su día de la semana) para que
// el sitio de demostración esté siempre en el segundo periodo, sin importar el mes en que se prepare.
const week = 7 * 86_400_000
export const salesDemo = process.env.MODO_DEMO === 'venta'
const year = salesDemo ? 2026 : new Date().getFullYear()
const shift = salesDemo ? Math.floor((Date.now() - Date.UTC(year, 5, 10)) / week) * week : 0

export const demoDate = (month: number, day: number, hour = 0) => new Date(Date.UTC(year, month - 1, day, hour) + shift)
/** Año de los periodos: aquel en que empieza el primero. */
export const demoYear = demoDate(1, 26).getUTCFullYear()
