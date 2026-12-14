import type { NextConfig } from 'next'

const api = process.env.API_URL || 'http://127.0.0.1:3101'

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  // El navegador usa un solo origen; la API decide todos los permisos.
  // Rutas antiguas: las notas y los logros pasaron a la plataforma escolar.
  redirects: async () => [
    { source: '/panel/notas', destination: '/panel/escolar/notas', permanent: true },
    { source: '/panel/logros', destination: '/panel/escolar/logros', permanent: true },
    // El horario de Robótica pasó a ser el horario general de clases.
    { source: '/panel/horarios', destination: '/panel/escolar/horario-clases', permanent: true },
    { source: '/panel/escolar/horario-estudiante', destination: '/panel/escolar/horario-clases', permanent: true },
  ],
  rewrites: async () => [{ source: '/v1/:path*', destination: api + '/v1/:path*' }],
}
export default config
